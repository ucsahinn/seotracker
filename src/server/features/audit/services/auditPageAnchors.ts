import { AuditRepository } from "../repositories/AuditRepository";
import { AppError } from "@/server/lib/errors";

/**
 * The internal link texts one page carries. Audits from before link texts were
 * stored have none, which is an empty list, not an error.
 */
export async function getAuditPageAnchors(
  auditId: string,
  projectId: string,
  pageId: string,
) {
  const audit = await AuditRepository.getAuditForProject(auditId, projectId);
  if (!audit) throw new AppError("NOT_FOUND");
  return AuditRepository.getAnchorsForPage(auditId, pageId);
}
