"use client";

import { isLocale, locales, localeLabels } from '@/lib/i18n';
import { useLocale } from './LocaleProvider';

export function LocalePicker() {
  const { locale, setLocale, t } = useLocale();
  return (
    <select aria-label={t('language')} value={locale}
      onChange={event => {
        const next = event.currentTarget.value;
        if (isLocale(next)) setLocale(next);
      }}
      className="max-w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-[#1A235E] focus-visible:ring-2 focus-visible:ring-teal-600">
      {locales.map(item => <option key={item} value={item} lang={item}>{localeLabels[item]}</option>)}
    </select>
  );
}
