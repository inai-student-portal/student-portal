'use client';

import { LocalePicker } from "@/components/layout/LocalePicker";
import { useLocale } from "@/components/layout/LocaleProvider";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Avatar } from '@mantine/core';
import { IconChevronRight, IconLogout, IconMenu2, IconSettings } from '@tabler/icons-react';
import { authAPI } from '@/lib/api';

const sections: Record<string, string> = {
  dashboard: 'Обзор',
  teachers: 'Сотрудники',
  programs: 'Программы',
  documents: 'Документы',
  partners: 'Партнёры',
  pages: 'Страницы',
  news: 'Новости',
  events: 'Мероприятия',
  users: 'Пользователи',
  clubs: 'Клубы',
  applications: 'Заявки в клубы',
  resumes: 'Модерация резюме',
  settings: 'Настройки',
  security: 'Безопасность аккаунта',
};

const roleLabels: Record<string, string> = {
  admin: 'Администратор',
  superadmin: 'Суперадминистратор',
  news_contributor: 'Автор новостей (только свои)',
  news_editor: 'Редактор новостей',
  events_editor: 'Редактор мероприятий',
  resume_moderator: 'Модератор резюме',
};

export default function Header({
  role, fullName, onOpenNavigation,
}: {
  role: string;
  fullName: string;
  onOpenNavigation: () => void;
}) {
  const { msg } = useLocale();
  const pathname = usePathname();
  const parts = pathname.split('/').filter(Boolean);
  const section = msg(sections[parts[1]] || "Панель управления");
  const action = parts.includes('create') ? msg("Создать")
    : parts.includes('edit') ? msg("Редактировать") : '';

  const handleLogout = async () => {
    try {
      if (!window.dispatchEvent(new Event('portal-before-logout', { cancelable: true }))) return;
      await authAPI.logout();
      window.location.assign('/admin/login');
    } catch {
      // Do not imply the session was revoked when the request failed.
      window.alert(msg("Не удалось завершить сеанс. Повторите попытку."));
    }
  };

  return (
    <header className="sticky top-0 z-50 flex min-h-16 items-center justify-between gap-3 border-b border-[#e4e8f0] bg-white px-3 shadow-sm sm:px-7">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" aria-label={msg("Открыть меню")} onClick={onOpenNavigation}
          className="rounded-lg p-2 text-[#1a2744] hover:bg-slate-100 lg:hidden">
          <IconMenu2 size={23} />
        </button>
        <nav aria-label={msg("Раздел панели управления")} className="flex min-w-0 items-center gap-1 text-xs sm:text-sm">
          <span className="hidden shrink-0 font-medium text-slate-500 sm:inline">{msg("Админка")}</span>
          <IconChevronRight size={15} className="hidden shrink-0 text-slate-300 sm:inline" />
          <span className="truncate font-semibold text-[#1a2744]">{section}</span>
          {action && (
            <>
              <IconChevronRight size={15} className="shrink-0 text-slate-300" />
              <span className="shrink-0 text-slate-600">{action}</span>
            </>
          )}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-2">
      <LocalePicker />
      <Menu shadow="md" width={230} position="bottom-end">
        <Menu.Target>
          <button type="button" aria-label={msg("Меню аккаунта")}
            className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-1 hover:bg-slate-50 sm:px-2">
            <Avatar size={34} radius="xl" color="teal">{fullName.slice(0, 1).toUpperCase()}</Avatar>
            <span className="hidden max-w-[180px] flex-col items-start text-left sm:flex">
              <span className="max-w-full truncate text-sm font-semibold text-[#1a2744]">{fullName}</span>
              <span className="text-xs text-slate-500">{msg(roleLabels[role] || "Сотрудник")}</span>
            </span>
          </button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>{msg(roleLabels[role] || "Сотрудник")}</Menu.Label>
          <Menu.Item component={Link} href="/admin/security" leftSection={<IconSettings size={16} />}>
            {msg("Безопасность аккаунта")}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item leftSection={<IconLogout size={16} />} color="red" onClick={() => void handleLogout()}>
            {msg("Выйти")}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      </div>
    </header>
  );
}
