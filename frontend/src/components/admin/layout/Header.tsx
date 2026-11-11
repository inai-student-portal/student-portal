'use client';

import { usePathname } from 'next/navigation';
import { authAPI } from '@/lib/api';
import {
  IconBell, IconSearch, IconChevronRight,
  IconLogout, IconUser, IconSettings,
} from '@tabler/icons-react';
import { Menu, Avatar, ActionIcon, TextInput } from '@mantine/core';

const breadcrumbMap: Record<string, string[]> = {
  '/dashboard':              ['Dashboard'],
  '/pages/home':             ['Страницы', 'Главная страница'],
  '/pages/about':            ['Страницы', 'О нас'],
  '/pages/applicants':       ['Страницы', 'Абитуриентам'],
  '/news':                   ['Новости', 'Список новостей'],
  '/news/create':            ['Новости', 'Добавить новость'],
  '/events':                 ['Мероприятия', 'Список мероприятий'],
  '/events/create':          ['Мероприятия', 'Добавить мероприятие'],
  '/feedback/messages':      ['Обратная связь', 'Сообщения'],
  '/feedback/requests':      ['Обратная связь', 'Заявки'],
  '/settings/contacts':      ['Настройки сайта', 'Контактные данные'],
  '/settings/social':        ['Настройки сайта', 'Социальные сети'],
  '/settings/header-footer': ['Настройки сайта', 'Шапка и подвал'],
  '/users':                  ['Пользователи', 'Администраторы'],
  '/users/roles':            ['Пользователи', 'Роли и права'],
  '/users/logs':             ['Пользователи', 'Журнал действий'],
  '/account/profile':        ['Аккаунт', 'Профиль'],
  '/account/password':       ['Аккаунт', 'Смена пароля'],
};

export default function Header() {
  const pathname = usePathname();
  const crumbs = breadcrumbMap[pathname] ?? ['Панель управления'];
  const handleLogout = async () => {
    try {
      await authAPI.logout();
      window.location.assign('/login');
    } catch (error) {
      // Do not imply the server session was revoked if the request failed.
      window.alert('Не удалось завершить сеанс. Повторите попытку.');
    }
  };

  return (
    <header style={{
      height: '64px',
      background: '#ffffff',
      borderBottom: '1px solid #e4e8f0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 28px',
      position: 'sticky' as const,
      top: 0,
      zIndex: 50,
      boxShadow: '0 1px 4px rgba(15,28,58,0.06)',
      boxSizing: 'border-box',
    }}>
      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13.5px' }}>
        <span style={{ color: '#6b7a99', fontWeight: 500 }}>КГИИПИ</span>
        {crumbs.map((crumb, i) => (
          <span key={crumb} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <IconChevronRight size={14} style={{ color: '#c5cfe0' }} />
            <span style={{
              color: i === crumbs.length - 1 ? '#1a2744' : '#6b7a99',
              fontWeight: i === crumbs.length - 1 ? 600 : 400,
            }}>
              {crumb}
            </span>
          </span>
        ))}
      </div>

      {/* Right side */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <TextInput
          placeholder="Поиск..."
          leftSection={<IconSearch size={15} />}
          size="sm"
          radius="xl"
          styles={{
            input: {
              background: '#f4f6fb',
              border: '1px solid #e4e8f0',
              fontSize: '13px',
              width: '200px',
            },
          }}
        />

        {/* Bell */}
        <div style={{ position: 'relative' }}>
          <ActionIcon variant="subtle" size="lg" color="gray" radius="xl">
            <IconBell size={19} />
          </ActionIcon>
          <span style={{
            position: 'absolute',
            top: '2px',
            right: '2px',
            background: '#00c5b5',
            color: '#fff',
            fontSize: '10px',
            fontWeight: 700,
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}>3</span>
        </div>

        {/* User menu */}
        <Menu shadow="md" width={200} position="bottom-end">
          <Menu.Target>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              cursor: 'pointer',
              padding: '6px 10px',
              borderRadius: '10px',
            }}>
              <Avatar size={34} radius="xl" color="teal">АД</Avatar>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#1a2744', lineHeight: '1.2' }}>
                  Администратор
                </span>
                <span style={{ fontSize: '11px', color: '#6b7a99' }}>Суперадмин</span>
              </div>
            </div>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<IconUser size={15} />}>Профиль</Menu.Item>
            <Menu.Item leftSection={<IconSettings size={15} />}>Настройки</Menu.Item>
            <Menu.Divider />
            <Menu.Item leftSection={<IconLogout size={15} />} color="red" onClick={() => { void handleLogout(); }}>Выйти</Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
    </header>
  );
}
