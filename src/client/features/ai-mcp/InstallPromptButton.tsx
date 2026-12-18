import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { CopyButton } from "@/client/components/CopyButton";
import { captureClientEvent } from "@/client/lib/observability";
import { getAgentConnection } from "@/serverFunctions/agentConnection";
import { t } from "@/shared/i18n";
import { getInstallPrompt } from "./agentSetupPrompt";

/**
 * Copies the from-scratch install prompt.
 *
 * Disabled until the connection query answers: the prompt's token wording is
 * chosen from it, and `undefined` reads as "no token", so an early click --
 * or one after a failed read -- would copy the wrong variant onto a
 * protected install. The query key is the
 * Ajan kurulumu page's, so both screens share one request.
 */
export function InstallPromptButton({
  label,
  primary = false,
}: {
  label: string;
  /** The page's lead action when no agent has connected yet. */
  primary?: boolean;
}) {
  const connection = useQuery({
    queryKey: ["agentConnection"],
    queryFn: () => getAgentConnection(),
  });
  const origin =
    typeof window === "undefined"
      ? "http://localhost:3001"
      : window.location.origin;

  if (connection.isError && connection.data === undefined) {
    return (
      <button
        type="button"
        className={primary ? "btn btn-primary btn-sm" : "btn btn-sm"}
        onClick={() => void connection.refetch()}
        disabled={connection.isFetching}
        title={t("Bağlantı bilgisi okunamadı")}
      >
        <RefreshCw className="size-4" aria-hidden />
        {t("Bağlantı bilgisi okunamadı, yeniden dene")}
      </button>
    );
  }

  return (
    <CopyButton
      primary={primary}
      disabled={connection.data === undefined}
      value={getInstallPrompt(origin, {
        tokenConfigured: connection.data?.tokenConfigured,
        installKind: connection.data?.installKind,
        storeDataDir: connection.data?.storeDataDir,
      })}
      label={label}
      successMessage={t("Kurulum komutu kopyalandı")}
      onCopy={() => captureClientEvent("mcp:install_prompt_copy")}
    />
  );
}
