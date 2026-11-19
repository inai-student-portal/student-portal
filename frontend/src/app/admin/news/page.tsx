'use client';

import type { AdminNews } from "@/lib/admin-records";

import { RecordSort } from "@/components/admin/RecordSort";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { TextInput, Select, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconCalendar, IconEye,
  IconEdit, IconTrash, IconFilter, IconTag
} from '@tabler/icons-react';
import Link from 'next/link';
import { newsAPI } from '@/lib/api';
import { useAdminPagedList } from '@/hooks/useAdminPagedList';

const utcDate = (value: string) => new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : value + "Z");

const categories = ['Все категории', 'События', 'Конференции', 'Мероприятия', 'Партнёрство', 'Достижения', 'Учебный процесс', 'Стажировки'];

export default function NewsListPage() {
  const { msg, formatLocale } = useLocale();
  const [actionError, setActionError] = useState("");
  const [clock, setClock] = useState(() => Date.now());
  const [archive, setArchive] = useState(false);
  const [sort, setSort] = useState<AdminSort>("default");
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<string | null>('Все категории');
  const [activeStatus, setActiveStatus] = useState<'all' | 'published' | 'scheduled' | 'draft' | 'archived'>('all');
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const queryKey = JSON.stringify([activeStatus, category, debouncedSearch, sort, archive]);
  const {
    records: news, loading, loadingMore, hasMore, error, moreError, reload, loadMore,
  } = useAdminPagedList<AdminNews>(queryKey, (skip, limit) => newsAPI.getAll({
    skip, limit,
    status: archive || activeStatus === 'all' ? undefined : activeStatus,
    category: category && category !== 'Все категории' ? category : undefined,
    search: debouncedSearch || undefined, sort, archived_items: archive,
  }));

  async function handleDelete(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg(archive ? "Восстановить как черновик?" : "Переместить запись в архив?"))) return;
    setDeleting(id);
    try {
      if (archive) await newsAPI.restore(id);
      else await newsAPI.delete(id);
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Ошибка при удалении новости"));
    } finally {
      setDeleting(null);
    }
  }

  const filteredNews = news;

  return (
      <div className="max-w-[1400px] mx-auto space-y-6">
      {actionError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(actionError)}</p>}

        {/* ── Шапка страницы ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Новости")}</h1>
            <p className="text-xs text-gray-400">{msg("Управление публикациями, академическими анонсами и статьями института")}</p>
          </div>

          <Link
              href="/admin/news/create"
              className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
          >
            <IconPlus size={16} />
            {msg("Добавить новость")}
          </Link>
        </div>

        {/* ── Панель фильтров и Текстовый тумблер статусов ── */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-5">

          {/* Текстовые вкладки статусов */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#e4e8f0] pb-3.5">
            <button
                type="button"
                onClick={() => setActiveStatus('all')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'all' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              {msg("Все")}
            </button>
            <button
                type="button"
                onClick={() => setActiveStatus('published')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'published' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              {msg("Опубликованные")}
            </button>
            <button
                type="button"
                onClick={() => setActiveStatus('draft')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'draft' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              {msg("Черновики")}
            </button>
            <button type="button" aria-pressed={activeStatus === "scheduled"} onClick={() => setActiveStatus("scheduled")}
              className="text-xs font-bold uppercase">{msg("Запланировано")}</button>
            <button
                type="button"
                onClick={() => setActiveStatus('archived')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'archived' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              {msg("В архиве")}
            </button>
          </div>

          {/* Поля поиска и фильтрации */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <button type="button" aria-pressed={archive} className="mb-2 rounded border px-3 py-1 text-sm"
          onClick={() => setArchive(value => !value)}>{msg(archive ? "Показать рабочие записи" : "Архив удалённых записей")}</button>
        <RecordSort value={sort} onChange={setSort} />
                  <TextInput
                  aria-label={msg("Поиск")}
                  placeholder={msg("Поиск по заголовку новости...")}
                  leftSection={<IconSearch size={16} className="text-gray-400" />}
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  maxLength={120}
                  radius="md"
                  size="sm"
              />
            </div>
            <div>
              <Select
                  data={categories.map(value => ({ value, label: msg(value) }))}
                  value={category}
                  onChange={setCategory}
                  leftSection={<IconFilter size={15} className="text-gray-400" />}
                  radius="md"
                  size="sm"
              />
            </div>
          </div>
        </div>

        {/* ── Табличный список новостей ── */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider w-[45%]">{msg("Заголовок новости")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Категория")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Дата публикации")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Просмотры")}</th>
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
              ) : filteredNews.length > 0 ? (
                  filteredNews.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                        {/* Название */}
                        <td className="p-4">
                          <div className="font-semibold text-sm text-[#1a2744] hover:text-[#00c5b5] transition-colors">
                            {archive ? item.title : <Link href={`/admin/news/${item.id}/edit`}>{item.title}</Link>}
                          </div>
                        </td>

                        {/* Категория */}
                        <td className="p-4 text-xs text-gray-500 font-medium">
                      <span className="bg-[#f0f3f9] text-[#4a5568] px-2.5 py-1 rounded-md inline-flex items-center gap-1.5">
                        <IconTag size={12} className="text-gray-400" />
                        {msg(item.category || "Без категории")}
                      </span>
                        </td>

                        {/* Дата */}
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                            <IconCalendar size={14} className="text-gray-400" />
                            {item.publish_date ? utcDate(item.publish_date).toLocaleString(formatLocale, { timeZone: "Asia/Bishkek" }) : msg("Не указана")}
                          </div>
                        </td>

                        {/* Просмотры */}
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                            <IconEye size={14} className="text-gray-400" />
                            {item.views?.toLocaleString(formatLocale) || 0}
                          </div>
                        </td>

                        {/* Статус */}
                        <td className="p-4">
                          {item.status === 'published' && (
                              <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">{msg(item.publish_date && utcDate(item.publish_date).getTime() > clock ? "Запланировано" : "Опубликовано")}</Badge>
                          )}
                          {item.status === 'draft' && (
                              <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">{msg("Черновик")}</Badge>
                          )}
                          {item.status === 'archived' && (
                              <Badge size="sm" variant="light" color="red" radius="sm" className="font-bold">{msg("В архиве")}</Badge>
                          )}
                        </td>

                        {/* Действия */}
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {!archive && <Link
                                href={`/admin/news/${item.id}/edit`}
                                className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                                aria-label={msg("Редактировать")} title={msg("Редактировать")}
                            >
                              <IconEdit size={16} />
                            </Link>}
                            <button
                                type="button"
                                disabled={deleting !== null}
                                onClick={() => void handleDelete(item.id)}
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
                    <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                      {msg("Новости, удовлетворяющие фильтрам, не найдены.")}
                    </td>
                  </tr>
              )}
              </tbody>
            </table>
          </div>

          {!loading && !error && (
            <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
              <span role="status" className="text-xs text-gray-500">
                {msg("Загружено") + " "}{news.length}{" " + msg("записей")}{hasMore ? msg("— есть ещё") : ''}.
              </span>
              {hasMore && <button type="button" disabled={loadingMore || deleting !== null}
                onClick={() => void loadMore()} className="rounded-lg bg-[#141A51] text-white px-4 py-2 text-xs disabled:opacity-50">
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
