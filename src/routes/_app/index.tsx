import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getProjects } from "@/serverFunctions/projects";
import {
  clearLastProjectId,
  getLastProjectId,
} from "@/client/lib/active-project";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import { UnauthenticatedErrorCard } from "@/client/components/UnauthenticatedErrorCard";
import { t } from "@/shared/i18n";
import { Spinner } from "@/client/components/Spinner";

export const Route = createFileRoute("/_app/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();

  const { data, error, isError, refetch } = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
    retry: false,
  });

  useEffect(() => {
    if (!data || data.length === 0) return;

    // localStorage is untrusted — only honor the remembered project if it's
    // actually in the org's list; otherwise fall back to the most recent and
    // clear the stale id.
    const lastProjectId = getLastProjectId();
    const target = data.find((project) => project.id === lastProjectId);
    if (lastProjectId && !target) {
      clearLastProjectId();
    }

    void navigate({
      to: "/p/$projectId",
      params: { projectId: (target ?? data[0]).id },
    });
  }, [data, navigate]);

  if (isError) {
    const errorCode = getErrorCode(error);

    if (
      errorCode === "AUTH_CONFIG_MISSING" ||
      errorCode === "UNAUTHENTICATED"
    ) {
      return (
        <div className="flex items-center justify-center h-full p-4">
          <UnauthenticatedErrorCard
            message={t("Bu çalışma alanına girişiniz doğrulanamadı.")}
            onRetry={() => {
              void refetch();
            }}
          />
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center h-full p-4">
        <div className="flex flex-col items-center gap-3 max-w-xl">
          <p className="text-[var(--ink-error)] text-center">
            {getStandardErrorMessage(
              error,
              t("Bir şeyler ters gitti. Yardım ekranındaki günlüklere bakın."),
            )}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void refetch()}
          >
            {t("Yeniden dene")}
          </button>
        </div>
      </div>
    );
  }

  // A spinner is right here and a skeleton would not be: this route resolves
  // the project and redirects, so nothing renders at this URL.
  return (
    <div className="flex items-center justify-center h-full">
      <Spinner size="lg" label={t("Yükleniyor")} />
    </div>
  );
}
