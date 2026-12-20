"use client";

import React from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  BarChart3,
  Check,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Handshake,
  ListChecks,
  Sparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { PROMPT_GUIDE_EVENT } from "./PromptWritingGuide";

type SuggestedPrompt = {
  category: string;
  title: string;
  prompt: string;
};

const PROMPT_TILES: Array<{
  Icon: typeof Sparkles;
  style: React.CSSProperties;
}> = [
  {
    Icon: FileText,
    style: {
      "--tile-a": "#f97316",
      "--tile-b": "#e11d48",
      "--tile-shadow": "rgba(225,29,72,0.5)",
    } as React.CSSProperties,
  },
  {
    Icon: FileSpreadsheet,
    style: {
      "--tile-a": "#10b981",
      "--tile-b": "#0d9488",
      "--tile-shadow": "rgba(13,148,136,0.5)",
    } as React.CSSProperties,
  },
  {
    Icon: BarChart3,
    style: {
      "--tile-a": "#7c3aed",
      "--tile-b": "#4f46e5",
      "--tile-shadow": "rgba(79,70,229,0.5)",
    } as React.CSSProperties,
  },
  {
    Icon: FileCode2,
    style: {
      "--tile-a": "#0ea5e9",
      "--tile-b": "#2563eb",
      "--tile-shadow": "rgba(37,99,235,0.5)",
    } as React.CSSProperties,
  },
  {
    Icon: ListChecks,
    style: {
      "--tile-a": "#f59e0b",
      "--tile-b": "#d97706",
      "--tile-shadow": "rgba(217,119,6,0.5)",
    } as React.CSSProperties,
  },
  {
    Icon: Handshake,
    style: {
      "--tile-a": "#ec4899",
      "--tile-b": "#be185d",
      "--tile-shadow": "rgba(190,24,93,0.5)",
    } as React.CSSProperties,
  },
];

function normalizePrompt(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export default function SuggestedPrompts({
  currentPrompt,
  onSelect,
}: {
  currentPrompt?: string;
  onSelect: (prompt: string) => void;
}) {
  const t = useTranslations("upload.suggestions");
  const locale = useLocale();
  const dir = locale === "fa" || locale === "ar" ? "rtl" : "ltr";
  const rawItems = t.raw("items");
  const items: SuggestedPrompt[] = Array.isArray(rawItems)
    ? rawItems.filter(
        (item): item is SuggestedPrompt =>
          !!item &&
          typeof item === "object" &&
          typeof (item as SuggestedPrompt).category === "string" &&
          typeof (item as SuggestedPrompt).title === "string" &&
          typeof (item as SuggestedPrompt).prompt === "string"
      )
    : [];

  if (items.length === 0) return null;

  const selectPrompt = (prompt: string) => {
    onSelect(prompt);
    window.requestAnimationFrame(() => {
      const input = document.getElementById("presentation-brief");
      if (input instanceof HTMLTextAreaElement) {
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
      }
    });
  };

  return (
    <section
      dir={dir}
      aria-labelledby="suggested-prompts-title"
      data-testid="suggested-prompts"
      className="ws-card mt-4 p-4 font-syne sm:p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl [background-image:linear-gradient(135deg,#7c3aed,#4f46e5,#0ea5e9)] text-white shadow-[0_14px_26px_-14px_rgba(79,70,229,0.65)]">
            <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2
              id="suggested-prompts-title"
              className="text-[14px] font-bold text-[#0b1220]"
            >
              {t("title")}
            </h2>
            <p className="mt-1 max-w-[560px] text-[11.5px] leading-6 text-[#5f6b7e]">
              {t("description")}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="ws-chip !h-7 hidden !border-[#7c3aed]/15 !bg-[#f5f3ff] !px-3 !text-[10.5px] !text-[#5b3df5] sm:inline-flex">
            {t("badge")}
          </span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent(PROMPT_GUIDE_EVENT))}
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[#7c3aed]/20 bg-white px-3 text-[10.5px] font-semibold text-[#5b3df5] transition-colors hover:border-[#7c3aed]/40 hover:bg-[#f5f3ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7c3aed]/50"
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {t("guideButton")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((item, index) => {
          const tile = PROMPT_TILES[index % PROMPT_TILES.length];
          const Icon = tile.Icon;
          const selected =
            !!currentPrompt &&
            normalizePrompt(currentPrompt) === normalizePrompt(item.prompt);

          return (
            <button
              key={`${item.title}-${index}`}
              type="button"
              onClick={() => selectPrompt(item.prompt)}
              aria-pressed={selected}
              className={cn(
                "ws-suggestion group text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50 focus-visible:ring-offset-2",
                selected && "ws-suggestion-selected",
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="ws-icon-tile !h-8 !w-8 !rounded-[10px]"
                    style={tile.style}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="truncate text-[10.5px] font-semibold tracking-wide text-[#7b8698]">
                    {item.category}
                  </span>
                </span>
                {selected ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full [background-image:linear-gradient(270deg,#f97316,#e11d48)] px-2 py-0.5 text-[9.5px] font-semibold text-white">
                    <Check className="h-2.5 w-2.5" aria-hidden="true" />
                    {t("selectedLabel")}
                  </span>
                ) : (
                  <span className="shrink-0 text-[10px] font-semibold text-[#e11d48] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                    {t("useLabel")}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[13px] font-bold leading-6 text-[#0b1220]">
                {item.title}
              </span>
              <span className="line-clamp-3 block text-[11px] leading-6 text-[#5f6b7e]">
                {item.prompt}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
