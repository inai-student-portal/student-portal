'use client';

import { useState, useEffect } from 'react';
import { TextInput, Select, Badge } from '@mantine/core';
import {
  IconSearch, IconPlus, IconEdit, IconTrash, IconFilter
} from '@tabler/icons-react';
import Link from 'next/link';
import { adminAPI } from '@/lib/api';
import { USER_ROLE_OPTIONS, displayUserRole } from '@/lib/user-roles';

export default function UsersListPage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<string | null>('all');
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadUsers();
  }, [role]);

  async function loadUsers() {
    try {
      setLoading(true);
      setLoadError(false);
      const params: any = {};
      if (role && role !== 'all') {
        params.role = role;
      }
      const data = await adminAPI.listUsers(params);
      setUsers(data);
    } catch (error) {
      console.error('Failed to load users:', error);
      setUsers([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleDeactivate(userId: number) {
    if (!confirm('Деактивировать пользователя?')) return;

    try {
      await adminAPI.deactivateUser(userId);
      loadUsers();
    } catch (error) {
      console.error('Failed to deactivate user:', error);
      alert('Ошибка при деактивации пользователя');
    }
  }

  const filteredUsers = users.filter((user) =>
    user.full_name.toLowerCase().includes(search.toLowerCase()) ||
    user.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">Пользователи</h1>
          <p className="text-xs text-gray-400">Управление пользователями системы</p>
        </div>
        <Link href="/admin/users/create" className="inline-flex items-center gap-2 rounded-lg bg-[#141A51] px-4 py-2 text-sm font-semibold text-white hover:bg-[#224983]">
          <IconPlus size={16} /> Создать пользователя
        </Link>
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <TextInput
              placeholder="Поиск по имени или email..."
              leftSection={<IconSearch size={16} className="text-gray-400" />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              radius="md"
              size="sm"
            />
          </div>
          <div>
            <Select
              data={[{ value: 'all', label: 'Все роли' }, ...USER_ROLE_OPTIONS.map(({ value, label }) => ({ value, label }))]}
              value={role}
              onChange={setRole}
              leftSection={<IconFilter size={15} className="text-gray-400" />}
              radius="md"
              size="sm"
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Имя</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Email</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Роль</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Группа</th>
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
              ) : loadError ? (
                <tr><td colSpan={6} className="text-center p-10 text-red-700" role="alert">
                  Не удалось загрузить пользователей.
                  <button type="button" className="ml-3 underline" onClick={() => void loadUsers()}>
                    Повторить загрузку
                  </button>
                </td></tr>
              ) : filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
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
                        {displayUserRole(user.role).label}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs text-gray-600">
                      {user.group || '—'}
                    </td>
                    <td className="p-4">
                      {user.is_active ? (
                        <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">
                          Активен
                        </Badge>
                      ) : (
                        <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">
                          Неактивен
                        </Badge>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/admin/users/${user.id}/edit`}
                          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                          aria-label={`Редактировать ${user.full_name}`}
                          title="Редактировать"
                        ><IconEdit size={16} /></Link>
                        <button
                          onClick={() => handleDeactivate(user.id)}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                          title="Деактивировать"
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
                    Пользователи не найдены.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
