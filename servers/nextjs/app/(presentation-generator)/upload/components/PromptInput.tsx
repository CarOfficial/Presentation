import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KeyboardEvent, ReactNode } from "react";

interface PromptReference {
  id: string;
  label: string;
}

interface PromptInputProps {
  value: string;
  onChange: (value: string) => void;
  references?: PromptReference[];
  onRemoveReference?: (id: string) => void;
  variant?: "smart" | "standard";
  footer?: ReactNode;
  onSubmit?: () => void;
  hasAttachments?: boolean;
}

export function PromptInput({
  value,
  onChange,
  references = [],
  onRemoveReference,
  footer,
  onSubmit,
  hasAttachments = false,
}: PromptInputProps) {
  const t = useTranslations("upload.prompt");
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      onSubmit?.();
    }
  };

  return (
    <div className="ws-composer font-syne" data-testid="prompt-composer">
      <div className="ws-composer-inner flex flex-col gap-2.5 px-3.5 pb-3.5 pt-3.5 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="presentation-brief"
            className="inline-flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-[#263146]"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg [background-image:linear-gradient(135deg,#fff1e7,#ffe4ec)] text-[#e11d48]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="truncate">{t("label")}</span>
          </label>
          <span className="ws-kbd hidden shrink-0 sm:inline-flex">{t("hint")}</span>
        </div>

        {references.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {references.map((reference) => (
              <span
                key={reference.id}
                className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-[#7c3aed]/20 bg-[#f4f1ff] ps-2.5 pe-1 font-manrope text-[11px] font-medium text-[#4c3fd6]"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7c3aed]" />
                <span className="max-w-[220px] truncate">{reference.label}</span>
                {onRemoveReference && (
                  <button
                    type="button"
                    onClick={() => onRemoveReference(reference.id)}
                    className="flex h-5 w-5 items-center justify-center rounded-full text-[#6d5efc] transition hover:bg-[#e6e0ff] hover:text-[#312e81]"
                    aria-label={t("removeReferenceAria", { label: reference.label })}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}

        <Textarea
          value={value}
          id="presentation-brief"
          rows={3}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t("placeholder")}
          data-testid="prompt-input"
          className={cn(
            "custom_scrollbar min-h-[96px] max-h-[360px] resize-none overflow-y-auto rounded-none border-none bg-transparent p-0 text-[15px] font-normal leading-8 text-[#0b1220] shadow-none placeholder:text-[#8a94a6] focus-visible:ring-0 focus-visible:ring-offset-0",
            hasAttachments && "min-h-[76px]",
          )}
        />

        <div className="ws-divider" aria-hidden="true" />

        {footer}
      </div>
    </div>
  );
}
