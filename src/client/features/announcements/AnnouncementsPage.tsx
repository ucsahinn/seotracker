import { useEffect, useState } from "react";
import { Megaphone, RefreshCw } from "lucide-react";
import { EmptyState } from "@/client/components/EmptyState";
import { PageHeader, PageShell } from "@/client/components/PageShell";
import { markNotificationsReadByDedupeKeys } from "@/client/features/notifications/store";
import { formatDateTime, formatPercent } from "@/shared/format";
import { t, useLocale, type Locale } from "@/shared/i18n";
import {
  getAnnouncementText,
  getPollOptionPercentages,
  type PublicAnnouncement,
} from "@/shared/announcement";
import { useLiveAnnouncements } from "./useLiveAnnouncements";
import { markAnnouncementsRead, useReadAnnouncementIds } from "./readState";
import { hasResponded, markResponded } from "./participation";
import { submitAnnouncementResponse } from "./feed";

const CATEGORY_LABELS = {
  product: "Ürün yeniliği",
  maintenance: "Bakım",
  security: "Güvenlik",
  release: "Sürüm",
} as const;

// A neutral chip with a coloured dot: a solid ember fill read as the
// primary button, and the label already carries the category.
const CATEGORY_DOTS = {
  product: "bg-primary",
  maintenance: "bg-warning",
  security: "bg-error",
  release: "bg-info",
} as const;
const EMPTY_ANNOUNCEMENTS: PublicAnnouncement[] = [];

export function AnnouncementsPage() {
  const query = useLiveAnnouncements();
  const readIds = useReadAnnouncementIds();
  const locale = useLocale();
  const announcements = query.data ?? EMPTY_ANNOUNCEMENTS;
  const unreadIds = announcements
    .filter((item) => !readIds.includes(item.id))
    .map((item) => item.id);

  useEffect(() => {
    if (!announcements.length) return;
    markAnnouncementsRead(announcements.map((item) => item.id));
    markNotificationsReadByDedupeKeys(
      announcements.map((item) => `announcement:${item.id}`),
    );
  }, [announcements, readIds]);

  return (
    <PageShell width="reading">
      <PageHeader
        title={t("Duyurular")}
        description={t(
          "seowatcher ekibinden ürün, bakım ve güvenlik güncellemeleri.",
        )}
        actions={
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw
              className={`size-4 ${query.isFetching ? "animate-spin" : ""}`}
              aria-hidden
            />
            {t("Yenile")}
          </button>
        }
      />

      {query.isPending ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              className="h-32 animate-pulse rounded-box bg-base-200"
            />
          ))}
        </div>
      ) : query.isError && !query.data ? (
        <section
          className="rounded-box border border-[var(--hairline)] bg-base-200 p-6"
          role="status"
        >
          <h2 className="font-semibold">{t("Duyurular şu anda alınamıyor")}</h2>
          <p className="mt-1 text-sm text-muted">
            {t("Bağlantınızı kontrol edip yeniden deneyin.")}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm mt-4"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            {t("Yeniden dene")}
          </button>
        </section>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={t("Şimdilik yeni duyuru yok")}
          description={t("Yeni bir duyuru yayımlandığında burada görünecek.")}
          action={
            <a href="/release-notes" className="btn btn-primary btn-sm">
              {t("Sürüm notları")}
            </a>
          }
        />
      ) : (
        <ul className="space-y-3" aria-label={t("Duyurular")}>
          {announcements.map((item) => (
            <AnnouncementCard
              key={item.id}
              announcement={item}
              locale={locale}
              unread={unreadIds.includes(item.id)}
              refresh={() => void query.refetch()}
            />
          ))}
        </ul>
      )}
    </PageShell>
  );
}

