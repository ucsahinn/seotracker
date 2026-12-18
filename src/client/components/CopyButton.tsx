import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { t } from "@/shared/i18n";

export function CopyButton({
  value,
  successMessage,
  label = t("Kopyala"),
  iconOnly = false,
  primary = false,
  secondary = false,
  small = false,
  disabled = false,
  onCopy,
}: {
  value: string;
  successMessage: string;
  label?: string;
  iconOnly?: boolean;
  primary?: boolean;
  /** A full-size neutral button, for the second card when another leads. */
  secondary?: boolean;
  /** `btn-sm`, for a page header where it sits beside other small actions. */
  small?: boolean;
  /** For a value that is not settled yet -- copying it early would copy the wrong thing. */
  disabled?: boolean;
  onCopy?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      toast.error(t("Pano kullanılamıyor"));
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success(successMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      onCopy?.();
    } catch {
      toast.error(t("Panoya kopyalanamadı"));
    }
  };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        disabled={disabled}
        aria-label={label}
        className="flex size-7 items-center justify-center rounded-field text-muted transition-colors hover:bg-base-200 hover:text-base-content"
      >
        {copied ? (
          <Check className="size-3.5 text-[var(--ink-success)]" />
        ) : (
          <Copy className="size-3.5" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      className={
        primary
          ? `btn btn-primary ${small ? "btn-sm" : ""}`
          : secondary
            ? `btn ${small ? "btn-sm" : ""}`
            : // `--control-border`, not the panel hairline: this is a control on
              // base-100, so the border is the only thing saying so.
              "inline-flex items-center gap-1.5 rounded-field border border-[var(--control-border)] bg-base-100 px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-base-300/50 hover:text-base-content disabled:opacity-50"
      }
    >
      {copied ? (
        <Check className="size-3 text-[var(--ink-success)]" />
      ) : (
        <Copy className="size-3" />
      )}
      {copied ? t("Kopyalandı") : label}
    </button>
  );
}
