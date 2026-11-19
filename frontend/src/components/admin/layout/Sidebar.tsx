'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  IconLayoutDashboard, IconFileText, IconSpeakerphone,
  IconCalendarEvent, IconMessage2, IconSettings,
  IconUsers, IconChevronDown, IconBook, IconFile,
  IconBuilding,
} from '@tabler/icons-react';
import { useState } from 'react';

interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  children?: { label: string; href: string }[];
}

const navItems: NavItem[] = [
  {
    label: 'Обзор',
    href: '/admin/dashboard',
    icon: <IconLayoutDashboard size={20} />,
  },
  {
    label: 'Органиграмма',
    icon: <IconUsers size={20} />,
    children: [
      { label: 'Все сотрудники', href: '/admin/teachers' },
      { label: 'Добавить сотрудника', href: '/admin/teachers/create' },
    ],
  },
  {
    label: 'Программы',
    icon: <IconBook size={20} />,
    children: [
      { label: 'Все программы', href: '/admin/programs' },
      { label: 'Добавить программу', href: '/admin/programs/create' },
    ],
  },
  {
    label: 'Документы',
    icon: <IconFile size={20} />,
    children: [
      { label: 'Все документы', href: '/admin/documents' },
      { label: 'Добавить документ', href: '/admin/documents/create' },
    ],
  },
  {
    label: 'Партнеры',
    icon: <IconBuilding size={20} />,
    children: [
      { label: 'Все партнеры', href: '/admin/partners' },
      { label: 'Добавить партнера', href: '/admin/partners/create' },
    ],
  },
  {
    label: 'Страницы',
    icon: <IconFileText size={20} />,
    children: [
      { label: 'Все страницы', href: '/admin/pages' },
    ],
  },
  {
    label: 'Новости',
    icon: <IconSpeakerphone size={20} />,
    children: [
      { label: 'Список новостей', href: '/admin/news' },
      { label: 'Добавить новость', href: '/admin/news/create' },
    ],
  },
  {
    label: 'Мероприятия',
    icon: <IconCalendarEvent size={20} />,
    children: [
      { label: 'Список мероприятий', href: '/admin/events' },
      { label: 'Добавить мероприятие', href: '/admin/events/create' },
    ],
  },
  {
    label: 'Пользователи',
    icon: <IconUsers size={20} />,
    children: [
      { label: 'Все пользователи', href: '/admin/users' },
    ],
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
    icon: <IconSettings size={20} />,
    children: [
      { label: 'Все настройки', href: '/admin/settings' },
    ],
  },
];

export default function Sidebar({ role, onNavigate }: { role: string; onNavigate?: () => void }) {
  const { msg } = useLocale();
  const pathname = usePathname();
  const [openSections, setOpenSections] = useState<string[]>(() => [
    'Новости', 'Мероприятия',
    ...navItems.filter(item => item.children?.some(child =>
      pathname === child.href || pathname.startsWith(child.href + '/')
    )).map(item => item.label),
  ]);

  const toggle = (label: string) => {
    setOpenSections((prev) =>
        prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]
    );
  };

  const visibleItems = ['admin', 'superadmin'].includes(role)
    ? navItems
    : navItems.filter(item =>
        ((role === 'news_editor' || role === 'news_contributor') && item.label === 'Новости') ||
        (role === 'events_editor' && item.label === 'Мероприятия') ||
        (role === 'resume_moderator' && item.label === 'Резюме') ||
        item.label === 'Безопасность аккаунта'
      );

  const isActive = (href: string) => pathname === href;
  const isSectionActive = (item: NavItem) => {
    if (item.href) return isActive(item.href);
    if (item.children) return item.children.some((c) =>
      isActive(c.href) || pathname.startsWith(c.href + '/')
    );
    return false;
  };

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
            const open = openSections.includes(item.label);
            const sectionActive = isSectionActive(item);

            if (!item.children) {
              return (
                  <Link key={item.label} href={item.href!} onClick={onNavigate} style={S.item(isActive(item.href!))}>
                    <span style={S.itemIcon}>{item.icon}</span>
                    <span style={S.itemLabel}>{msg(item.label)}</span>
                  </Link>
              );
            }

            return (
                <div key={item.label}>
                  <button style={S.parent(sectionActive)} onClick={() => toggle(item.label)}>
                    <span style={S.itemIcon}>{item.icon}</span>
                    <span style={S.itemLabel}>{msg(item.label)}</span>
                    <span style={S.chevron(open)} className="transition-transform duration-200">
                  <IconChevronDown size={15} />
                </span>
                  </button>

                  <div style={S.childrenWrap(open)}>
                    {item.children.map((child) => {
                      const active = isActive(child.href);
                      return (
                          <Link key={child.href} href={child.href} onClick={onNavigate} style={S.child(active)}>
                            <span style={S.dot(active)} />
                            {msg(child.label)}
                          </Link>
                      );
                    })}
                  </div>
                </div>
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
  parent: (active: boolean) => ({
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 14px',
    borderRadius: '10px',
    color: active ? '#ffffff' : '#94a3b8',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    textAlign: 'left' as const,
    fontSize: '13.5px',
    fontWeight: 500,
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
  chevron: (open: boolean) => ({
    display: 'flex',
    transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
    opacity: 0.5,
  }),
  childrenWrap: (open: boolean) => ({
    display: open ? 'flex' : 'none',
    flexDirection: 'column' as const,
    gap: '2px',
    paddingLeft: '20px',
    marginTop: '4px',
    marginBottom: '8px',
  }),
  child: (active: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 14px',
    borderRadius: '8px',
    color: active ? '#00c5b5' : '#8a99ad',
    textDecoration: 'none',
    fontSize: '12.5px',
    fontWeight: active ? 600 : 500,
    transition: 'all 0.15s',
  }),
  dot: (active: boolean) => ({
    width: '5px',
    height: '5px',
    borderRadius: '50%',
    background: active ? '#00c5b5' : 'rgba(138,153,173,0.4)',
  }),
  footer: {
    padding: '16px 24px',
    borderTop: '1px solid rgba(255,255,255,0.04)',
  },
  version: {
    fontSize: '11px',
    color: '#52647c',
  },
};