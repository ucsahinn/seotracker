import { comparePanelAudits } from "@/shared/panelAuditComparison";
import { siteKey } from "@/shared/auditTodo";
import { loadPanelAuditSnapshot } from "./panelAuditSnapshot";
import { env } from "cloudflare:workers";
import { sort } from "remeda";
import { getAuditResults as getResults } from "./auditResults";
import { AuditRepository } from "@/server/features/audit/repositories/AuditRepository";
import {
  AUDIT_LIMITS,
  clampAuditMaxPages,
  getEstimatedAuditCapacity,
} from "@/server/features/audit/services/audit-capacity";
import { getPageSpeedApiKey } from "@/server/features/lighthouse/pagespeed-config";
import { AppError } from "@/server/lib/errors";
import {
  deleteAuditPayloads,
  isWorkflowNotFound,
} from "@/server/features/audit/services/auditCleanup";
import { AuditProgressKV } from "@/server/lib/audit/progress-kv";
import {
  parseAuditConfig,
  type AuditConfig,
  type LighthouseMode,
} from "@/server/lib/audit/types";
import {
  normalizeAndValidateStartUrl,
  redactUrlUserinfo,
  resolveStartUrlRedirects,
} from "@/server/lib/audit/url-policy";
import {
  reconcileRunningAudit,
  reconcileStaleAudits,
} from "@/server/features/audit/services/auditReconciler";
import { storedAuditErrorCode } from "@/server/lib/audit/audit-errors";
import { t } from "@/shared/i18n";

async function startAudit(input: {
  actorUserId: string;
  organizationId: string;
  projectId: string;
  startUrl: string;
  maxPages?: number;
  lighthouseStrategy?: LighthouseMode;
  externalChecks?: boolean;
}) {
  const limits = AUDIT_LIMITS;
  const maxPages = clampAuditMaxPages(input.maxPages);
  if (maxPages > limits.maxPagesPerAudit) {
    throw new AppError("AUDIT_PAGE_LIMIT_EXCEEDED");
  }

  const lighthouseStrategy = input.lighthouseStrategy ?? "auto";
  const reservation = getEstimatedAuditCapacity({
    maxPages,
    lighthouseStrategy,
    hasPageSpeedKey: Boolean(await getPageSpeedApiKey()),
  });

  const auditId = crypto.randomUUID();
  const config: AuditConfig = {
    maxPages,
    lighthouseStrategy,
    externalChecks: input.externalChecks ?? true,
  };
  // Anchor the audit to the site's real origin: a start domain that 301s
  // elsewhere (…net -> …com, apex -> www) would otherwise dead-end after
  // one page at the same-origin crawl boundary.
  const startUrl = await resolveStartUrlRedirects(
    await normalizeAndValidateStartUrl(input.startUrl),
  );

  await AuditRepository.createAudit({
    id: auditId,
    projectId: input.projectId,
    startedByUserId: input.actorUserId,
    startUrl,
    workflowInstanceId: auditId,
    config,
    pagesTotal: reservation.pagesTotal,
    lighthouseTotal: reservation.lighthouseTotal,
  });

  let workflowCreationAttempted = false;
  try {
    // Concurrency and capacity are enforced after the insert, not before: a
    // pre-insert read is a check-then-act race, so parallel requests would all
    // pass the free tier's running-audits gate. Post-insert, each request sees
    // at least its own row, so racers can't all slip under the limit; the
    // losers roll back via the catch below. Racers at the boundary may all
    // abort — the user just retries. Usage counts per ORGANIZATION, not per
    // user: the free ceiling is the org's, so N members don't multiply it.
    const usage = await AuditRepository.getAuditUsageForOrganization(
      input.organizationId,
    );
    if (usage.runningCount > limits.maxRunningAudits) {
      throw new AppError("AUDIT_ALREADY_RUNNING");
    }
    if (usage.capacityUnits > limits.maxCapacityUnits) {
      throw new AppError("AUDIT_CAPACITY_REACHED");
    }

    workflowCreationAttempted = true;
    await env.SITE_AUDIT_WORKFLOW.create({
      id: auditId,
      params: {
        auditId,
        actorUserId: input.actorUserId,
        projectId: input.projectId,
        startUrl,
        config,
      },
    });
  } catch (error) {
    // A lost create response can hide a live worker. Keep its tracking row
    // until stopping is confirmed. Capacity failures have no worker to stop.
    if (workflowCreationAttempted) await stopWorkflow(auditId, auditId);

    await AuditRepository.deleteAuditForProject(auditId, input.projectId);
    throw error;
  }

  return { auditId };
}

