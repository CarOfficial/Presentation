"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  DashboardApi,
  type PresentationResponse,
} from "@/app/(presentation-generator)/services/api/dashboard";
import { sortHistoryNewestFirst } from "./history-utils";

/**
 * Loads the signed-in user's presentations (newest edit first) from the same
 * endpoint the dashboard uses. Shared by the history page, the editor quick
 * switcher and the "recent work" strip on the create screen.
 */
export function usePresentationHistory() {
  const [items, setItems] = useState<PresentationResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [supported, legacy] = await Promise.all([
        DashboardApi.getPresentations("v2-standard"),
        DashboardApi.getPresentations("v1-standard", { includeSlides: false }),
      ]);
      setItems(sortHistoryNewestFirst([...(supported || []), ...(legacy || [])]));
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "Failed to load history",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const removeLocal = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const addLocal = useCallback((item: PresentationResponse) => {
    setItems((current) => sortHistoryNewestFirst([item, ...current]));
  }, []);

  return useMemo(
    () => ({ items, isLoading, error, reload, removeLocal, addLocal, setItems }),
    [items, isLoading, error, reload, removeLocal, addLocal],
  );
}

export type { PresentationResponse };
