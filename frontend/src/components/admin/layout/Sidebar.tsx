'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconLayoutDashboard, IconFileText, IconSpeakerphone,
  IconCalendarEvent, IconSettings,
  IconUsers, IconBook, IconFile,
  IconBuilding,
} from '@tabler/icons-react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    label: 'Обзор',
    href: '/admin/dashboard',
    icon: <IconLayoutDashboard size={20} />,
  },
  {
    label: 'Органиграмма',
    href: '/admin/teachers',
    icon: <IconUsers size={20} />,
  },
  {
    label: 'Программы',
    href: '/admin/programs',
    icon: <IconBook size={20} />,
  },
  {
    label: 'Документы',
    href: '/admin/documents',
    icon: <IconFile size={20} />,
  },
  {
    label: 'Партнеры',
    href: '/admin/partners',
    icon: <IconBuilding size={20} />,
  },
  {
    label: 'Страницы',
    href: '/admin/pages',
    icon: <IconFileText size={20} />,
  },
  {
    label: 'Новости',
    href: '/admin/news',
    icon: <IconSpeakerphone size={20} />,
  },
  {
    label: 'Мероприятия',
    href: '/admin/events',
    icon: <IconCalendarEvent size={20} />,
  },
  {
    label: 'Пользователи',
    href: '/admin/users',
    icon: <IconUsers size={20} />,
  },
  {
    label: 'Студенческие клубы',
    href: '/admin/clubs',
    icon: <IconUsers size={20} />,
  },
  {
    label: 'Заявки в клубы',
    href: '/admin/applications',
    icon: <IconUsers size={20} />,
  },
  {
    label: 'Резюме',
    href: '/admin/resumes',
    icon: <IconFileText size={20} />,
  },
  {
    label: 'Безопасность аккаунта',
    href: '/admin/security',
    icon: <IconSettings size={20} />,
  },
  {
    label: 'Настройки сайта',
    href: '/admin/settings',
    icon: <IconSettings size={20} />,
  },
];

export default function Sidebar({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const { msg } = useLocale();
  const pathname = usePathname();
  const visibleItems = ['admin', 'superadmin'].includes(role)
    ? navItems
    : navItems.filter(item =>
        ((role === 'news_editor' || role === 'news_contributor') && item.label === 'Новости') ||
        (role === 'events_editor' && item.label === 'Мероприятия') ||
        (role === 'resume_moderator' && item.label === 'Резюме') ||
        item.label === 'Безопасность аккаунта'
      );

  return (
      <aside style={S.sidebar}>
        {/* Temporary neutral wordmark until INAI approves the official brand assets. */}
        <div style={S.logoContainer}>
          <Link href="/admin/dashboard" onClick={onNavigate}
            className="inline-flex items-center gap-2 no-underline"
            aria-label={msg("INAI — панель управления")}>
            <span className="text-[27px] font-black leading-none tracking-[-0.08em] text-white">
              INAI<span className="text-[#00c5b5]">.</span>
            </span>
            <span className="text-[11px] font-semibold leading-tight text-slate-400">{msg("Панель управления")}</span>
          </Link>
        </div>

        {/* Навигация */}
        <nav style={S.nav} aria-label={msg("Управление порталом")}>
          {visibleItems.map((item) => {
            const exact = pathname === item.href;
            const active = exact || pathname.startsWith(item.href + '/');
            return (
              <Link key={item.href} href={item.href} onClick={onNavigate}
                aria-current={exact ? 'page' : active ? 'location' : undefined}
                style={S.item(active)}>
                <span style={S.itemIcon} aria-hidden="true">{item.icon}</span>
                <span style={S.itemLabel}>{msg(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        {/* Футер */}
        <div style={S.footer}>
          <span style={S.version}>{msg("INAI · предварительная версия")}</span>
        </div>
      </aside>
  );
}

// Стили
const S = {
  sidebar: {
    width: '260px',
    background: '#1a2744',
    color: '#94a3b8',
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100dvh',
    maxWidth: '100vw',
    position: 'fixed' as const,
    left: 0,
    top: 0,
    borderRight: '1px solid rgba(255,255,255,0.05)',
  },
  logoContainer: {
    height: '70px',
    display: 'flex',
    alignItems: 'center',
    paddingLeft: '24px',
    borderBottom: '1px solid rgba(255,255,255,0.04)',
  },
  nav: {
    flex: 1,
    padding: '20px 14px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
    overflowY: 'auto' as const,
  },
  item: (active: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 14px',
    borderRadius: '10px',
    color: active ? '#ffffff' : '#94a3b8',
    background: active ? '#00c5b5' : 'transparent',
    textDecoration: 'none',
    fontSize: '13.5px',
    fontWeight: 500,
    transition: 'all 0.2s',
  }),
  itemIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.8,
  },
  itemLabel: {
    flex: 1,
  },
  footer: {
    padding: '16px 24px',
    borderTop: '1px solid rgba(255,255,255,0.04)',
  },
  version: {
    fontSize: '11px',
    color: '#52647c',
  },
};