async function getStatus(auditId: string, projectId: string) {
  let audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit)
    throw new AppError(
      "NOT_FOUND",
      t("Bu projede böyle bir denetim bulunamadı."),
    );

  // Self-heal audits whose workflow died without reaching the mark-failed
  // step (instance terminated/errored, instance expired from retention, ...).
  // Without this they stay "running" forever and hold capacity.
  if (audit.status === "running") {
    const reconciled = await reconcileRunningAudit(audit);
    if (reconciled) {
      audit =
        (await AuditRepository.getAuditForProject(auditId, projectId)) ?? audit;
    }
  }

  return {
    id: audit.id,
    startUrl: redactUrlUserinfo(audit.startUrl),
    status: audit.status,
    pagesCrawled: audit.pagesCrawled,
    pagesTotal: audit.pagesTotal,
    lighthouseTotal: audit.lighthouseTotal,
    lighthouseCompleted: audit.lighthouseCompleted,
    lighthouseFailed: audit.lighthouseFailed,
    currentPhase: audit.currentPhase,
    errorCode: storedAuditErrorCode(audit),
    failedPhase: audit.failedPhase,
    // What a completed audit worked around; see AuditRepository.recordAuditNotice.
    noticeCode: audit.noticeCode,
    urlsDiscovered: audit.urlsDiscovered,
    startedAt: audit.startedAt,
    completedAt: audit.completedAt,
  };
}

/** The settings comparePanelAudits requires to be equal, read from the rows. */
function sameRunSettings(config: string, previousConfig: string | undefined) {
  const current = parseAuditConfig(config);
  const previous = previousConfig ? parseAuditConfig(previousConfig) : null;
  return (
    !!current &&
    !!previous &&
    current.maxPages === previous.maxPages &&
    current.lighthouseStrategy === previous.lighthouseStrategy &&
    !!current.externalChecks === !!previous.externalChecks
  );
}

async function getHistory(projectId: string) {
  /*
   * Sweep before listing, because the cron that was supposed to do this
   * never fires here.
   *
   * `wrangler.jsonc` schedules `reconcileStaleAudits` and says outright that
   * Docker/miniflare will not run it - which is the only deployment this
   * fork supports. The single-audit self-heal in `getStatus` only runs when
   * someone opens that audit's own page, so an audit whose workflow died
   * with the container stayed "Çalışıyor" on this list and on the dashboard
   * card forever. The sweep is one indexed query that returns nothing unless
   * something has been running for fifteen minutes.
   */
  await reconcileStaleAudits();

  const [auditList, issueCounts] = await Promise.all([
    AuditRepository.getAuditsByProject(projectId),
    AuditRepository.getIssueCountsByAudit(projectId),
  ]);

  // Read each stored snapshot at most once; failures withhold comparison only.
  const completed = sort(
    auditList.filter((audit) => audit.status === "completed"),
    (a, b) => a.startedAt.localeCompare(b.startedAt),
  );
  const comparisons = new Map<
    string,
    { previousAuditId: string; compatible: boolean }
  >();
  // Only the newest snapshot is kept: the next audit of the site compares
  // against it, and holding every audit's rows at once is what made this list
  // heavy.
  let kept: {
    id: string;
    pending: ReturnType<typeof loadPanelAuditSnapshot>;
  } | null = null;
  const snapshot = (id: string) => {
    if (kept?.id === id) return kept.pending;
    return loadPanelAuditSnapshot(projectId, id);
  };
  const lastBySite = new Map<string, string>();
  const previousConfigs = new Map(
    completed.map((audit) => [audit.id, audit.config]),
  );
  for (const audit of completed) {
    const key = siteKey(audit.startUrl);
    const previousAuditId = lastBySite.get(key);
    lastBySite.set(key, audit.id);
    if (!previousAuditId) continue;
    let compatible = false;
    // A snapshot is every page, issue and speed row of an audit. Two audits
    // run with different settings never compare (comparePanelAudits says so
    // first), so their rows are not read to learn that.
    if (!sameRunSettings(audit.config, previousConfigs.get(previousAuditId))) {
      comparisons.set(audit.id, { previousAuditId, compatible });
      continue;
    }
    // A finished audit never changes, so the verdict against the same previous
    // audit is read from its row. A deleted previous audit changes the pairing
    // and the stored verdict is ignored.
    if (
      audit.comparedToAuditId === previousAuditId &&
      typeof audit.comparisonCompatible === "boolean"
    ) {
      comparisons.set(audit.id, {
        previousAuditId,
        compatible: audit.comparisonCompatible,
      });
      continue;
    }
    let computed = false;
    try {
      const currentPending = snapshot(audit.id);
      kept = { id: audit.id, pending: currentPending };
      const [current, previous] = await Promise.all([
        currentPending,
        snapshot(previousAuditId),
      ]);
      const comparison = comparePanelAudits(current, previous);
      // History totals include all checks; a partial intersection cannot justify a total delta.
      compatible = comparison !== null && !comparison.partial;
      computed = true;
    } catch {
      // Missing historical evidence must never turn into an inferred trend,
      // and a failed read is not remembered as a verdict.
      kept = null;
    }
    if (computed) {
      try {
        await AuditRepository.recordComparison(
          audit.id,
          previousAuditId,
          compatible,
        );
      } catch {
        // Only the shortcut is lost; the verdict above is still right.
      }
    }
    comparisons.set(audit.id, { previousAuditId, compatible });
  }

  return auditList.map((audit) => {
    const parsedConfig = parseAuditConfig(audit.config);
    const ranLighthouse = parsedConfig?.lighthouseStrategy !== "none";
    // Optional on older history responses already held in the client cache.
    const evidence: {
      comparison?: { previousAuditId: string; compatible: boolean };
      maxPages?: number;
      externalChecks?: boolean;
      errorCode?: string | null;
      failedPhase?: string | null;
    } = {
      comparison: comparisons.get(audit.id),
      maxPages: parsedConfig?.maxPages,
      externalChecks: parsedConfig?.externalChecks,
      errorCode: storedAuditErrorCode(audit),
      failedPhase: audit.failedPhase,
    };

    return {
      id: audit.id,
      startUrl: redactUrlUserinfo(audit.startUrl),
      status: audit.status,
      pagesCrawled: audit.pagesCrawled,
      pagesTotal: audit.pagesTotal,
      ranLighthouse,
      ...evidence,
      startedAt: audit.startedAt,
      completedAt: audit.completedAt,
      // Zero is a real answer here — a clean audit — so the absent row and
      // the empty one have to collapse to the same shape.
      issues: issueCounts.get(audit.id) ?? {
        critical: 0,
        warning: 0,
        info: 0,
      },
    };
  });
}

