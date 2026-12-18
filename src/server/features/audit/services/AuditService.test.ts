import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIT_LIMITS } from "@/server/features/audit/services/audit-capacity";
import type * as UrlPolicy from "@/server/lib/audit/url-policy";

const mocks = vi.hoisted(() => ({
  loadSnapshot: vi.fn(),
  createAudit: vi.fn(),
  getAuditsByProject: vi.fn(),
  getIssueCountsByAudit: vi.fn(),
  getAuditForProject: vi.fn(),
  r2List: vi.fn(),
  r2Delete: vi.fn(),
  workflowGet: vi.fn(),
  deleteAuditForProject: vi.fn(),
  getAuditUsageForOrganization: vi.fn(),
  workflowCreate: vi.fn(),
  recordComparison: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  env: {
    R2: { delete: mocks.r2Delete, list: mocks.r2List },
    AUDIT_ENGINE: { destroyScratchpad: vi.fn() },
    SITE_AUDIT_WORKFLOW: {
      create: mocks.workflowCreate,
      get: mocks.workflowGet,
    },
  },
}));
vi.mock("@/server/features/audit/repositories/AuditRepository", () => ({
  AuditRepository: {
    createAudit: mocks.createAudit,
    recordComparison: mocks.recordComparison,
    getAuditsByProject: mocks.getAuditsByProject,
    getIssueCountsByAudit: mocks.getIssueCountsByAudit,
    getAuditForProject: mocks.getAuditForProject,
    deleteAuditForProject: mocks.deleteAuditForProject,
    getAuditUsageForOrganization: mocks.getAuditUsageForOrganization,
  },
}));
vi.mock("@/server/features/lighthouse/pagespeed-config", () => ({
  getPageSpeedApiKey: vi.fn().mockResolvedValue("key"),
}));
// Only the network-facing checks are stubbed; redaction stays real.
vi.mock("@/server/lib/audit/url-policy", async (importOriginal) => ({
  ...(await importOriginal<typeof UrlPolicy>()),
  normalizeAndValidateStartUrl: vi.fn(async (url: string) => url),
  resolveStartUrlRedirects: vi.fn(async (url: string) => url),
}));
vi.mock("@/server/features/audit/services/auditReconciler", () => ({
  reconcileRunningAudit: vi.fn(),
  reconcileStaleAudits: vi.fn(),
}));

vi.mock("./panelAuditSnapshot", () => ({
  loadPanelAuditSnapshot: mocks.loadSnapshot,
}));

import { AuditService } from "./AuditService";

function start() {
  return AuditService.startAudit({
    actorUserId: "u",
    organizationId: "o",
    projectId: "p",
    startUrl: "https://example.com",
  });
}

beforeEach(() => {
  mocks.workflowGet.mockRejectedValue(new Error("gone"));
  mocks.workflowCreate.mockResolvedValue(undefined);
  mocks.getAuditUsageForOrganization.mockResolvedValue({
    runningCount: 1,
    capacityUnits: 0,
  });
});

