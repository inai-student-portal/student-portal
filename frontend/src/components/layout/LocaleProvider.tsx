"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { locales, translate, type Locale, type TranslationKey } from '@/lib/i18n';

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);
const STORAGE_KEY = 'inai-public-language';

export function LocaleProvider({ children }: { children: ReactNode }) {
  // The same initial locale is rendered on the server and client to avoid
  // hydration mismatches. The saved preference is applied after hydration.
  const [locale, setLocale] = useState<Locale>('ru');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && locales.includes(saved as Locale)) setLocale(saved as Locale);
    } catch {
      // Private browsing can make localStorage unavailable.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Language selection still works for the current session.
    }
  }, [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({ locale, setLocale, t: key => translate(locale, key) }),
    [locale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used inside LocaleProvider');
  return context;
}
