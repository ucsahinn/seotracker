import { useQuery } from "@tanstack/react-query";
import { Modal } from "@/client/components/Modal";
import { EmptyState } from "@/client/components/EmptyState";
import { Skeleton } from "@/client/components/Skeleton";
import { UrlCell } from "@/client/components/table/UrlCell";
import { getAuditPageAnchors } from "@/serverFunctions/audit";
import { t } from "@/shared/i18n";

/**
 * The link texts one page uses for its internal links. The crawler stores the
 * first text seen per target; icon-only links have none. Audits from before
 * this was stored come back empty.
 */
export function PageAnchorsModal({
  projectId,
  auditId,
  pageId,
  pageUrl,
  onClose,
}: {
  projectId: string;
  auditId: string;
  pageId: string;
  pageUrl: string;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ["audit-page-anchors", projectId, auditId, pageId],
    queryFn: () =>
      getAuditPageAnchors({ data: { projectId, auditId, pageId } }),
    // A finished audit never changes.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  return (
    <Modal
      onClose={onClose}
      labelledBy="page-anchors-title"
      maxWidth="max-w-2xl"
    >
      <div className="space-y-1">
        <h3 id="page-anchors-title" className="text-lg font-semibold">
          {t("Bağlantı metinleri")}
        </h3>
        <p className="break-all text-xs text-muted">{pageUrl}</p>
      </div>
      {query.isPending ? (
        <Skeleton variant="list" rows={6} />
      ) : query.isError ? (
        <p role="alert" className="text-sm text-[var(--ink-error)]">
          {t("Bağlantı metinleri yüklenemedi.")}
        </p>
      ) : query.data.length === 0 ? (
        <EmptyState
          compact
          title={t("Bu denetimde bağlantı metni kaydedilmedi")}
        />
      ) : (
        <div className="overflow-auto rounded-box border border-base-300">
          <table className="table table-sm">
            <caption className="sr-only">{t("Bağlantı metinleri")}</caption>
            <thead>
              <tr>
                <th>{t("Metin")}</th>
                <th>{t("Hedef sayfa")}</th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((row) => (
                <tr key={row.targetUrl}>
                  <td className="max-w-[9rem] break-words sm:max-w-[240px]">
                    {row.anchor}
                  </td>
                  <td className="max-w-[9rem] sm:max-w-[280px]">
                    <UrlCell
                      url={row.targetUrl}
                      label={row.targetUrl}
                      className="text-xs"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
        >
          {t("Kapat")}
        </button>
      </div>
    </Modal>
  );
}
