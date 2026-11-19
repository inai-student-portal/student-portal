'use client';

import type { AdminPage } from "@/lib/admin-records";

import { RecordSort } from "@/components/admin/RecordSort";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { TextInput, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconEdit, IconTrash, IconFilter, IconEye
} from '@tabler/icons-react';
import Link from 'next/link';
import { pagesAPI } from '@/lib/api';
import { useAdminPagedList } from '@/hooks/useAdminPagedList';

export default function PagesListPage() {
  const { msg } = useLocale();
  const [actionError, setActionError] = useState("");
  const [publication, setPublication] = useState("all");
  const [archive, setArchive] = useState(false);
  const [sort, setSort] = useState<AdminSort>("default");
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  const {
    records: pages, loading, loadingMore, hasMore, error, moreError, reload, loadMore,
  } = useAdminPagedList<AdminPage>(JSON.stringify([debouncedSearch, sort, archive, publication]), (skip, limit) =>
    pagesAPI.getAll({ sort, archived_items: archive, is_published: archive || publication === "all" ? undefined : publication === "published", skip, limit, search: debouncedSearch || undefined }));

  async function handleDelete(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg(archive ? "Восстановить как черновик?" : "Переместить запись в архив?"))) return;
    setDeleting(id);
    try {
      if (archive) await pagesAPI.restore(id);
      else await pagesAPI.delete(id);
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Ошибка при удалении страницы"));
    } finally {
      setDeleting(null);
    }
  }

  const filteredPages = pages;

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      {actionError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(actionError)}</p>}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Страницы")}</h1>
          <p className="text-xs text-gray-400">{msg("Управление статическими страницами сайта")}</p>
        </div>

        <Link
          href="/admin/pages/create"
          className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
        >
          <IconPlus size={16} />
          {msg("Добавить страницу")}
        </Link>
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">
        <button type="button" aria-pressed={archive} className="mb-2 rounded border px-3 py-1 text-sm"
          onClick={() => setArchive(value => !value)}>{msg(archive ? "Показать рабочие записи" : "Архив удалённых записей")}</button>
        {!archive && <label className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          {msg("Статус")}
          <select value={publication} onChange={event => setPublication(event.currentTarget.value)} className="rounded border px-2 py-1">
            <option value="all">{msg("Все")}</option><option value="draft">{msg("Черновики")}</option>
            <option value="published">{msg("Опубликовано")}</option>
          </select>
        </label>}
        <RecordSort value={sort} onChange={setSort} />
        <TextInput
          aria-label={msg("Поиск")}
          placeholder={msg("Поиск по названию страницы...")}
          leftSection={<IconSearch size={16} className="text-gray-400" />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          maxLength={120}
          radius="md"
          size="sm"
        />
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Название")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Slug</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Статус")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">{msg("Действия")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e8f0]/60">
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {msg("Загрузка...")}
                  </td>
                </tr>
              ) : error ? (
                <tr><td colSpan={4} role="alert" className="p-8 text-center text-red-700">{msg("Ошибка загрузки:") + " "}{msg(error)} <button type="button" className="underline" onClick={reload}>{msg("Повторить")}</button></td></tr>
              ) : filteredPages.length > 0 ? (
                filteredPages.map((page) => (
                  <tr key={page.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="p-4">
                      <div className="font-semibold text-sm text-[#1a2744]">
                        {page.title}
                      </div>
                    </td>
                    <td className="p-4 text-xs text-gray-600 font-mono">
                      /{page.slug}
                    </td>

                    <td className="p-4">
                      {page.is_published ? (
                        <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">
                          {msg("Опубликовано")}
                        </Badge>
                      ) : (
                        <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">
                          {msg("Черновик")}
                        </Badge>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {!archive && page.is_published && (
                          <a
                            href={`/pages/${page.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                            title={msg("Просмотреть")}
                          >
                            <IconEye size={16} />
                          </a>
                        )}
                        {!archive && <Link
                          href={`/admin/pages/${page.id}/edit`}
                          className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                          aria-label={msg("Редактировать")} title={msg("Редактировать")}
                        >
                          <IconEdit size={16} />
                        </Link>}
                        <button
                          disabled={deleting !== null}
                          onClick={() => void handleDelete(page.id)}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          aria-label={msg(archive ? "Восстановить" : "В архив")} title={msg(archive ? "Восстановить" : "В архив")}
                        >
                          {archive ? <span>{msg("Восстановить")}</span> : <IconTrash size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {msg("Страницы не найдены.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && !error && (
          <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
            <span role="status" className="text-xs text-gray-500">
              {msg("Загружено") + " "}{pages.length}{" " + msg("страниц")}{hasMore ? msg("— есть ещё") : ''}.
            </span>
            {hasMore && <button type="button" disabled={loadingMore || deleting !== null}
              onClick={() => void loadMore()} className="rounded-lg bg-[#141A51] px-4 py-2 text-xs text-white disabled:opacity-50">
              {loadingMore ? msg("Загрузка…") : msg("Загрузить ещё")}
            </button>}
            {moreError && <p role="alert" className="text-xs text-red-700">
              {msg(moreError)} <button type="button" className="underline" onClick={() => void loadMore()}>{msg("Повторить")}</button>
            </p>}
          </div>
        )}
      </div>
    </div>
  );
}
