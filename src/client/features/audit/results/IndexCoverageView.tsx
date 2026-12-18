import { QuotaCard } from "@/client/features/quotas/QuotaCard";
import { FactStrip } from "@/client/components/FactStrip";
import { GSC_DAILY_INSPECTION_LIMIT } from "@/shared/gsc";
import { t } from "@/shared/i18n";
import { ProgressBar } from "@/client/components/ProgressBar";
import { notify } from "@/client/features/notifications/notify";
type CoverageRow = Awaited<
  ReturnType<typeof getAuditIndexCoverage>
>["rows"][number];
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RefreshCw, SearchCheck } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/client/components/EmptyState";
import { MetricRow, MetricTile } from "@/client/components/MetricTile";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { formatDateTime, formatNumber } from "@/client/lib/format";
import {
  getAuditIndexCoverage,
  refreshAuditIndexCoverage,
} from "@/serverFunctions/indexCoverage";
import { QueryErrorState } from "@/client/components/QueryErrorState";
import { CoverageTable } from "@/client/features/audit/results/CoverageTable";
import { CoverageVerdictDonut } from "@/client/features/audit/results/CoverageVerdictDonut";
import {
  coverageBucket,
  countCoverage,
  type CoverageBucket,
} from "@/client/features/audit/results/coverageBuckets";

/** Pages one run of the button asks about; MAX_PER_RUN in gsc/indexCoverage.ts. */
const INSPECT_BATCH = 25;

/**
 * What Google says about the pages the crawler found.
 *
 * The crawl can only establish that a page *could* be indexed. Whether Google
 * agreed is the question that decides whether the page earns anything, and
 * the URL Inspection API answers it for free. The two disagree more often
 * than people expect.
 */
