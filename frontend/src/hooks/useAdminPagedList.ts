"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Admin list requests may race when filters change or records are deleted.
 * A generation ID makes stale responses unable to overwrite the current list.
 */
export function useAdminPagedList<T>(
  queryKey: string,
  fetchPage: (skip: number, limit: number) => Promise<T[]>,
  pageSize = 50,
) {
  const { msg } = useLocale();
  const fetchRef = useRef(fetchPage);
  fetchRef.current = fetchPage;
  const generation = useRef(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [records, setRecords] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [moreError, setMoreError] = useState("");

  const reload = useCallback(() => setReloadKey(x => x + 1), []);

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setLoadingMore(false);
    setRecords([]);
    setHasMore(false);
    setError("");
    setMoreError("");
    fetchRef.current(0, pageSize)
      .then(page => {
        if (current !== generation.current) return;
        if (!Array.isArray(page)) throw new Error(msg("Некорректный ответ сервера."));
        setRecords(page);
        setHasMore(page.length === pageSize);
      })
      .catch(cause => {
        if (current !== generation.current) return;
        setError(cause instanceof Error ? cause.message : msg("Не удалось загрузить записи."));
      })
      .finally(() => {
        if (current === generation.current) setLoading(false);
      });
    return () => { generation.current++; };
  }, [queryKey, pageSize, reloadKey]);

  const loadMore = async () => {
    if (loading || loadingMore || !hasMore || error) return;
    const current = generation.current;
    setLoadingMore(true);
    setMoreError("");
    try {
      const page = await fetchRef.current(records.length, pageSize);
      if (current !== generation.current) return;
      if (!Array.isArray(page)) throw new Error(msg("Некорректный ответ сервера."));
      setRecords(previous => [...previous, ...page]);
      setHasMore(page.length === pageSize);
    } catch (cause) {
      if (current === generation.current) {
        setMoreError(cause instanceof Error ? cause.message : msg("Не удалось загрузить следующую страницу."));
      }
    } finally {
      if (current === generation.current) setLoadingMore(false);
    }
  };

  return { records, loading, loadingMore, hasMore, error, moreError, reload, loadMore };
}
