import { createServerFn } from "@tanstack/react-start";
import { SearchPerformanceService } from "@/server/features/gsc/services/SearchPerformanceService";
import { getCannibalization } from "@/server/features/gsc/services/CannibalizationService";
import { buildSearchReportHtml } from "@/server/features/search/report/buildSearchReportHtml";
import { ReportService } from "@/server/features/reports/services/ReportService";
import { AppError } from "@/server/lib/errors";
import { APP_REPORT_CREATOR } from "@/shared/report-creator";
import { requireProjectContext } from "@/serverFunctions/middleware";
import { REPORT_MAX_HTML_BYTES } from "@/types/schemas/reports";
import { searchReportInputSchema } from "@/types/schemas/search-performance";
import { t } from "@/shared/i18n";
import { addIsoDays } from "@/shared/dataFreshness";

/**
 * Turns the Search performance view on screen into a saved, printable report.
 *
 * Re-reads the canonical server view with the same requested filters. The
 * displayed dates pinned. Google may revise measurements within those days;
 * the document discloses the refetch. The document
 * is built here and stored in the local reports table.
 */
export const createSearchReport = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(searchReportInputSchema)
  .handler(async ({ context, data }) => {
    const filters = {
      dateRange: data.dateRange,
      device: data.device,
      country: data.country,
      searchType: data.searchType,
    };
    const view = await SearchPerformanceService.getView({
      projectId: context.projectId,
      filters,
      window: data.window,
    });
    // Only the ordinary seven-day preset widens to 28 days. Anchor even
    // that analysis to the displayed end date, across Google's midnight.
    const overlapStart =
      data.dateRange === "last_7_days" && !data.pinned
        ? addIsoDays(view.window.endDate, -27)
        : view.window.startDate;
    const overlaps = await getCannibalization({
      projectId: context.projectId,
      window: { startDate: overlapStart, endDate: view.window.endDate },
      device: data.device,
      country: data.country,
      searchType: data.searchType,
    }).catch(() => null);

    const sourceKey = JSON.stringify([
      "native-search-v1",
      context.projectId,
      view.siteUrl,
      view.window.startDate,
      view.window.endDate,
      view.filters.searchType,
      view.filters.device,
      view.filters.country,
    ]);
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(sourceKey),
    );
    const discriminator = Array.from(new Uint8Array(digest))
      .slice(0, 16)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const document = buildSearchReportHtml({
      view,
      overlaps,
      titleDiscriminator: discriminator,
    });
    if (
      new TextEncoder().encode(document.html).length > REPORT_MAX_HTML_BYTES
    ) {
      throw new AppError(
        "VALIDATION_ERROR",
        t(
          "Arama performansı raporu saklama sınırını aşıyor. Daha kısa bir dönem ya da filtre seçip yeniden deneyin.",
        ),
      );
    }

    const saved = await ReportService.saveReport({
      nativeKind: "search-performance-export",
      nativeIdentity: sourceKey,
      projectId: context.projectId,
      organizationId: context.organizationId,
      title: document.title,
      summary: document.summary,
      html: document.html,
      createdBy: APP_REPORT_CREATOR,
      createdByUserId: context.userId,
    });
    return { reportId: saved.reportId, title: saved.title };
  });
