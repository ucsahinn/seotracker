import * as React from "react";
import { useBlocker } from "@tanstack/react-router";
import { Modal } from "@/client/components/Modal";
import { t } from "@/shared/i18n";

const DraftContext = React.createContext<(id: string, dirty: boolean) => void>(
  () => {},
);

/** One navigation warning across prose and all inline editors. */
export function DraftGuard({ children }: { children: React.ReactNode }) {
  const [dirtyForms, setDirtyForms] = React.useState<Set<string>>(
    () => new Set(),
  );
  const register = React.useCallback((id: string, dirty: boolean) => {
    setDirtyForms((current) => {
      if (current.has(id) === dirty) return current;
      const next = new Set(current);
      if (dirty) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);
  const dirty = dirtyForms.size > 0;
  const blocker = useBlocker({
    disabled: !dirty,
    enableBeforeUnload: dirty,
    shouldBlockFn: () => dirty,
    withResolver: true,
  });
  return (
    <DraftContext.Provider value={register}>
      {children}
      {blocker.status === "blocked" ? (
        <Modal onClose={blocker.reset} labelledBy="draft-guard-title">
          <h2 id="draft-guard-title" className="text-base font-semibold">
            {t("Kaydedilmemiş değişiklikler")}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t(
              "Kaydedilmemiş değişiklikleriniz var. Bu sayfadan ayrılmak istiyor musunuz?",
            )}
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              className="btn btn-ghost btn-sm h-auto min-h-11 whitespace-normal"
              onClick={blocker.reset}
            >
              {t("Sayfada kal")}
            </button>
            <button
              type="button"
              className="btn btn-error btn-sm h-auto min-h-11 whitespace-normal"
              onClick={blocker.proceed}
            >
              {t("Değişiklikleri at ve ayrıl")}
            </button>
          </div>
        </Modal>
      ) : null}
    </DraftContext.Provider>
  );
}

export function useDirtyDraft(dirty: boolean) {
  const register = React.useContext(DraftContext);
  const id = React.useId();
  React.useEffect(() => {
    register(id, dirty);
    return () => register(id, false);
  }, [register, id, dirty]);
}