async function getCrawlProgress(auditId: string, projectId: string) {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) {
    throw new AppError("NOT_FOUND");
  }

  return AuditProgressKV.getCrawledUrls(auditId);
}

/**
 * Make sure the workflow instance has stopped before its audit is deleted.
 * Returns only on positive evidence: the instance is confirmed absent (never
 * created, or expired from retention), terminate() succeeded, or its status
 * is terminal. Any other outcome, including a control-plane error, aborts the
 * delete: removing the rows under a workflow that may still be writing would
 * leave it recreating orphan data.
 */
async function stopWorkflow(auditId: string, workflowInstanceId: string) {
  const unverified = (error: unknown) => {
    console.error(`Could not verify audit workflow ${auditId} stopped:`, error);
    return new AppError(
      "CONFLICT",
      t(
        "Çalışan denetimin durumu doğrulanamadı; silme iptal edildi. Lütfen tekrar deneyin.",
      ),
    );
  };

  let instance;
  try {
    instance = await env.SITE_AUDIT_WORKFLOW.get(workflowInstanceId);
  } catch (error) {
    // A row can be "running" with no instance if a start failed between the
    // row insert and workflow creation and its rollback delete also failed.
    if (isWorkflowNotFound(error)) return;
    throw unverified(error);
  }

  try {
    await instance.terminate();
    return;
  } catch (terminateError) {
    // terminate() throws when the instance already reached a terminal state
    // (it completed or errored just before the user hit stop). Re-check the
    // live status instead of guessing.
    try {
      const { status } = await instance.status();
      if (["complete", "errored", "terminated"].includes(status)) return;
      console.error(
        `Failed to terminate audit workflow ${auditId}:`,
        terminateError,
      );
      throw new AppError("CONFLICT", t("Çalışan denetim durdurulamadı."));
    } catch (statusError) {
      if (statusError instanceof AppError) throw statusError;
      if (isWorkflowNotFound(statusError)) return;
      throw unverified(statusError);
    }
  }
}

async function remove(auditId: string, projectId: string) {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) {
    throw new AppError("NOT_FOUND");
  }

  if (audit.status === "running") {
    if (!audit.workflowInstanceId) {
      throw new AppError(
        "CONFLICT",
        t("Bu denetim şu an silinemiyor. Bitmesini bekleyip yeniden deneyin."),
      );
    }

    await stopWorkflow(audit.id, audit.workflowInstanceId);
  }

  // R2 before the row: the audit id and project id are the only record of
  // where its payloads live (they are swept by key prefix), so deleting the
  // row first would make a failed sweep unrepeatable. A failure here keeps the
  // audit and tells the user to retry instead of leaking payloads silently.
  try {
    await deleteAuditPayloads(projectId, auditId);
  } catch (error) {
    console.error(`Failed to delete Lighthouse payloads of ${auditId}:`, error);
    // Not INTERNAL_ERROR: that code is stripped to a bare id before it reaches
    // the client, and this sentence tells the user the audit is still there.
    throw new AppError(
      "UPSTREAM_UNAVAILABLE",
      t(
        "Denetimin Lighthouse çıktıları silinemedi; denetim silinmedi. Lütfen tekrar deneyin.",
      ),
    );
  }
  await AuditRepository.deleteAuditForProject(auditId, projectId);
  // Best-effort: drop the crawl scratchpad DO with the audit (it lives in
  // the seotracker-audit worker, behind the AuditEngine RPC). A missed destroy
  // self-cleans via the DO's 7-day alarm.
  try {
    await env.AUDIT_ENGINE.destroyScratchpad(auditId);
  } catch (error) {
    console.warn(`Failed to destroy audit scratchpad ${auditId}:`, error);
  }
}

export const AuditService = {
  startAudit,
  getStatus,
  getCrawlProgress,
  getResults,
  getHistory,
  remove,
} as const;
