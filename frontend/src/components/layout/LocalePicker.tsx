"use client";

import { Menu } from '@mantine/core';
import { IconCheck, IconChevronDown, IconWorld } from '@tabler/icons-react';
import { locales, localeLabels } from '@/lib/i18n';
import { useLocale } from './LocaleProvider';

export function LocalePicker({ withinPortal = true, touch = false }: { withinPortal?: boolean; touch?: boolean }) {
  const { locale, setLocale, t } = useLocale();
  return (
    <Menu position="bottom-end" offset={6} width={174} radius="md" shadow="md"
      withinPortal={withinPortal} returnFocus withInitialFocusPlaceholder={false}>
      <Menu.Target>
        <button type="button" aria-label={`${t('language')}, ${localeLabels[locale]}`}
          data-testid="locale-picker"
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[#1A235E] transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007f79] aria-expanded:bg-slate-50 ${touch ? 'h-11' : 'h-9'}`}>
          <IconWorld size={17} stroke={1.7} aria-hidden="true" />
          <span className="text-xs font-semibold tracking-wide">{locale.toUpperCase()}</span>
          <IconChevronDown size={13} stroke={1.8} className="text-slate-500" aria-hidden="true" />
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        {locales.map(item => {
          const active = item === locale;
          return (
            <Menu.Item key={item} lang={item} onClick={() => setLocale(item)}
              aria-current={active ? 'true' : undefined} data-autofocus={active || undefined}
              style={{ minHeight: touch ? 44 : 36, color: '#1A235E', fontWeight: active ? 600 : 400 }}
              rightSection={active && <IconCheck size={16} stroke={2} color="#007f79" aria-hidden="true" />}>
              {localeLabels[item]}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
}
