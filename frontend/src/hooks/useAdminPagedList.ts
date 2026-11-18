"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useCallback, useEffect, useRef, useState } from "react";

type PageState<T> = {
  key: string;
  records: T[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string;
  moreError: string;
};

function emptyPage<T>(key: string): PageState<T> {
  return {
    key, records: [], loading: true, loadingMore: false,
    hasMore: false, error: "", moreError: "",
  };
}

/**
 * The query identity determines which records may be displayed. An old
 * response never replaces the current search/filter result, even during
 * rapid navigation or a locale change.
 */
export function useAdminPagedList<T>(
  queryKey: string,
  fetchPage: (skip: number, limit: number) => Promise<T[]>,
  pageSize = 50,
) {
  const { locale, msg } = useLocale();
  const fetchRef = useRef(fetchPage);
  // Update after commit, not while rendering. Inline fetch functions are
  // common in callers, so depending on fetchPage would refetch every render.
  useEffect(() => { fetchRef.current = fetchPage; }, [fetchPage]);

  const generation = useRef(0);
  const [reloadKey, setReloadKey] = useState(0);
  const key = JSON.stringify([queryKey, pageSize, reloadKey, locale]);
  const [stored, setStored] = useState<PageState<T>>(() => emptyPage<T>(key));
  // A new query is immediately loading with no stale rows, without calling
  // setState synchronously from an effect.
  const state = stored.key === key ? stored : emptyPage<T>(key);
  const { records, loading, loadingMore, hasMore, error, moreError } = state;

  const reload = useCallback(() => setReloadKey(x => x + 1), []);

  useEffect(() => {
    const generationRef = generation;
    const request = ++generationRef.current;
    let active = true;
    void Promise.resolve()
      .then(() => fetchRef.current(0, pageSize))
      .then(page => {
        if (!active || request !== generationRef.current) return;
        if (!Array.isArray(page)) throw new Error(msg("Некорректный ответ сервера."));
        setStored({
          ...emptyPage<T>(key),
          records: page,
          hasMore: page.length === pageSize,
          loading: false,
        });
      })
      .catch(cause => {
        if (!active || request !== generationRef.current) return;
        setStored({
          ...emptyPage<T>(key),
          loading: false,
          error: cause instanceof Error ? cause.message : msg("Не удалось загрузить записи."),
        });
      });
    return () => { active = false; generationRef.current++; };
  }, [key, pageSize, msg]);

  const loadMore = async () => {
    if (loading || loadingMore || !hasMore || error) return;
    const request = generation.current;
    setStored(previous => previous.key === key
      ? { ...previous, loadingMore: true, moreError: "" }
      : previous);
    try {
      const page = await fetchRef.current(records.length, pageSize);
      if (request !== generation.current) return;
      if (!Array.isArray(page)) throw new Error(msg("Некорректный ответ сервера."));
      setStored(previous => previous.key === key
        ? {
          ...previous,
          records: [...previous.records, ...page],
          hasMore: page.length === pageSize,
        }
        : previous);
    } catch (cause) {
      if (request === generation.current) {
        setStored(previous => previous.key === key
          ? {
            ...previous,
            moreError: cause instanceof Error ? cause.message : msg("Не удалось загрузить следующую страницу."),
          }
          : previous);
      }
    } finally {
      if (request === generation.current) {
        setStored(previous => previous.key === key
          ? { ...previous, loadingMore: false }
          : previous);
      }
    }
  };

  return { records, loading, loadingMore, hasMore, error, moreError, reload, loadMore };
}