function AnnouncementCard({
  announcement,
  locale,
  unread,
  refresh,
}: {
  announcement: PublicAnnouncement;
  locale: Locale;
  unread: boolean;
  refresh: () => void;
}) {
  const [answered, setAnswered] = useState(() => hasResponded(announcement.id));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const { title, body } = getAnnouncementText(announcement, locale);
  const prompt =
    locale === "tr" ? announcement.prompt_tr : announcement.prompt_en;
  const optionPercentages = getPollOptionPercentages(announcement.options);
  async function respond(input: { optionId?: string; answer?: string }) {
    setPending(true);
    setError("");
    try {
      await submitAnnouncementResponse({
        announcementId: announcement.id,
        ...input,
      });
      markResponded(announcement.id);
      setAnswered(true);
      setAnswer("");
      refresh();
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : t("Yanıt gönderilemedi");
      if (cause instanceof Error && cause.name === "AlreadyRespondedError") {
        markResponded(announcement.id);
        setAnswered(true);
      }
      setError(message);
    } finally {
      setPending(false);
    }
  }
  return (
    <li
      className={`rounded-box border bg-base-100 p-4 shadow-[var(--shadow-raise)] sm:p-5 ${unread ? "border-primary/50" : "border-[var(--hairline)]"}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline-strong)] px-2.5 py-0.5 text-xs font-medium text-base-content">
          <span
            className={`size-1.5 rounded-full ${CATEGORY_DOTS[announcement.category]}`}
            aria-hidden
          />
          {t(CATEGORY_LABELS[announcement.category])}
        </span>
        {unread ? (
          <span className="text-xs font-medium text-primary">{t("Yeni")}</span>
        ) : null}
        <dl className="ml-auto flex items-baseline gap-1.5 text-xs">
          <dt className="text-subtle">{t("Yayımlandı")}</dt>
          <dd className="text-muted">
            <time dateTime={announcement.publish_at}>
              {formatDateTime(announcement.publish_at)}
            </time>
          </dd>
        </dl>
      </div>
      <h2 className="mt-3 max-w-prose text-base font-semibold text-base-content">
        {title}
      </h2>
      <p className="mt-2 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">
        {body}
      </p>
      {announcement.interaction_type === "poll" ? (
        <fieldset className="mt-5 space-y-3" disabled={pending || answered}>
          <legend className="mb-3 font-medium text-base-content">
            {prompt}
          </legend>
          {announcement.options.map((option) => {
            const percent = optionPercentages[option.id];
            return (
              <div key={option.id}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm min-h-11 h-auto w-full justify-between gap-3 whitespace-normal py-2"
                  onClick={() => void respond({ optionId: option.id })}
                  disabled={answered || pending}
                >
                  <span>
                    {locale === "tr" ? option.label_tr : option.label_en}
                  </span>
                  <span>{formatPercent(percent / 100, 0)}</span>
                </button>
                <progress
                  className="progress progress-primary mt-1 h-1.5 w-full"
                  value={percent}
                  max={100}
                  aria-label={`${locale === "tr" ? option.label_tr : option.label_en}: ${formatPercent(percent / 100, 0)}`}
                />
              </div>
            );
          })}
        </fieldset>
      ) : announcement.interaction_type === "question" ? (
        <form
          className="mt-5 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void respond({ answer: answer.trim() });
          }}
        >
          <label
            className="block font-medium text-base-content"
            htmlFor={`answer-${announcement.id}`}
          >
            {prompt}
          </label>
          <textarea
            id={`answer-${announcement.id}`}
            className="textarea textarea-bordered w-full"
            maxLength={1000}
            rows={3}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            disabled={pending || answered}
            placeholder={t("Kişisel bilgi paylaşmayın")}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">
              {t(
                "Adınız veya hesabınız alınmaz. Aynı tarayıcıda saklanan katılımcı anahtarıyla bir kez yanıt verilebilir; bu, kişi başına tek yanıt garantisi değildir. Yanıtınız yöneticiler tarafından görülebilir. Kişisel bilgi yazmayın.",
              )}
            </span>
            {!answered ? (
              <button
                className="btn btn-primary btn-sm"
                type="submit"
                disabled={pending || !answer.trim()}
              >
                {pending ? t("Gönderiliyor…") : t("Yanıtla")}
              </button>
            ) : null}
          </div>
        </form>
      ) : null}
      {error ? (
        <p role="alert" className="mt-2 text-sm text-[var(--ink-error)]">
          {error}
        </p>
      ) : null}
    </li>
  );
}