// The usage read happens after this audit's own row is inserted, so the count
// already includes it: exactly the limit passes, one more refuses.
describe("AuditService.startAudit limits", () => {
  it("ERR-01 preserves tracking when an accepted create cannot be confirmed stopped", async () => {
    mocks.workflowCreate.mockRejectedValueOnce(new Error("response lost"));
    mocks.workflowGet.mockResolvedValueOnce({
      terminate: vi.fn().mockRejectedValue(new Error("unavailable")),
      status: vi.fn().mockRejectedValue(new Error("unavailable")),
    });
    await expect(start()).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.createAudit).toHaveBeenCalledOnce();
    expect(mocks.deleteAuditForProject).not.toHaveBeenCalled();
  });

  it("ERR-01 rolls back an accepted create only after confirmed termination", async () => {
    const failure = new Error("response lost");
    mocks.workflowCreate.mockRejectedValueOnce(failure);
    mocks.workflowGet.mockResolvedValueOnce({
      terminate: vi.fn().mockResolvedValue(undefined),
    });
    await expect(start()).rejects.toBe(failure);
    expect(mocks.deleteAuditForProject).toHaveBeenCalledOnce();
  });

  it("allows the maximum number of running audits and refuses one more", async () => {
    mocks.getAuditUsageForOrganization.mockResolvedValue({
      runningCount: AUDIT_LIMITS.maxRunningAudits,
      capacityUnits: 0,
    });
    await expect(start()).resolves.toHaveProperty("auditId");

    mocks.getAuditUsageForOrganization.mockResolvedValue({
      runningCount: AUDIT_LIMITS.maxRunningAudits + 1,
      capacityUnits: 0,
    });
    await expect(start()).rejects.toMatchObject({
      code: "AUDIT_ALREADY_RUNNING",
    });
    expect(mocks.deleteAuditForProject).toHaveBeenCalledTimes(1);
  });

  it("allows capacity exactly at the ceiling and refuses above it", async () => {
    mocks.getAuditUsageForOrganization.mockResolvedValue({
      runningCount: 1,
      capacityUnits: AUDIT_LIMITS.maxCapacityUnits,
    });
    await expect(start()).resolves.toHaveProperty("auditId");

    mocks.getAuditUsageForOrganization.mockResolvedValue({
      runningCount: 1,
      capacityUnits: AUDIT_LIMITS.maxCapacityUnits + 1,
    });
    await expect(start()).rejects.toMatchObject({
      code: "AUDIT_CAPACITY_REACHED",
    });
  });
});

