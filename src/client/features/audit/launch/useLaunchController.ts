import * as React from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  deleteAudit,
  getAuditHistory,
  startAudit,
} from "@/serverFunctions/audit";
import { getProjects } from "@/serverFunctions/projects";
import {
  DEFAULT_LAUNCH_FORM_VALUES,
  getMaxPagesLimit,
  MIN_PAGES,
  type LaunchFormValues,
} from "@/client/features/audit/launch/types";
import {
  createFormValidationErrors,
  shouldValidateFieldOnChange,
} from "@/client/lib/forms";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { t } from "@/shared/i18n";

function getLaunchValidationErrors(
  value: LaunchFormValues,
  shouldValidateUntouchedField: boolean,
) {
  if (value.url.trim()) {
    return null;
  }

  if (!shouldValidateUntouchedField) {
    return null;
  }

  return createFormValidationErrors({
    fields: {
      url: t("Taranacak site adresini girin."),
    },
  });
}

export function useLaunchController({
  projectId,
  onAuditStarted,
}: {
  projectId: string;
  onAuditStarted: (auditId: string) => void;
}) {
  const maxPagesLimit = getMaxPagesLimit();
  const [largeCrawl, setLargeCrawl] = React.useState<{
    pages: number;
    resolve: (confirmed: boolean) => void;
  } | null>(null);
  const historyQuery = useQuery({
    queryKey: ["audit-history", projectId],
    queryFn: () => getAuditHistory({ data: { projectId } }),
    /*
     * A running audit's row sat on "Sürüyor" until a hard reload. The detail
     * view three clicks away polls every 3s; this list, which is where an
     * operator waits after pressing start, did not poll at all.
     */
    refetchInterval: (query) =>
      query.state.data?.some((audit) => audit.status === "running")
        ? 5_000
        : false,
  });
  // Same key the projects screen uses, so this is a cache read in practice.
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => getProjects(),
  });
  const domain =
    projectsQuery.data?.find((entry) => entry.id === projectId)?.domain ?? null;
  const { startMutation, deleteMutation } = useLaunchMutations({
    projectId,
    historyRefetch: historyQuery.refetch,
  });

  /** Set once a submit actually started an audit (see `rerunAudit`). */
  const startedRef = React.useRef(false);

  const launchForm = useForm({
    defaultValues: DEFAULT_LAUNCH_FORM_VALUES,
    validators: {
      onChange: ({ formApi, value }) =>
        getLaunchValidationErrors(
          value,
          shouldValidateFieldOnChange(formApi, "url"),
        ),
      onSubmit: ({ value }) => getLaunchValidationErrors(value, true),
    },
    onSubmit: async ({ formApi, value }) => {
      const effectiveMaxPages = commitMaxPagesInput(launchForm, maxPagesLimit);
      formApi.setErrorMap({ onSubmit: undefined });

      if (effectiveMaxPages > 500) {
        const confirmed = await new Promise<boolean>((resolve) =>
          setLargeCrawl({ pages: effectiveMaxPages, resolve }),
        );
        setLargeCrawl(null);
        if (!confirmed) {
          return;
        }
      }

      try {
        const result = await startMutation.mutateAsync({
          projectId,
          startUrl: value.url,
          maxPages: effectiveMaxPages,
          lighthouseStrategy: value.runLighthouse ? "auto" : "none",
          externalChecks: value.checkExternal,
        });
        startedRef.current = true;
        toast.success(t("Denetim başlatıldı"));
        onAuditStarted(result.auditId);
      } catch (error) {
        formApi.setErrorMap({
          onSubmit: createFormValidationErrors({
            form: getStandardErrorMessage(error, t("Denetim başlatılamadı")),
          }),
        });
      }
    },
  });

  /*
   * Prefill the start URL from the project's own site.
   *
   * Onboarding asks for the domain, then the dashboard's "Denetim çalıştır"
   * button dropped the operator on an empty field and asked for it again.
   * Only while the field is untouched, so it never fights someone typing,
   * and it waits for the query because the form's defaults are read once.
   */
  React.useEffect(() => {
    if (!domain) return;
    if (launchForm.getFieldMeta("url")?.isDirty) return;
    if (launchForm.getFieldValue("url")) return;
    launchForm.setFieldValue("url", domain);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- form identity is stable
  }, [domain]);

  return {
    launchForm,
    /** Pending large-crawl confirmation; the view renders it as a modal. */
    largeCrawl,
    historyQuery,
    /** The project's own site, so the history can open on its audits. */
    projectDomain: domain,
    maxPagesLimit,
    commitMaxPagesInput: () => commitMaxPagesInput(launchForm, maxPagesLimit),
    deleteAudit: (auditId: string) => deleteMutation.mutate(auditId),
    // Exposed so the view can disable its confirm button while the delete is
    // in flight, the way every other destructive action in the app does.
    isDeleting: deleteMutation.isPending,
    // True while a start request is in flight, so "run again" can wait.
    isStarting: startMutation.isPending,
    /*
     * Run a past audit again with the settings it used.
     *
     * Goes through the form rather than straight to the mutation, so the URL
     * is validated the same way, the large-crawl confirmation still appears,
     * and a failure lands in the same place as one raised by the form. It
     * also leaves the form showing what is running, which is where the
     * operator looks next.
     */
    rerunAudit: (audit: {
      startUrl: string;
      pagesTotal: number;
      pagesCrawled: number;
      ranLighthouse: boolean;
      /** Absent on history rows cached before the server sent it. */
      externalChecks?: boolean;
    }) => {
      // A second click (or a click while the form is submitting) used to
      // queue a second audit and overwrite what the operator had typed.
      if (startMutation.isPending || launchForm.state.isSubmitting) return;
      const previous = launchForm.state.values;
      // `pagesTotal` is the reservation the audit was started with, which is
      // the setting being repeated. It is 0 on rows old enough to predate
      // the column, and there the pages actually crawled is the better guess.
      const pages = audit.pagesTotal || audit.pagesCrawled || MIN_PAGES;
      launchForm.setFieldValue("url", audit.startUrl);
      launchForm.setFieldValue("maxPagesInput", String(pages));
      launchForm.setFieldValue("runLighthouse", audit.ranLighthouse);
      if (audit.externalChecks !== undefined)
        launchForm.setFieldValue("checkExternal", audit.externalChecks);
      startedRef.current = false;
      void launchForm.handleSubmit().then(() => {
        // The large-crawl confirmation was declined: nothing started and
        // nothing failed, so give the operator their own input back.
        if (startedRef.current) return;
        if (launchForm.state.errorMap.onSubmit) return;
        launchForm.setFieldValue("url", previous.url);
        launchForm.setFieldValue("maxPagesInput", previous.maxPagesInput);
        launchForm.setFieldValue("runLighthouse", previous.runLighthouse);
        launchForm.setFieldValue("checkExternal", previous.checkExternal);
      });
    },
  };
}

