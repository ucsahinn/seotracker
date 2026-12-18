import { z } from "zod";
import {
  DEFAULT_AUDIT_PAGES,
  MIN_AUDIT_PAGES,
  MAX_AUDIT_PAGES,
} from "@/shared/audit-limits";

// ─── Server function input schemas ──────────────────────────────────────────

export const startAuditSchema = z.object({
  projectId: z.string().min(1),
  startUrl: z.string().min(1, "URL is required").max(2048),
  maxPages: z
    .number()
    .int()
    .min(MIN_AUDIT_PAGES)
    .max(MAX_AUDIT_PAGES)
    .optional()
    .default(DEFAULT_AUDIT_PAGES),
  lighthouseStrategy: z.enum(["auto", "none"]).optional().default("auto"),
  externalChecks: z.boolean().optional().default(true),
});

export const getAuditStatusSchema = z.object({
  projectId: z.string().min(1),
  auditId: z.string().min(1),
});

export const getAuditResultsSchema = z.object({
  projectId: z.string().min(1),
  auditId: z.string().min(1),
});

export const getAuditPageAnchorsSchema = z.object({
  projectId: z.string().min(1),
  auditId: z.string().min(1),
  pageId: z.string().min(1),
});

export const getAuditHistorySchema = z.object({
  projectId: z.string().min(1),
});

export const deleteAuditSchema = z.object({
  projectId: z.string().min(1),
  auditId: z.string().min(1),
});

export const getCrawlProgressSchema = z.object({
  projectId: z.string().min(1),
  auditId: z.string().min(1),
});

// ─── URL search params schema for /p/$projectId/audit ────────────────────────

const auditTabs = [
  "todo",
  "checks",
  "facts",
  "issues",
  "pages",
  "performance",
  "index",
] as const;

/** The audit result tabs, validated out of the URL and back into the UI. */
export type AuditTab = (typeof auditTabs)[number];

export const auditSearchSchema = z.object({
  auditId: z.string().optional().catch(undefined),
  pageUrl: z.string().url().max(2048).optional().catch(undefined),
  issueType: z.string().min(1).max(120).optional().catch(undefined),
  tab: z.enum(auditTabs).catch("todo").default("todo"),
  // Opens the issue list already narrowed, e.g. from the dashboard bar.
  severity: z.enum(["critical", "warning", "info"]).optional().catch(undefined),
});