describe("AuditService.remove", () => {
  beforeEach(() => {
    mocks.getAuditForProject.mockResolvedValue({
      id: "a1",
      status: "completed",
    });
    mocks.r2List
      .mockResolvedValueOnce({ objects: [{ key: "k1" }, { key: "k2" }] })
      .mockResolvedValue({ objects: [] });
  });

  it("sweeps the audit's R2 prefix until it is empty, then deletes the rows", async () => {
    await AuditService.remove("a1", "p");

    expect(mocks.r2List).toHaveBeenCalledWith(
      expect.objectContaining({ prefix: "site-audit/p/a1/" }),
    );
    expect(mocks.r2Delete).toHaveBeenCalledWith(["k1", "k2"]);
    expect(mocks.deleteAuditForProject).toHaveBeenCalledWith("a1", "p");
  });

  it("keeps the audit when its R2 payloads cannot be deleted", async () => {
    mocks.r2Delete.mockRejectedValue(new Error("r2 down"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(AuditService.remove("a1", "p")).rejects.toMatchObject({
      code: "UPSTREAM_UNAVAILABLE",
    });
    expect(mocks.deleteAuditForProject).not.toHaveBeenCalled();
  });

  describe("a running audit", () => {
    beforeEach(() => {
      mocks.getAuditForProject.mockResolvedValue({
        id: "a1",
        status: "running",
        workflowInstanceId: "a1",
      });
      vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    it("is not deleted while the workflow state cannot be verified", async () => {
      mocks.workflowGet.mockRejectedValue(new Error("control plane timeout"));

      await expect(AuditService.remove("a1", "p")).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(mocks.deleteAuditForProject).not.toHaveBeenCalled();
    });

    it("is not deleted when terminate fails and the status is unreadable or live", async () => {
      const instance = {
        terminate: vi.fn().mockRejectedValue(new Error("busy")),
        status: vi.fn().mockRejectedValue(new Error("boom")),
      };
      mocks.workflowGet.mockResolvedValue(instance);
      await expect(AuditService.remove("a1", "p")).rejects.toMatchObject({
        code: "CONFLICT",
      });

      instance.status.mockResolvedValue({ status: "running" });
      await expect(AuditService.remove("a1", "p")).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(mocks.deleteAuditForProject).not.toHaveBeenCalled();
    });

    it("is deleted once the instance is confirmed gone or terminal", async () => {
      mocks.workflowGet.mockRejectedValueOnce(new Error("instance.not_found"));
      await AuditService.remove("a1", "p");

      mocks.workflowGet.mockResolvedValueOnce({
        terminate: vi.fn().mockRejectedValue(new Error("already done")),
        status: vi.fn().mockResolvedValue({ status: "complete" }),
      });
      await AuditService.remove("a1", "p");

      expect(mocks.deleteAuditForProject).toHaveBeenCalledTimes(2);
    });
  });
});

it("F17/F18 history retains stored scope and safe failure codes without raw diagnostics", async () => {
  mocks.getAuditsByProject.mockResolvedValue([
    {
      id: "a",
      startUrl: "https://example.com",
      status: "failed",
      pagesCrawled: 7,
      pagesTotal: 144,
      config: JSON.stringify({ maxPages: 20, lighthouseStrategy: "none" }),
      errorCode: "oom",
      errorDetail: "private diagnostic",
      failedPhase: "crawling",
    },
  ]);
  mocks.getIssueCountsByAudit.mockResolvedValue(new Map());
  const [row] = await AuditService.getHistory("p");
  expect(row).toMatchObject({
    maxPages: 20,
    errorCode: "oom",
    failedPhase: "crawling",
    issues: { critical: 0, warning: 0, info: 0 },
  });
  expect(row).not.toHaveProperty("errorDetail");
});

const historySnapshot = (pages: number) => ({
  startUrl: "https://example.com",
  completed: true,
  config: { maxPages: 300, lighthouseStrategy: "none" },
  pages: Array.from({ length: pages }, (_, i) => ({
    url: "https://example.com/" + i,
    fetchClass: "ok",
  })),
  measuredChecks: ["title-missing"],
  counts: [],
});
const historyRow = (id: string, pagesCrawled: number, startedAt: string) => ({
  id,
  startUrl: "https://example.com",
  status: "completed",
  pagesCrawled,
  startedAt,
  config: JSON.stringify({ maxPages: 300, lighthouseStrategy: "none" }),
});

it("C24 history uses persisted population and coverage instead of count normalization", async () => {
  mocks.getAuditsByProject.mockResolvedValue([
    historyRow("a", 20, "2026-01-01"),
    historyRow("b", 144, "2026-02-01"),
    historyRow("c", 144, "2026-03-01"),
  ]);
  mocks.getIssueCountsByAudit.mockResolvedValue(new Map());
  mocks.loadSnapshot.mockImplementation(
    async (_projectId: string, id: string) =>
      historySnapshot(id === "a" ? 20 : 144),
  );
  const rows = await AuditService.getHistory("p");
  expect(rows.find((row) => row.id === "b")?.comparison).toEqual({
    previousAuditId: "a",
    compatible: false,
  });
  expect(rows.find((row) => row.id === "c")?.comparison).toEqual({
    previousAuditId: "b",
    compatible: true,
  });
});

it("history reads a stored verdict instead of reloading the audits' rows", async () => {
  mocks.getAuditsByProject.mockResolvedValue([
    historyRow("a", 144, "2026-01-01"),
    {
      ...historyRow("b", 144, "2026-02-01"),
      comparedToAuditId: "a",
      comparisonCompatible: true,
    },
    // Its stored previous audit was deleted: the verdict no longer applies.
    {
      ...historyRow("c", 144, "2026-03-01"),
      comparedToAuditId: "gone",
      comparisonCompatible: true,
    },
  ]);
  mocks.getIssueCountsByAudit.mockResolvedValue(new Map());
  mocks.loadSnapshot.mockResolvedValue(historySnapshot(144));
  const rows = await AuditService.getHistory("p");
  expect(rows.find((row) => row.id === "b")?.comparison?.compatible).toBe(true);
  expect(mocks.loadSnapshot).toHaveBeenCalledTimes(2);
  expect(mocks.recordComparison).toHaveBeenCalledExactlyOnceWith(
    "c",
    "b",
    true,
  );
});

it("history does not read the rows of two audits whose settings differ", async () => {
  mocks.getAuditsByProject.mockResolvedValue([
    historyRow("a", 144, "2026-01-01"),
    {
      ...historyRow("b", 144, "2026-02-01"),
      config: JSON.stringify({
        maxPages: 300,
        lighthouseStrategy: "none",
        externalChecks: true,
      }),
    },
  ]);
  mocks.getIssueCountsByAudit.mockResolvedValue(new Map());
  const rows = await AuditService.getHistory("p");
  const latest = rows.find((row) => row.id === "b");
  expect(latest?.comparison).toEqual({
    previousAuditId: "a",
    compatible: false,
  });
  expect(mocks.loadSnapshot).not.toHaveBeenCalled();
  // The setting a rerun has to repeat travels with the row.
  expect(latest?.externalChecks).toBe(true);
});
