'use client';

import type { AdminProgram } from "@/lib/admin-records";

import { RecordSort } from "@/components/admin/RecordSort";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { TextInput, Select, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconEdit, IconArchive, IconRefresh, IconBook
} from '@tabler/icons-react';
import Link from 'next/link';
import { programsAPI, getImageUrl } from '@/lib/api';
import { useAdminPagedList } from '@/hooks/useAdminPagedList';

const categories = [
  { value: 'all', label: 'Все программы' },
  { value: 'bachelor', label: 'Бакалавриат' },
  { value: 'master', label: 'Магистратура' }
];

export default function ProgramsListPage() {
  const { msg } = useLocale();
  const [actionError, setActionError] = useState("");
  const [sort, setSort] = useState<AdminSort>("default");
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [deleting, setDeleting] = useState<number | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  const key = JSON.stringify([category, debouncedSearch, sort]);
  const {
    records: programs, loading, loadingMore, hasMore, error, moreError, reload, loadMore,
  } = useAdminPagedList<AdminProgram>(key, (skip, limit) =>
    programsAPI.getAll({ sort,
      skip, limit,
      category: category === 'all' ? undefined : category,
      search: debouncedSearch || undefined,
    }));

  async function handleArchive(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg("Перенести программу в архив? Она исчезнет с публичного сайта."))) return;
    setDeleting(id);
    try {
      await programsAPI.delete(id);
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Не удалось архивировать программу"));
    } finally {
      setDeleting(null);
    }
  }

  async function handleRestore(id: number) {
    setActionError("");
    if (deleting !== null || !confirm(msg("Восстановить программу как черновик? Для публикации её нужно будет включить отдельно."))) return;
    setDeleting(id);
    try {
      await programsAPI.update(id, { is_active: true, is_published: false });
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : msg("Не удалось восстановить программу"));
    } finally {
      setDeleting(null);
    }
  }

  const filteredPrograms = programs;

  const getCategoryLabel = (cat: string) => {
    const found = categories.find(c => c.value === cat);
    return found ? msg(found.label) : cat;
  };

  const getCategoryColor = (cat: string) => {
    switch (cat) {
      case 'bachelor': return 'blue';
      case 'master': return 'violet';
      default: return 'gray';
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      {actionError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(actionError)}</p>}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Образовательные программы")}</h1>
          <p className="text-xs text-gray-400">{msg("Управление программами бакалавриата и магистратуры")}</p>
        </div>

        <Link
          href="/admin/programs/create"
          className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
        >
          <IconPlus size={16} />
          {msg("Добавить программу")}
        </Link>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">

        {/* Category tabs */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#e4e8f0] pb-3.5">
          {categories.map((cat) => {
            return (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                  category === cat.value ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
              >
                {msg(cat.label)}
              </button>
            );
          })}
        </div>

        {/* Search */}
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
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Изображение")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Название")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Slug</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Категория")}</th>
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
              ) : filteredPrograms.length > 0 ? (
                filteredPrograms.map((program) => (
                  <tr key={program.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="p-4">
                      {program.image ? (
                        <img
                          src={getImageUrl(program.image)}
                          alt={program.title}
                          className="w-16 h-16 rounded-lg object-cover border-2 border-gray-100"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-lg bg-gray-100 flex items-center justify-center">
                          <IconBook size={24} className="text-gray-400" />
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-sm text-[#1a2744]">
                        {program.title}
                      </div>
                      {program.description && (
                        <div className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                          {program.description}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-xs text-gray-600 font-mono">
                      {program.slug}
                    </td>
                    <td className="p-4">
                      <Badge
                        size="sm"
                        variant="light"
                        color={getCategoryColor(program.category)}
                        radius="sm"
                        className="font-bold"
                      >
                        {getCategoryLabel(program.category)}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          size="sm"
                          variant="light"
                          color={program.is_published ? 'green' : 'gray'}
                          radius="sm"
                        >
                          {program.is_published ? msg("Опубликовано") : msg("Черновик")}
                        </Badge>
                        {!program.is_active && (
                          <Badge size="sm" variant="light" color="red" radius="sm">
                            {msg("Неактивно")}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/programs/${program.id}/edit`}
                          className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                          aria-label={msg("Редактировать")} title={msg("Редактировать")}
                        >
                          <IconEdit size={16} />
                        </Link>
                        <button
                          type="button"
                          disabled={deleting !== null}
                          onClick={() => void (program.is_active ? handleArchive(program.id) : handleRestore(program.id))}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-50"
                          title={program.is_active ? msg("В архив") : msg("Восстановить")}
                          aria-label={program.is_active ? msg("В архив") : msg("Восстановить")}
                        >
                          {program.is_active ? <IconArchive size={16} /> : <IconRefresh size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {search ? msg("Ничего не найдено.") : msg("Нет программ.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && !error && (
          <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex flex-wrap items-center justify-between gap-3">
            <span role="status" className="text-xs text-gray-500">
              {msg("Загружено") + " "}{programs.length}{" " + msg("программ")}{hasMore ? msg("— есть ещё") : ''}.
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