export function IndexCoverageView({
  projectId,
  auditId,
  onRowsChange,
  onVisibleChange,
}: {
  projectId: string;
  auditId: string;
  /** Hands the rows to the export menu a level up; undefined while loading. */
  onRowsChange?: (rows: CoverageRow[] | undefined) => void;
  /** What the donut filter leaves on screen, which is what an export writes. */
  onVisibleChange?: (rows: CoverageRow[] | null) => void;
}) {
  const queryClient = useQueryClient();
  const queryKey = ["indexCoverage", projectId, auditId] as const;

  const coverage = useQuery({
    queryKey,
    queryFn: () => getAuditIndexCoverage({ data: { projectId, auditId } }),
  });

  /*
   * Handed up so the export menu one level away writes these rows. The
   * query lives here, and duplicating it upstairs would mean two fetches
   * of the same quota-backed cache.
   */
  const rows = coverage.data?.rows;
  // Set by the donut; the table below shows only this group. Null is all.
  const [bucket, setBucket] = useState<CoverageBucket | null>(null);
  // Memoised: the parent stores this array, and a new one on every render
  // made the two components re-render each other without end.
  const shownRows = useMemo(
    () =>
      bucket === null
        ? rows
        : rows?.filter((row) => coverageBucket(row) === bucket),
    [rows, bucket],
  );
  useEffect(() => {
    /*
     * `undefined` while the query is in flight, the rows once they arrive.
     *
     * Reporting `[]` during the flight made the tab label upstairs read
     * "(0)" for a moment and an export clicked then wrote an empty file.
     * But holding the previous value was worse: switching to another audit
     * with this tab open left the parent holding the *old* audit's rows,
     * so the label counted one crawl while the screen drew another -- and
     * an export in that moment wrote a different audit's coverage.
     */
    onRowsChange?.(rows);
    onVisibleChange?.(shownRows ?? null);
  }, [onRowsChange, onVisibleChange, rows, shownRows]);

  const refresh = useMutation({
    mutationFn: () =>
      refreshAuditIndexCoverage({ data: { projectId, auditId } }),
    onSuccess: async (result) => {
      if (result.status === "needs_gsc") {
        toast.error(
          t(
            "Search Console bağlı değil. Sayfaların Google'daki durumunu görmek için önce bağlayın.",
          ),
        );
        return;
      }
      if (result.inspected === 0) {
        /*
         * Nothing was asked. The button is disabled while `due === 0`, so a
         * click that reaches here almost always means the daily quota is
         * gone, not that the work is done -- and this branch used to answer
         * it with a green "everything is up to date" while pages waited.
         */
        if (result.quotaRemaining === 0) {
          toast.error(
            t(
              "Google'ın günlük {limit} adres sınırı doldu. {count} sayfa sırada, sınır birkaç saat içinde yenilenir.",
              {
                limit: formatNumber(GSC_DAILY_INSPECTION_LIMIT),
                count: result.remaining,
              },
            ),
          );
        } else {
          toast.success(t("Tüm sayfalar güncel, sorulacak bir şey yok."));
        }
        return;
      }
      // Separate sentences, each translated whole.
      const sentences = [
        t("{count} sayfa soruldu.", { count: result.inspected }),
      ];
      if (result.remaining > 0) {
        sentences.push(t("{count} sayfa kaldı.", { count: result.remaining }));
      }
      // The daily cap is worth naming only when it is close enough to stop
      // the next run; otherwise it is a number nobody needs.
      if (result.quotaRemaining < 100) {
        sentences.push(
          t("Bugünkü kotadan {count} sorgu kaldı.", {
            count: result.quotaRemaining,
          }),
        );
      }
      notify({
        kind: "inspection",
        title: sentences.join(" "),
        importance: "low",
        projectId,
      });
    },
    onError: (error) =>
      toast.error(
        getStandardErrorMessage(
          error,
          t("Google'daki durum sorulamadı. Birazdan tekrar deneyin."),
        ),
      ),
    // URL Inspection spends the daily quota whether or not the call succeeds,
    // and answers already received are saved before an error is rethrown, so
    // the table must refetch after a failure too.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["quotaStatus", projectId] }),
      ]),
  });

  const data = coverage.data;
  const allRows = data?.rows;
  const bucketCounts = useMemo(() => countCoverage(allRows ?? []), [allRows]);
  // A group emptied by a refresh would leave a header over no rows and a
  // donut selection pointing at nothing.
  useEffect(() => {
    if (bucket !== null && allRows && bucketCounts[bucket] === 0)
      setBucket(null);
  }, [allRows, bucket, bucketCounts]);
  const visibleRows = useMemo(
    () =>
      bucket === null
        ? (allRows ?? [])
        : (allRows ?? []).filter((row) => coverageBucket(row) === bucket),
    [allRows, bucket],
  );

  if (coverage.isPending) {
    return (
      <div className="space-y-3" aria-busy>
        <div className="skeleton h-[104px]" />
        <div className="skeleton h-64" />
      </div>
    );
  }

  if (coverage.isError) {
    return (
      <div className="rounded-box border border-base-300 bg-base-100">
        <QueryErrorState
          compact
          error={coverage.error}
          onRetry={() => void coverage.refetch()}
          title={t("Dizin durumu yüklenemedi")}
        />
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <EmptyState
        icon={SearchCheck}
        title={t("Sorulacak sayfa yok")}
        description={t(
          "Bu denetimde Google'ın dizine alabileceği bir sayfa yok.",
        )}
      />
    );
  }

  // Asked, not answered. An audit where every inspection errored has
  // `checked === 0` but plenty to show: the error strings live in the table.
  const neverChecked = data.asked === 0;

  return (
    <div className="space-y-4">
      <FactStrip
        label={t("Dizin durumu")}
        facts={[
          {
            label: t("Kaynak"),
            value: "Search Console",
            hint: "URL Inspection",
          },
          {
            label: t("Tarih"),
            value: data.lastCheckedAt
              ? formatDateTime(data.lastCheckedAt)
              : t("Henüz kontrol edilmedi"),
          },
        ]}
        detailsLabel={t("Ayrıntılar")}
        details={
          <div className="max-w-prose space-y-1.5">
            <p>
              {data.canonicalMismatches > 0
                ? t(
                    "Kontrol edilen {checked} sayfanın {count} tanesinde Google başka bir adresi asıl saydı. Bu sayfaların canonical etiketini ve iç bağlantılarını kontrol edin.",
                    {
                      checked: formatNumber(data.asked),
                      count: formatNumber(data.canonicalMismatches),
                    },
                  )
                : t(
                    "Kontrol edilen {checked} sayfanın hiçbirinde Google başka bir adresi asıl saymadı.",
                    { checked: formatNumber(data.asked) },
                  )}
            </p>
            <p>
              {data.lastCheckedAt
                ? t("Son kontrol {date} tarihinde yapıldı.", {
                    date: formatDateTime(data.lastCheckedAt),
                  })
                : t("Bu denetimdeki sayfalar henüz Google'a sorulmadı.")}
            </p>
            <p>
              {t(
                "Google günde en çok {limit} adres sormanıza izin verir. Her seferde {batch} sayfa kontrol edilir. Önce hiç sorulmamış olanlara, sonra Google'ın dizine almadıklarına bakılır.",
                {
                  limit: formatNumber(GSC_DAILY_INSPECTION_LIMIT),
                  batch: formatNumber(INSPECT_BATCH),
                },
              )}
            </p>
          </div>
        }
      />
      {neverChecked ? null : (
        <CoverageVerdictDonut
          counts={bucketCounts}
          selected={bucket}
          onSelect={setBucket}
        />
      )}
      <MetricRow>
        <MetricTile
          label={t("Google'ın farklı adresi seçtiği sayfalar")}
          value={neverChecked ? null : formatNumber(data.canonicalMismatches)}
          animateTo={{ value: data.canonicalMismatches, format: formatNumber }}
        />
        <MetricTile
          label={t("Henüz kontrol edilmedi")}
          // `pending`, as the donut and the row badges count it. `due` also
          // holds answered pages whose answer has aged, and read "40 not
          // checked yet" beside forty rows saying "on Google".
          value={formatNumber(data.pending)}
          animateTo={{ value: data.pending, format: formatNumber }}
        />
      </MetricRow>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="btn btn-primary min-h-11"
          /* `due`, not `pending`: a page Google already answered becomes
             worth re-asking once the answer ages out, and keying off
             `pending` left the button disabled while there was work. */
          disabled={refresh.isPending || data.due === 0}
          onClick={() => refresh.mutate()}
        >
          {refresh.isPending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <RefreshCw className="size-4" />
          )}
          {refresh.isPending
            ? t("Google'dan yanıt bekleniyor…")
            : t("Google'da durumunu kontrol et")}
        </button>
      </div>

      {refresh.isPending && (
        <ProgressBar
          // One run asks at most a batch; `due` is what was waiting when it
          // started, so the smaller of the two is how many are in flight.
          label={t("{count} sayfa soruluyor", {
            count: formatNumber(Math.min(data.due, INSPECT_BATCH)),
          })}
          indeterminate
          showPercent={false}
        />
      )}

      <QuotaCard
        projectId={projectId}
        kinds={["url_inspection"]}
        refreshable={false}
      />

      {neverChecked ? (
        <EmptyState
          icon={SearchCheck}
          title={t("Henüz kontrol edilmedi")}
          description={t(
            "Taradığınız sayfaların gerçekten dizine girip girmediğini görmek için yukarıdaki düğmeyi kullanın.",
          )}
        />
      ) : (
        <CoverageTable
          rows={visibleRows}
          filtered={bucket !== null}
          onClearFilter={() => setBucket(null)}
        />
      )}
    </div>
  );
}
