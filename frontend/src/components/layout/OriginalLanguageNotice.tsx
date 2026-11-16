"use client";

import { useLocale } from './LocaleProvider';

/** Institutional and user-authored text is shown as supplied, not translated implicitly. */
export function OriginalLanguageNotice() {
  const { locale, msg } = useLocale();
  if (locale === 'ru') return null;
  return <p className="mb-4 text-sm text-slate-600">{msg('Выбранный материал доступен на языке оригинала.')}</p>;
}
