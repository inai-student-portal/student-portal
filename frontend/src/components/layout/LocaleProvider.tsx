"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isLocale, localeCookie, translate, type Locale, type TranslationKey } from '@/lib/i18n';
import { formatLocale, uiMessage, type UiMessage } from '@/lib/ui-messages';

type LocaleContextValue = {
  locale: Locale;
  formatLocale: string;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
  msg: UiMessage;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);
const legacyStorageKey = 'inai-public-language';

export function LocaleProvider({ children, initialLocale }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale ?? 'ru');

  // Retain choices made before the public-only switcher moved to the root layout.
  useEffect(() => {
    if (initialLocale) return;
    try {
      const saved = window.localStorage.getItem(legacyStorageKey);
      if (isLocale(saved)) setLocale(saved);
    } catch {
      // The site remains usable without browser storage.
    }
  }, [initialLocale]);

  useEffect(() => {
    document.documentElement.lang = locale;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = localeCookie + '=' + locale + '; Path=/; Max-Age=31536000; SameSite=Lax' + secure;
    try {
      window.localStorage.setItem(legacyStorageKey, locale);
    } catch {
      // Language selection still works when localStorage is unavailable.
    }
  }, [locale]);

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    formatLocale: formatLocale(locale),
    setLocale,
    t: key => translate(locale, key),
    msg: (source, ...args) => uiMessage(locale, source, ...args),
  }), [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used inside LocaleProvider');
  return context;
}
