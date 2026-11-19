'use client';

import type { AdminUser } from "@/lib/admin-records";

import { RecordSort } from "@/components/admin/RecordSort";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect, useRef } from 'react';
import { TextInput, Select, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconEdit, IconUserX, IconUserCheck, IconFilter
} from '@tabler/icons-react';
import Link from 'next/link';
import { adminAPI, authAPI } from '@/lib/api';
import { USER_ROLE_OPTIONS, displayUserRole } from '@/lib/user-roles';

export default function UsersListPage() {
  const { msg } = useLocale();
  const PAGE_SIZE = 50;
  const [sort, setSort] = useState<AdminSort>("default");
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [viewer, setViewer] = useState<{ id: number; role: string } | null>(null);
  const [activity, setActivity] = useState("all");
  const [academic, setAcademic] = useState({ group: "", direction: "" });
  const [academicQuery, setAcademicQuery] = useState(academic);
  useEffect(() => {
    let active = true;
    void authAPI.getMe().then(value => { if (active) setViewer(value); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [role, setRole] = useState<string | null>('all');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [moreError, setMoreError] = useState('');
  const requestId = useRef(0);

  useEffect(() => {
    const timeout = setTimeout(() => { setDebouncedSearch(search.trim()); setAcademicQuery(academic); }, 300);
    return () => clearTimeout(timeout);
  }, [search, academic]);

  useEffect(() => {
    void loadUsers();
    return () => { requestId.current += 1; };
  }, [role, debouncedSearch, sort, activity, academicQuery]);

  const query = (skip: number) => ({
    skip,
    limit: PAGE_SIZE,
    role: role && role !== 'all' ? role : undefined,
    search: debouncedSearch || undefined, sort, ...academicQuery,
    is_active: activity === "all" ? undefined : activity === "active",
  });

  async function loadUsers() {
    const request = ++requestId.current;
    setLoading(true);
    setLoadingMore(false);
    setLoadError(false);
    setMoreError('');
    setUsers([]);
    try {
      const data = await adminAPI.listUsers(query(0));
      if (request !== requestId.current) return;
      setUsers(data);
      setHasMore(data.length === PAGE_SIZE);
    } catch (error) {
      if (request !== requestId.current) return;
      console.error('Failed to load users:', error);
      setHasMore(false);
      setLoadError(true);
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }

  async function loadMore() {
    if (loading || loadingMore || !hasMore) return;
    const request = requestId.current;
    setLoadingMore(true);
    setMoreError('');
    try {
      const data = await adminAPI.listUsers(query(users.length));
      if (request !== requestId.current) return;
      setUsers(previous => [...previous, ...data]);
      setHasMore(data.length === PAGE_SIZE);
    } catch (error) {
      if (request === requestId.current) {
        setMoreError(error instanceof Error ? error.message : "Не удалось загрузить следующую страницу.");
      }
    } finally {
      if (request === requestId.current) setLoadingMore(false);
    }
  }

  async function handleDeactivate(userId: number) {
    if (!confirm(msg("Деактивировать пользователя? Все его текущие сессии будут завершены."))) return;
    try {
      await adminAPI.deactivateUser(userId);
      await loadUsers();
    } catch (error) {
      console.error('Failed to deactivate user:', error);
      alert(error instanceof Error ? error.message : msg("Ошибка при деактивации пользователя"));
    }
  }

  async function handleReactivate(userId: number) {
    if (!confirm(msg("Восстановить учётную запись? Старые сессии останутся недействительными. Если аккаунт блокировали из-за подозрения на компрометацию, сначала сбросьте пароль."))) return;
    try {
      await adminAPI.updateUser(userId, { is_active: true });
      await loadUsers();
    } catch (error) {
      console.error('Failed to reactivate user:', error);
      alert(error instanceof Error ? error.message : msg("Ошибка при восстановлении пользователя"));
    }
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Пользователи")}</h1>
          <p className="text-xs text-gray-400">{msg("Управление пользователями системы")}</p>
        </div>
        <Link href="/admin/users/create" className="inline-flex items-center gap-2 rounded-lg bg-[#141A51] px-4 py-2 text-sm font-semibold text-white hover:bg-[#224983]">
          <IconPlus size={16} />{" " + msg("Создать пользователя")}
        </Link>
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <RecordSort value={sort} onChange={setSort} />
                  <TextInput
              aria-label={msg("Поиск")}
              placeholder={msg("Поиск по имени или email...")}
              leftSection={<IconSearch size={16} className="text-gray-400" />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              radius="md"
              size="sm"
            />
          </div>
          <div>
            <Select
              data={[{ value: 'all', label: msg("Все роли") }, ...USER_ROLE_OPTIONS.map(({ value, label }) => ({ value, label: msg(label) }))]}
              value={role}
              onChange={setRole}
              leftSection={<IconFilter size={15} className="text-gray-400" />}
              radius="md"
              size="sm"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Select label={msg("Активность учётной записи")} value={activity} onChange={value => setActivity(value || "all")} data={[
          {value:"all", label:msg("Все")}, {value:"active", label:msg("Активен")}, {value:"inactive", label:msg("Неактивен")},
        ]} />
        <TextInput label={msg("Группа")} value={academic.group} onChange={event => setAcademic({ ...academic, group: event.currentTarget.value })} />
        <TextInput label={msg("Направление")} value={academic.direction} onChange={event => setAcademic({ ...academic, direction: event.currentTarget.value })} />
      </div>
      <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Имя")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Email</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Роль")}</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">{msg("Группа")}</th>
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
              ) : loadError ? (
                <tr><td colSpan={6} className="text-center p-10 text-red-700" role="alert">
                  {msg("Не удалось загрузить пользователей.")}
                  <button type="button" className="ml-3 underline" onClick={() => void loadUsers()}>
                    {msg("Повторить загрузку")}
                  </button>
                </td></tr>
              ) : users.length > 0 ? (
                users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50/60 transition-colors">
                    <td className="p-4">
                      <div className="font-semibold text-sm text-[#1a2744]">
                        {user.full_name}
                      </div>
                      {user.short_name && (
                        <div className="text-xs text-gray-400">{user.short_name}</div>
                      )}
                    </td>
                    <td className="p-4 text-xs text-gray-600">
                      {user.email}
                    </td>
                    <td className="p-4">
                      <Badge
                        size="sm"
                        variant="light"
                        color={displayUserRole(user.role).color}
                        radius="sm"
                        className="font-bold"
                      >
                        {msg(displayUserRole(user.role).label)}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs text-gray-600">
                      {user.group || '—'}
                    </td>
                    <td className="p-4">
                      {user.is_active ? (
                        <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">
                          {msg("Активен")}
                        </Badge>
                      ) : (
                        <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">
                          {msg("Неактивен")}
                        </Badge>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/users/${user.id}/edit`}
                          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          aria-label={msg("Редактировать {0}", user.full_name)}
                          title={msg("Редактировать")}
                        ><IconEdit size={16} /></Link>
                        {viewer && viewer.id !== user.id
                          && (viewer.role === "superadmin" || !USER_ROLE_OPTIONS.some(role => role.value === user.role && role.privileged)) && <button
                          type="button"
                          onClick={() => void (user.is_active ? handleDeactivate(user.id) : handleReactivate(user.id))}
                          aria-label={user.is_active ? msg("Деактивировать {0}", user.full_name) : msg("Восстановить {0}", user.full_name)}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title={user.is_active ? msg("Деактивировать") : msg("Восстановить")}
                        >
                          {user.is_active ? <IconUserX size={16} /> : <IconUserCheck size={16} />}
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                    {msg("Пользователи не найдены.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!loading && !loadError && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t px-5 py-4">
            <p role="status" className="text-sm text-gray-600">
              {msg("Загружено пользователей:") + " "}{users.length}{hasMore ? msg("(есть ещё)") : ''}{msg(". Поиск и фильтр применяются ко всей базе на сервере.")}
            </p>
            {hasMore && (
              <button type="button" disabled={loadingMore}
                onClick={() => void loadMore()}
                className="rounded-lg bg-[#141A51] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {loadingMore ? msg("Загрузка…") : msg("Загрузить ещё")}
              </button>
            )}
            {moreError && <p role="alert" className="text-sm text-red-700">
              {msg(moreError)} <button type="button" className="underline" onClick={() => void loadMore()}>{msg("Повторить")}</button>
            </p>}
          </div>
        )}
      </div>
    </div>
  );
}
