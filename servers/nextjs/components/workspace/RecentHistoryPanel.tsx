"use client";

import React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Clock3,
  FileText,
  History,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Table2,
  Wand2,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  formatHistoryDate,
  formatHistoryTime,
  historyPresentationType,
  historyTitle,
} from "./history-utils";
import { usePresentationHistory } from "./usePresentationHistory";
import { presentationEditorHref } from "./links";

const RECENT_LIMIT = 5;

/**
 * Right-rail companion for the create screen: the latest edited decks (so a
 * manager can jump straight back into work, ChatGPT-style) plus a short note
 * on what the generator can do with attachments.
 */
export default function RecentHistoryPanel({
  className,
}: {
  className?: string;
}) {
  const t = useTranslations("workspace");
  const locale = useLocale();
  const { items, isLoading, error, reload } = usePresentationHistory();
  const recent = items.slice(0, RECENT_LIMIT);

  const tips = [
    { Icon: Table2, title: t("tipRealTitle"), body: t("tipRealBody"), color: "[background-image:linear-gradient(135deg,#f97316,#e11d48)]" },
    { Icon: Wand2, title: t("tipImagesTitle"), body: t("tipImagesBody"), color: "[background-image:linear-gradient(135deg,#7c3aed,#4f46e5)]" },
    { Icon: ShieldCheck, title: t("tipExportTitle"), body: t("tipExportBody"), color: "[background-image:linear-gradient(135deg,#10b981,#0d9488)]" },
  ];

  return (
    <aside
      aria-label={t("recentTitle")}
      className={cn("sticky top-6 space-y-4", className)}
    >
      <section className="ws-card overflow-hidden p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="inline-flex items-center gap-2 text-[13px] font-bold text-[#0b1220]">
            <span className="grid h-8 w-8 place-items-center rounded-xl [background-image:linear-gradient(135deg,#fff1e7,#ffe4ec)] text-[#e11d48]">
              <Clock3 className="h-4 w-4" aria-hidden="true" />
            </span>
            {t("recentTitle")}
          </h2>
          {error && !isLoading ? (
            <button
              type="button"
              onClick={() => void reload()}
              className="grid h-7 w-7 place-items-center rounded-full text-[#8a94a6] transition hover:bg-[#fff1f2] hover:text-[#e11d48]"
              aria-label={t("recentRetry")}
              title={t("recentRetry")}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <p className="mt-1.5 text-[10.5px] leading-5 text-[#7b8698]">
          {t("recentSubtitle")}
        </p>

        <div className="mt-3 space-y-1">
          {isLoading ? (
            <ul className="space-y-2" aria-label={t("recentTitle")}>
              {[0, 1, 2, 3].map((index) => (
                <li
                  key={index}
                  className="flex animate-pulse items-center gap-2.5 rounded-2xl p-2"
                >
                  <span className="h-9 w-9 shrink-0 rounded-xl bg-[#0b1220]/[0.06]" />
                  <span className="flex-1 space-y-1.5">
                    <span className="block h-2.5 w-4/5 rounded-full bg-[#0b1220]/[0.07]" />
                    <span className="block h-2 w-1/2 rounded-full bg-[#0b1220]/[0.05]" />
                  </span>
                </li>
              ))}
            </ul>
          ) : error && items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[#0b1220]/10 bg-[#fbfaf7]/70 px-3 py-4 text-center text-[11px] leading-5 text-[#7b8698]">
              {t("recentError")}
            </p>
          ) : recent.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#0b1220]/10 bg-[#fbfaf7]/70 px-3 py-4 text-center">
              <p className="text-[12px] font-semibold text-[#263146]">
                {t("recentEmptyTitle")}
              </p>
              <p className="mt-1 text-[10.5px] leading-5 text-[#7b8698]">
                {t("recentEmptyBody")}
              </p>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {recent.map((item) => {
                const type = historyPresentationType(item);
                const stamp = item.updated_at || item.created_at;
                const title = historyTitle(item, t("history"));
                return (
                  <li key={item.id}>
                    <Link
                      href={presentationEditorHref(item)}
                      prefetch={false}
                      className="group flex items-center gap-2.5 rounded-2xl border border-transparent p-2 transition-all duration-300 hover:border-[#f97316]/25 hover:bg-white hover:shadow-[0_14px_28px_-22px_rgba(244,63,94,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50 focus-visible:ring-offset-2"
                    >
                      <span
                        className={cn(
                          "ws-icon-tile !h-9 !w-9 !rounded-xl",
                          type === "smart" &&
                            "[background-image:linear-gradient(135deg,#7c3aed,#4f46e5)] !shadow-[0_10px_20px_-12px_rgba(79,70,229,0.6)]",
                        )}
                        aria-hidden="true"
                      >
                        {type === "smart" ? (
                          <Sparkles className="h-4 w-4" />
                        ) : (
                          <Layers className="h-4 w-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-semibold text-[#0b1220]">
                          {title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[10px] text-[#7b8698]">
                          <span>{formatHistoryDate(stamp, locale)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatHistoryTime(stamp, locale)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{t("recentSlides", { count: item.n_slides ?? 0 })}</span>
                        </span>
                      </span>
                      <ArrowLeft
                        className="h-3.5 w-3.5 shrink-0 text-[#b3bccb] transition-all duration-300 group-hover:-translate-x-0.5 group-hover:text-[#e11d48] rtl:rotate-180 rtl:group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Link
          href="/history"
          prefetch={false}
          className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-[#0b1220]/[0.08] bg-white/70 text-[11.5px] font-semibold text-[#263146] transition hover:border-[#f97316]/30 hover:bg-white hover:text-[#0b1220] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50 focus-visible:ring-offset-2"
        >
          <History className="h-3.5 w-3.5 text-[#e11d48]" aria-hidden="true" />
          {t("recentViewAll")}
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
        </Link>
      </section>

      <section className="ws-glass-soft rounded-[24px] p-4">
        <h2 className="flex items-center gap-2 text-[12.5px] font-bold text-[#0b1220]">
          <span className="grid h-7 w-7 place-items-center rounded-lg [background-image:linear-gradient(135deg,#0f172a,#5146e5)] text-white">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          {t("tipsTitle")}
        </h2>
        <p className="mt-2 text-[10.5px] leading-5 text-[#5f6b7e]">
          {t("tipsBody")}
        </p>
        <ul className="mt-3 space-y-2.5">
          {tips.map((tip) => {
            const Icon = tip.Icon;
            return (
              <li key={tip.title} className="flex items-start gap-2.5">
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white shadow-[0_10px_18px_-12px_rgba(15,23,42,0.5)]",
                    tip.color,
                  )}
                  aria-hidden="true"
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-semibold text-[#0b1220]">
                    {tip.title}
                  </span>
                  <span className="block text-[10px] leading-5 text-[#7b8698]">
                    {tip.body}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </aside>
  );
}
