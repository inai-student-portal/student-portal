'use client';

import type { AdminPartner } from "@/lib/admin-records";

import { RecordSort } from "@/components/admin/RecordSort";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { TextInput, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconEdit, IconArchive, IconRefresh, IconBuilding
} from '@tabler/icons-react';
import Link from 'next/link';
import { partnersAPI, getImageUrl } from '@/lib/api';
import { useAdminPagedList } from '@/hooks/useAdminPagedList';

export default function PartnersListPage() {
  const { msg } = useLocale();
  const [actionError, setActionError] = useState("");
  const [sort, setSort] = useState<AdminSort>("default");
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  const {
    records: partners, loading, loadingMore, hasMore, error, moreError, reload, loadMore,
  } = useAdminPagedList<AdminPartner>(JSON.stringify([debouncedSearch, sort]), (skip, limit) =>
    partnersAPI.getAll({ sort, skip, limit, search: debouncedSearch || undefined }));

  async function handleArchive(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg("Архивировать партнёра? Он исчезнет с публичного сайта."))) return;
    setDeleting(id);
    try {
      await partnersAPI.delete(id);
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Не удалось архивировать партнёра"));
    } finally {
      setDeleting(null);
    }
  }

  async function handleRestore(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg("Восстановить партнёра и снова показывать на публичном сайте?"))) return;
    setDeleting(id);
    try {
      await partnersAPI.update(id, { is_active: true });
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Не удалось восстановить партнёра"));
    } finally {
      setDeleting(null);
    }
  }

  const filteredPartners = partners;

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      {actionError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(actionError)}</p>}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Партнеры")}</h1>
          <p className="text-xs text-gray-400">{msg("Управление партнерскими организациями")}</p>
        </div>

        <Link
          href="/admin/partners/create"
          className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
        >
          <IconPlus size={16} />
          {msg("Добавить партнера")}
        </Link>
      </div>

      {/* Search */}
      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">
        <RecordSort value={sort} onChange={setSort} />
        <TextInput
          aria-label={msg("Поиск")}
          placeholder={msg("Поиск по названию...")}
          leftSection={<IconSearch size={16} className="text-gray-400" />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          maxLength={120}
          radius="md"
          size="sm"
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Партнер")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Описание")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Ссылка")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Порядок")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Статус")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">{msg("Действия")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4e8f0]/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {msg("Загрузка...")}
                  </td>
                </tr>
              ) : error ? (
                <tr><td colSpan={6} role="alert" className="p-8 text-center text-red-700">{msg("Ошибка загрузки:") + " "}{msg(error)} <button type="button" className="underline" onClick={reload}>{msg("Повторить")}</button></td></tr>
              ) : filteredPartners.length > 0 ? (
                filteredPartners.map((partner) => (
                  <tr key={partner.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden">
                          {partner.logo ? (
                            <img
                              src={getImageUrl(partner.logo)}
                              alt={partner.title}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <IconBuilding size={24} className="text-gray-400" />
                          )}
                        </div>
                        <div className="font-semibold text-sm text-[#1a2744]">
                          {partner.title}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-xs text-gray-600 line-clamp-2 max-w-md">
                        {partner.short_desc || '—'}
                      </div>
                    </td>
                    <td className="p-4">
                      {partner.link ? (
                        <a
                          href={partner.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#00c5b5] hover:underline"
                        >
                          {msg("Открыть")}
                        </a>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                    <td className="p-4 text-xs text-gray-600">
                      {partner.order}
                    </td>
                    <td className="p-4">
                      <Badge
                        size="sm"
                        variant="light"
                        color={partner.is_active ? 'green' : 'gray'}
                        radius="sm"
                      >
                        {partner.is_active ? msg("Активен") : msg("Неактивен")}
                      </Badge>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/partners/${partner.id}/edit`}
                          className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                          aria-label={msg("Редактировать")} title={msg("Редактировать")}
                        >
                          <IconEdit size={16} />
                        </Link>
                        <button
                          type="button"
                          disabled={deleting !== null}
                          onClick={() => void (partner.is_active ? handleArchive(partner.id) : handleRestore(partner.id))}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-50"
                          title={partner.is_active ? msg("В архив") : msg("Восстановить")}
                          aria-label={partner.is_active ? msg("В архив") : msg("Восстановить")}
                        >
                          {partner.is_active ? <IconArchive size={16} /> : <IconRefresh size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {search ? msg("Ничего не найдено.") : msg("Нет партнеров.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && !error && (
          <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
            <span role="status" className="text-xs text-gray-500">
              {msg("Загружено") + " "}{partners.length}{" " + msg("партнёров")}{hasMore ? msg("— есть ещё") : ''}.
            </span>
            {hasMore && <button type="button" disabled={loadingMore || deleting !== null}
              onClick={() => void loadMore()} className="rounded-lg bg-[#141A51] px-4 py-2 text-xs text-white disabled:opacity-50">
              {loadingMore ? msg("Загрузка…") : msg("Загрузить ещё")}
            </button>}
            {moreError && <p role="alert" className="text-xs text-red-700">{msg(moreError)}
              <button type="button" className="underline ml-2" onClick={() => void loadMore()}>{msg("Повторить")}</button>
            </p>}
          </div>
        )}
      </div>
    </div>
  );
}