function useLaunchMutations({
  projectId,
  historyRefetch,
}: {
  projectId: string;
  historyRefetch: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const startMutation = useMutation({
    mutationFn: (data: {
      projectId: string;
      startUrl: string;
      maxPages: number;
      lighthouseStrategy: "auto" | "none";
      externalChecks: boolean;
    }) => startAudit({ data }),
    /*
     * Starting an audit invalidated nothing, so for the next five minutes
     * (the global staleTime) the history list, the dashboard card and the
     * freshness card all kept serving their pre-crawl answers -- including
     * the dashboard's "tarama sürüyor, sonuçlar bittiğinde görünecek",
     * which nothing was going to refetch.
     */
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["audit-history", projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dashboardOverview", projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["auditFreshness", projectId],
        }),
        // Lighthouse runs spend PageSpeed quota.
        queryClient.invalidateQueries({ queryKey: ["quotaStatus", projectId] }),
      ]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (auditId: string) =>
      deleteAudit({ data: { projectId, auditId } }),
    onSuccess: (_result, auditId) => {
      void historyRefetch();
      // The dashboard card and the freshness card read the latest audit, and
      // the deleted audit's own caches must not be served if its id is opened.
      void queryClient.invalidateQueries({
        queryKey: ["dashboardOverview", projectId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["auditFreshness", projectId],
      });
      for (const key of [
        "audit-status",
        "audit-results",
        "audit-crawl-progress",
        "indexCoverage",
        "audit-page-anchors",
        "audit-insights",
      ]) {
        queryClient.removeQueries({ queryKey: [key, projectId, auditId] });
      }
      toast.success(t("Denetim silindi"));
    },
    // The confirm modal has already closed; the row stays in the list, so the
    // toast is the only signal that the delete did not happen.
    onError: (error) =>
      toast.error(getStandardErrorMessage(error, t("Denetim silinemedi"))),
  });

  return { startMutation, deleteMutation };
}

function commitMaxPagesInput(
  launchForm: {
    state: { values: { maxPagesInput: string } };
    setFieldValue: (field: "maxPagesInput", value: string) => void;
  },
  maxPagesLimit: number,
) {
  const maxPagesInput = launchForm.state.values.maxPagesInput;
  const value = maxPagesInput ? Number.parseInt(maxPagesInput, 10) : MIN_PAGES;
  const safeValue = Number.isFinite(value)
    ? Math.max(MIN_PAGES, Math.min(maxPagesLimit, Math.round(value)))
    : MIN_PAGES;
  launchForm.setFieldValue("maxPagesInput", String(safeValue));
  return safeValue;
}
