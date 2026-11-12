'use client';

import { useState, useEffect } from 'react';
import { TextInput, Select, Badge } from '@mantine/core';
import {
    IconSearch, IconPlus, IconCalendar, IconMapPin,
    IconClock, IconEdit, IconTrash, IconFilter, IconChevronRight
} from '@tabler/icons-react';
import Link from 'next/link';
import { eventsAPI } from '@/lib/api';
import { useAdminPagedList } from '@/hooks/useAdminPagedList';

const categories = ['Все категории', 'Воркаут', 'Хакатоны', 'Гостевые лекции', 'Праздники', 'Конференции', 'Олимпиады', 'Спорт'];

export default function EventsListPage() {
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [category, setCategory] = useState<string | null>('Все категории');
    const [activeStatus, setActiveStatus] = useState<'all' | 'published' | 'draft' | 'archived'>('all');
    const [deleting, setDeleting] = useState<number | null>(null);

    useEffect(() => {
      const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
      return () => clearTimeout(timeout);
    }, [search]);

    const queryKey = JSON.stringify([activeStatus, category, debouncedSearch]);
    const {
      records: events, loading, loadingMore, hasMore, error, moreError, reload, loadMore,
    } = useAdminPagedList<any>(queryKey, (skip, limit) => eventsAPI.getAll({
      skip, limit,
      status: activeStatus === 'all' ? undefined : activeStatus,
      category: category && category !== 'Все категории' ? category : undefined,
      search: debouncedSearch || undefined,
    }));

    async function handleDelete(id: number) {
      if (deleting !== null || !confirm('Удалить мероприятие?')) return;
      setDeleting(id);
      try {
        await eventsAPI.delete(id);
        reload();
      } catch (cause) {
        alert(cause instanceof Error ? cause.message : 'Ошибка при удалении мероприятия');
      } finally {
        setDeleting(null);
      }
    }

    const filteredEvents = events;

    return (
        <div className="max-w-[1400px] mx-auto space-y-6">

            {/* ── Шапка страницы ── */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
                <div className="space-y-0.5">
                    <h1 className="text-2xl font-bold text-[#1a2744]">Мероприятия</h1>
                    <p className="text-xs text-gray-400">Управление расписанием событий, хакатонов и лекций института</p>
                </div>

                <Link
                    href="/admin/events/create"
                    className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm fast-click"
                >
                    <IconPlus size={16} />
                    Добавить мероприятие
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
                        Все
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveStatus('published')}
                        className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                            activeStatus === 'published' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                        }`}
                    >
                        Активные ({publishedCount})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveStatus('draft')}
                        className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                            activeStatus === 'draft' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                        }`}
                    >
                        Черновики
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveStatus('archived')}
                        className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                            activeStatus === 'archived' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                        }`}
                    >
                        Завершенные ({archivedCount})
                    </button>
                </div>

                {/* Поля поиска и фильтрации */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                        <TextInput
                            placeholder="Поиск по названию мероприятия..."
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
                            data={categories}
                            value={category}
                            onChange={setCategory}
                            leftSection={<IconFilter size={15} className="text-gray-400" />}
                            radius="md"
                            size="sm"
                        />
                    </div>
                </div>
            </div>

            {/* ── Табличный список мероприятий ── */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                        <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider w-[40%]">Название мероприятия</th>
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Категория</th>
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Дата и время</th>
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Локация</th>
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Статус</th>
                            <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">Действия</th>
                        </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e4e8f0]/60">
                        {loading ? (
                            <tr>
                                <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                                    Загрузка...
                                </td>
                            </tr>
                        ) : error ? (
                            <tr><td colSpan={6} role="alert" className="p-8 text-center text-red-700">
                              Ошибка загрузки: {error} <button type="button" className="underline" onClick={reload}>Повторить</button>
                            </td></tr>
                        ) : filteredEvents.length > 0 ? (
                            filteredEvents.map((event) => (
                                <tr key={event.id} className="hover:bg-gray-50/60 transition-colors">
                                    {/* Название */}
                                    <td className="p-4">
                                        <div className="font-semibold text-sm text-[#1a2744] hover:text-[#00c5b5] transition-colors">
                                            <Link href={`/admin/events/${event.id}/edit`}>{event.title}</Link>
                                        </div>
                                    </td>

                                    {/* Категория */}
                                    <td className="p-4 text-xs text-gray-500 font-medium">
                      <span className="bg-[#f0f3f9] text-[#4a5568] px-2.5 py-1 rounded-md">
                        {event.category || 'Без категории'}
                      </span>
                                    </td>

                                    {/* Время проведения */}
                                    <td className="p-4">
                                        <div className="flex flex-col gap-0.5 text-xs text-gray-600">
                        <span className="flex items-center gap-1 font-medium text-gray-700">
                          <IconCalendar size={13} className="text-gray-400" />
                            {event.event_date || 'Не указана'}
                        </span>
                                            <span className="flex items-center gap-1 text-[11px] text-gray-400">
                          <IconClock size={13} />
                                                {event.event_time || 'Не указано'}
                        </span>
                                        </div>
                                    </td>

                                    {/* Локация */}
                                    <td className="p-4">
                                        <div className="flex items-center gap-1 text-xs text-gray-600 max-w-[180px] truncate">
                                            <IconMapPin size={14} className="text-gray-400 flex-shrink-0" />
                                            <span className="truncate">{event.location || 'Не указана'}</span>
                                        </div>
                                    </td>

                                    {/* Статус */}
                                    <td className="p-4">
                                        {event.status === 'published' && (
                                            <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">Активно</Badge>
                                        )}
                                        {event.status === 'draft' && (
                                            <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">Черновик</Badge>
                                        )}
                                        {event.status === 'archived' && (
                                            <Badge size="sm" variant="light" color="red" radius="sm" className="font-bold">Завершено</Badge>
                                        )}
                                    </td>

                                    {/* Действия */}
                                    <td className="p-4 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            <Link
                                                href={`/admin/events/${event.id}/edit`}
                                                className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                                                title="Редактировать"
                                            >
                                                <IconEdit size={16} />
                                            </Link>
                                            <button
                                                disabled={deleting !== null}
                                                onClick={() => void handleDelete(event.id)}
                                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                title="Удалить"
                                            >
                                                <IconTrash size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                                    Мероприятия, удовлетворяющие фильтрам, не найдены.
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>

                {!loading && !error && (
                  <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
                    <span role="status" className="text-xs text-gray-500">
                      Загружено {events.length} записей{hasMore ? ' — есть ещё' : ''}.
                    </span>
                    {hasMore && <button type="button" disabled={loadingMore || deleting !== null}
                      onClick={() => void loadMore()} className="rounded-lg bg-[#141A51] text-white px-4 py-2 text-xs disabled:opacity-50">
                      {loadingMore ? 'Загрузка…' : 'Загрузить ещё'}
                    </button>}
                    {moreError && <p role="alert" className="text-xs text-red-700">
                      {moreError} <button type="button" className="underline" onClick={() => void loadMore()}>Повторить</button>
                    </p>}
                  </div>
                )}
            </div>

        </div>
    );
}
