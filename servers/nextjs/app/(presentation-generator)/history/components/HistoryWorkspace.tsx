"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  BookOpenText,
  Clock3,
  Copy,
  History,
  Layers,
  Loader2,
  PencilLine,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { notify } from "@/components/ui/sonner";
import { DashboardApi, type PresentationResponse } from "@/app/(presentation-generator)/services/api/dashboard";
import { shouldRenderTemplateV2HtmlPreview, TemplateV2HtmlSlidePreview } from "@/app/(presentation-generator)/components/TemplateV2HtmlSlidePreview";
import { presentationEditorHref } from "@/components/workspace/links";
import {
  filterHistory,
  formatHistoryDate,
  formatHistoryTime,
  groupHistoryByDay,
  historyPresentationType,
  historyTitle,
  isSupportedPresentation,
  type HistoryGroupKey,
} from "@/components/workspace/history-utils";
import { usePresentationHistory } from "@/components/workspace/usePresentationHistory";
import { cn } from "@/lib/utils";

const GROUP_ORDER: HistoryGroupKey[] = ["today", "yesterday", "week", "month", "older"];

function ModeBadge({ type }: { type: "smart" | "standard" }) {
  const t = useTranslations("history");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium",
        type === "smart"
          ? "bg-[#F1EDFF] text-[#5b3df5]"
          : "bg-[#FFF1E7] text-[#c2410c]",
      )}
    >
      {type === "smart" ? (
        <Sparkles className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Layers className="h-3 w-3" aria-hidden="true" />
      )}
      {type === "smart" ? t("modeSmart") : t("modeStandard")}
    </span>
  );
}

function ItemTile({ type, size = "md" }: { type: "smart" | "standard"; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={cn("ws-icon-tile", size === "sm" && "!h-9 !w-9 !rounded-[11px]")}
      style={
        type === "smart"
          ? ({ "--tile-a": "#7c3aed", "--tile-b": "#4f46e5", "--tile-shadow": "rgba(79,70,229,0.55)" } as React.CSSProperties)
          : ({ "--tile-a": "#f97316", "--tile-b": "#e11d48", "--tile-shadow": "rgba(225,29,72,0.55)" } as React.CSSProperties)
      }
    >
      {type === "smart" ? (
        <Sparkles className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} />
      ) : (
        <Layers className={size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]"} />
      )}
    </span>
  );
}

