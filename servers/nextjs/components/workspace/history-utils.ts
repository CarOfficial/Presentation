import type { PresentationResponse } from "@/app/(presentation-generator)/services/api/dashboard";

export type HistoryGroupKey = "today" | "yesterday" | "week" | "month" | "older";

export type HistoryGroup = {
  key: HistoryGroupKey;
  items: PresentationResponse[];
};

export function historyTimestamp(item: PresentationResponse): number {
  const updated = Date.parse(item.updated_at || "");
  if (!Number.isNaN(updated)) return updated;
  const created = Date.parse(item.created_at || "");
  return Number.isNaN(created) ? 0 : created;
}

export function sortHistoryNewestFirst(
  items: PresentationResponse[],
): PresentationResponse[] {
  return [...items].sort(
    (left, right) => historyTimestamp(right) - historyTimestamp(left),
  );
}

export function isSupportedPresentation(item: PresentationResponse): boolean {
  return item.version !== "v1-standard";
}

export function historyTitle(
  item: Pick<PresentationResponse, "title">,
  fallback: string,
): string {
  const cleaned = (item.title || "")
    .replace(/[#*_`>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 76) return cleaned;
  const cut = cleaned.slice(0, 76);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function historyPresentationType(
  item: PresentationResponse,
): "smart" | "standard" {
  return item.type === "smart" || item.generation_mode === "smart"
    ? "smart"
    : "standard";
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function groupHistoryByDay(
  items: PresentationResponse[],
  now: Date = new Date(),
): HistoryGroup[] {
  const todayStart = startOfDay(now);
  const day = 24 * 60 * 60 * 1000;
  const buckets: Record<HistoryGroupKey, PresentationResponse[]> = {
    today: [],
    yesterday: [],
    week: [],
    month: [],
    older: [],
  };

  for (const item of sortHistoryNewestFirst(items)) {
    const stamp = historyTimestamp(item);
    const diffDays = Math.floor((todayStart - startOfDay(new Date(stamp))) / day);
    if (diffDays <= 0) buckets.today.push(item);
    else if (diffDays === 1) buckets.yesterday.push(item);
    else if (diffDays < 7) buckets.week.push(item);
    else if (diffDays < 30) buckets.month.push(item);
    else buckets.older.push(item);
  }

  return (Object.keys(buckets) as HistoryGroupKey[])
    .filter((key) => buckets[key].length > 0)
    .map((key) => ({ key, items: buckets[key] }));
}

export function filterHistory(
  items: PresentationResponse[],
  query: string,
): PresentationResponse[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) => {
    const haystack = `${item.title || ""} ${item.content || ""}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function formatHistoryTime(
  iso: string | null | undefined,
  locale: string,
): string {
  const parsed = Date.parse(iso || "");
  if (Number.isNaN(parsed)) return "";
  const tag = locale === "fa" ? "fa-IR" : locale === "ar" ? "ar" : locale;
  try {
    return new Intl.DateTimeFormat(tag, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(parsed));
  } catch {
    return new Date(parsed).toLocaleTimeString();
  }
}

export function formatHistoryDate(
  iso: string | null | undefined,
  locale: string,
): string {
  const parsed = Date.parse(iso || "");
  if (Number.isNaN(parsed)) return "";
  const tag = locale === "fa" ? "fa-IR" : locale === "ar" ? "ar" : locale;
  try {
    return new Intl.DateTimeFormat(tag, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(parsed));
  } catch {
    return new Date(parsed).toLocaleDateString();
  }
}