export default function HistoryWorkspace() {
  const t = useTranslations("history");
  const locale = useLocale();
  const { items, isLoading, error, reload, removeLocal, addLocal } = usePresentationHistory();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PresentationResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const didAutoSelect = useRef(false);

  const filtered = useMemo(() => filterHistory(items, query), [items, query]);
  const groups = useMemo(() => groupHistoryByDay(filtered), [filtered]);
  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  // On wide screens open the newest deck right away so the detail pane is never empty.
  useEffect(() => {
    if (didAutoSelect.current || isLoading || items.length === 0) return;
    didAutoSelect.current = true;
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches) {
      setSelectedId(items[0].id);
    }
  }, [isLoading, items]);

  const handleDelete = useCallback(async () => {
    if (!pendingDelete || isDeleting) return;
    setIsDeleting(true);
    const target = pendingDelete;
    const response = await DashboardApi.deletePresentation(target.id);
    if (response?.success) {
      removeLocal(target.id);
      notify.success(t("deletedTitle"), t("deletedBody"));
      setPendingDelete(null);
      setSelectedId((current) => {
        if (current !== target.id) return current;
        const next = items.find((item) => item.id !== target.id);
        return next?.id ?? null;
      });
    } else {
      notify.error(t("deleteErrorTitle"), response?.message || t("deleteErrorBody"));
    }
    setIsDeleting(false);
  }, [pendingDelete, isDeleting, removeLocal, items, t]);

  const handleDuplicate = useCallback(
    async (item: PresentationResponse) => {
      if (duplicatingId) return;
      setDuplicatingId(item.id);
      try {
        const duplicated = (await DashboardApi.duplicatePresentation(item.id)) as PresentationResponse;
        if (duplicated?.id) addLocal(duplicated);
        notify.success(t("duplicatedTitle"), t("duplicatedBody"));
      } catch (duplicateError) {
        notify.error(
          t("duplicateErrorTitle"),
          duplicateError instanceof Error ? duplicateError.message : t("duplicateErrorBody"),
        );
      } finally {
        setDuplicatingId(null);
      }
    },
    [addLocal, duplicatingId, t],
  );

  const totalCount = items.length;

  return (
    <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 pb-16 pt-8 sm:px-6">
      <div className="ws-rise flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <span className="ws-eyebrow">
            <Clock3 className="h-3.5 w-3.5 text-[#6d5efc]" aria-hidden="true" />
            {t("eyebrow")}
          </span>
          <h1 className="mt-4 text-[30px] font-bold leading-[1.45] text-[#0b1220] sm:text-[38px]">
            <span className="ws-gradient-text">{t("titleHighlight")}</span>{" "}
            {t("titleRest")}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-7 text-[#5f6b7e]">{t("subtitle")}</p>
        </div>
        <Link href="/upload" prefetch={false} className="ws-btn-primary ws-focus shrink-0 self-start sm:self-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("newPresentation")}
        </Link>
      </div>

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
        {/* ---------------- List pane ---------------- */}
        <section
          aria-label={t("listAria")}
          className={cn(
            "ws-card ws-rise ws-rise-1 overflow-hidden p-4 sm:p-5",
            selected ? "hidden lg:block" : "block",
          )}
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a94a6]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchAria")}
              className="h-11 w-full rounded-2xl border border-[#0b1220]/10 bg-white/80 pe-10 ps-10 text-sm text-[#0b1220] outline-none transition placeholder:text-[#98a2b3] focus:border-[#f97316]/50 focus:bg-white focus:ring-4 focus:ring-[#f97316]/10"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clearSearch")}
                className="absolute end-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-[#8a94a6] transition hover:bg-[#0b1220]/5 hover:text-[#0b1220]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <div className="mt-3 flex items-center justify-between px-1 text-[11.5px] text-[#7b8698]">
            <span>{t("count", { count: totalCount })}</span>
            {query ? <span>{t("resultsCount", { count: filtered.length })}</span> : null}
          </div>

          <div className="ws-scroll mt-2 max-h-[calc(100vh-320px)] min-h-[220px] overflow-y-auto pe-1">
            {isLoading ? (
              <ul className="space-y-2.5" aria-label={t("loading")}>
                {[0, 1, 2, 3, 4].map((index) => (
                  <li key={index} className="flex animate-pulse items-center gap-3 rounded-2xl border border-[#0b1220]/5 bg-white/60 p-3">
                    <span className="h-10 w-10 shrink-0 rounded-xl bg-[#0b1220]/[0.06]" />
                    <span className="flex-1 space-y-2">
                      <span className="block h-3 w-3/4 rounded-full bg-[#0b1220]/[0.07]" />
                      <span className="block h-2.5 w-1/2 rounded-full bg-[#0b1220]/[0.05]" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : error && items.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#e11d48]/25 bg-[#fff6f7] px-5 py-8 text-center">
                <p className="text-sm font-semibold text-[#9f1239]">{t("loadErrorTitle")}</p>
                <p className="text-xs leading-6 text-[#7b5560]">{t("loadErrorBody")}</p>
                <button type="button" onClick={() => void reload()} className="ws-btn-soft ws-focus !h-9">
                  {t("retry")}
                </button>
              </div>
            ) : totalCount === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#0b1220]/12 bg-white/50 px-5 py-10 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f1edff] text-[#5b3df5]">
                  <BookOpenText className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold text-[#0b1220]">{t("emptyTitle")}</p>
                <p className="text-xs leading-6 text-[#5f6b7e]">{t("emptyBody")}</p>
                <Link href="/upload" prefetch={false} className="ws-btn-primary ws-focus !h-10 !px-5 !text-[12.5px]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("emptyCta")}
                </Link>
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#0b1220]/12 bg-white/50 px-5 py-10 text-center">
                <p className="text-sm font-semibold text-[#0b1220]">{t("noResultsTitle")}</p>
                <p className="text-xs leading-6 text-[#5f6b7e]">{t("noResultsBody")}</p>
              </div>
            ) : (
              GROUP_ORDER.map((groupKey) => {
                const group = groups.find((entry) => entry.key === groupKey);
                if (!group) return null;
                return (
                  <div key={groupKey} className="mb-4 last:mb-0">
                    <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-wide text-[#8a94a6]">
                      {t(`groups.${groupKey}`)}
                    </h2>
                    <ul className="space-y-1.5">
                      {group.items.map((item) => {
                        const type = historyPresentationType(item);
                        const active = item.id === selectedId;
                        const title = historyTitle(item, t("untitled"));
                        const stamp = item.updated_at || item.created_at;
                        return (
                          <li key={item.id}>
                            <div
                              className={cn(
                                "group relative flex items-center gap-3 rounded-2xl border p-2.5 transition-all",
                                active
                                  ? "border-[#f97316]/45 [background-image:linear-gradient(270deg,#fff7f1,#ffffff)] shadow-[0_16px_34px_-24px_rgba(225,29,72,0.5)]"
                                  : "border-transparent bg-white/45 hover:border-[#0b1220]/8 hover:bg-white/90",
                              )}
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedId(item.id)}
                                aria-current={active ? "true" : undefined}
                                aria-label={t("openAria", { title })}
                                className="flex min-w-0 flex-1 items-center gap-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50 focus-visible:ring-offset-2 rounded-xl"
                              >
                                <ItemTile type={type} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[13px] font-semibold text-[#0b1220]">
                                    {title}
                                  </span>
                                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#7b8698]">
                                    <span>{formatHistoryDate(stamp, locale)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{formatHistoryTime(stamp, locale)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{t("slidesCount", { count: item.n_slides ?? 0 })}</span>
                                    <span
                                      className={cn(
                                        "rounded-full px-1.5 py-px text-[10px] font-medium",
                                        type === "smart"
                                          ? "bg-[#f1edff] text-[#5b3df5]"
                                          : "bg-[#fff1e7] text-[#c2410c]",
                                      )}
                                    >
                                      {type === "smart" ? t("modeSmart") : t("modeStandard")}
                                    </span>
                                  </span>
                                </span>
                              </button>
                              <span className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100">
                                <Link
                                  href={presentationEditorHref(item)}
                                  prefetch={false}
                                  title={t("continueEditing")}
                                  aria-label={t("continueEditing")}
                                  className="grid h-8 w-8 place-items-center rounded-full text-[#5f6b7e] transition hover:bg-[#f1edff] hover:text-[#5b3df5]"
                                >
                                  <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                                </Link>
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* ---------------- Detail pane ---------------- */}
        <section
          aria-label={t("detailAria")}
          aria-live="polite"
          className={cn(
            "ws-card ws-rise ws-rise-2 overflow-hidden",
            selected ? "block" : "hidden lg:block",
          )}
        >
          {selected ? (
            <SelectedDetail
              key={selected.id}
              item={selected}
              onBack={() => setSelectedId(null)}
              onDuplicate={() => void handleDuplicate(selected)}
              onDelete={() => setPendingDelete(selected)}
              isDuplicating={duplicatingId === selected.id}
            />
          ) : (
            <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 px-8 py-14 text-center">
              <span className="relative grid h-16 w-16 place-items-center rounded-[22px] [background-image:linear-gradient(135deg,#fff1e7,#ffe4ec)] text-[#e11d48]">
                <History className="h-7 w-7" aria-hidden="true" />
                <span className="absolute -end-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-white text-[#f97316] shadow-[0_8px_18px_-8px_rgba(249,115,22,0.7)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </span>
              <div className="max-w-sm space-y-1.5">
                <h2 className="text-base font-bold text-[#0b1220]">{t("selectHintTitle")}</h2>
                <p className="text-[13px] leading-7 text-[#5f6b7e]">{t("selectHintBody")}</p>
              </div>
            </div>
          )}
        </section>
      </div>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && !isDeleting && setPendingDelete(null)}>
        <DialogContent className="w-[92vw] max-w-[400px] rounded-[24px] border border-[#0b1220]/8 bg-white p-6 shadow-2xl">
          <DialogHeader className="items-center text-center">
            <div className="mb-2 grid h-12 w-12 place-items-center rounded-2xl bg-[#fff1f2] text-[#e11d48]">
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <DialogTitle className="text-base font-bold text-[#0b1220]">{t("deleteTitle")}</DialogTitle>
            <DialogDescription className="text-[13px] leading-6 text-[#5f6b7e]">
              {t("deleteBody", {
                title: pendingDelete
                  ? historyTitle(pendingDelete, t("untitled"))
                  : t("untitled"),
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-5 flex-row justify-center gap-2">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              disabled={isDeleting}
              className="ws-btn-soft ws-focus"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={isDeleting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full [background-image:linear-gradient(270deg,#e11d48,#be123c)] px-5 text-[12.5px] font-semibold text-white shadow-[0_14px_26px_-14px_rgba(225,29,72,0.7)] transition hover:brightness-105 disabled:opacity-60"
            >
              {isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {isDeleting ? t("deleting") : t("delete")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SelectedDetail({
  item,
  onBack,
  onDuplicate,
  onDelete,
  isDuplicating,
}: {
  item: PresentationResponse;
  onBack: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  isDuplicating: boolean;
}) {
  const t = useTranslations("history");
  const locale = useLocale();
  const type = historyPresentationType(item);
  const supported = isSupportedPresentation(item);
  const title = historyTitle(item, t("untitled"));
  const firstSlide = item.slides?.[0];
  const useHtmlPreview = supported && shouldRenderTemplateV2HtmlPreview(firstSlide, item.version);
  const stamp = item.updated_at || item.created_at;
  const brief = (item.content || "").replace(/\s+/g, " ").trim();

  return (
    <div>
      <div className="relative border-b border-[#0b1220]/6 [background-image:linear-gradient(180deg,#fffaf6,#ffffff)] p-4 sm:p-5">
        <button
          type="button"
          onClick={onBack}
          className="ws-btn-soft ws-focus mb-3 !h-8 !px-3 !text-[11.5px] lg:hidden"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          {t("backToList")}
        </button>
        <div className="relative aspect-video w-full overflow-hidden rounded-[18px] border border-[#0b1220]/8 bg-white shadow-[0_22px_44px_-28px_rgba(15,23,42,0.45)]">
          {useHtmlPreview ? (
            <TemplateV2HtmlSlidePreview slide={firstSlide} fonts={item.fonts} />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[radial-gradient(120%_120%_at_20%_0%,#fff3e8_0%,#ffffff_55%,#eef1ff_100%)] text-center">
              <ItemTile type={type} />
              <p className="max-w-xs px-4 text-xs leading-6 text-[#5f6b7e]">
                {supported ? t("previewUnavailable") : t("unsupportedPreview")}
              </p>
            </div>
          )}
          <span
            className="absolute end-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/85 px-2.5 py-1 text-[10.5px] font-semibold text-[#0b1220] shadow-sm backdrop-blur-md"
            dir="auto"
          >
            <Wand2 className="h-3 w-3 text-[#e11d48]" aria-hidden="true" />
            {type === "smart" ? t("modeSmart") : t("modeStandard")}
          </span>
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ModeBadge type={type} />
            <span className="ws-chip">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {t("slidesCount", { count: item.n_slides ?? 0 })}
            </span>
            {item.language ? <span className="ws-chip">{item.language}</span> : null}
          </div>
          <h2 className="mt-3 text-lg font-bold leading-8 text-[#0b1220]" dir="auto">
            {title}
          </h2>
          <p className="mt-1.5 text-xs text-[#7b8698]">
            {t("editedAt", { time: `${formatHistoryDate(stamp, locale)} · ${formatHistoryTime(stamp, locale)}` })}
          </p>
        </div>

        <div className="rounded-2xl border border-[#0b1220]/6 bg-[#fbfaf7] p-4">
          <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-[#8a94a6]">{t("briefLabel")}</p>
          <p className="line-clamp-4 text-[13px] leading-7 text-[#3b4658]" dir="auto">
            {brief || t("noBrief")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {supported ? (
            <Link
              href={presentationEditorHref(item)}
              prefetch={false}
              className="ws-btn-primary ws-focus"
            >
              <PencilLine className="h-4 w-4" aria-hidden="true" />
              {t("continueEditing")}
            </Link>
          ) : null}
          <button type="button" onClick={onDuplicate} disabled={isDuplicating} className="ws-btn-soft ws-focus">
            {isDuplicating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isDuplicating ? t("duplicating") : t("duplicate")}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="ws-btn-soft ws-focus !text-[#b91c1c] hover:!border-[#e11d48]/30 hover:!bg-[#fff5f6]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t("delete")}
          </button>
        </div>
      </div>
    </div>
  );
}
