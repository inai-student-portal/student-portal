import { qaUi } from "./qa-ui";
import en from './messages/en.json';
import ky from './messages/ky.json';
import de from './messages/de.json';
import { type Locale } from './i18n';
import { apiMessageSource } from './api-messages';

const catalogs: Record<Exclude<Locale, 'ru'>, Record<string, string>> = { en, ky, de };

type UiValue = string | number | null | undefined;
export type UiMessage = (source: string, ...values: UiValue[]) => string;

export function uiMessage(locale: Locale, source: string, ...values: UiValue[]): string {
  const status = /^(.*) \(HTTP (\d{3})\)$/.exec(source);
  if (status) return uiMessage(locale, status[1], ...values) + ' (HTTP ' + status[2] + ')';
  const original = apiMessageSource(source);
  const key = original.trim().replace(/\s+/g, ' ');
  const translated = locale === 'ru' ? original : (Object.hasOwn(catalogs[locale], key) ? catalogs[locale][key] : Object.hasOwn(qaUi, key) ? qaUi[key][{en: 0, ky: 1, de: 2}[locale]] : original);
  if (values.length === 0) return translated;
  return translated.replace(/\{(\d+)\}/g, (token, index: string) => {
    const value = values[Number(index)];
    return value == null ? token : String(value);
  });
}

export function formatLocale(locale: Locale): string {
  return { ru: 'ru-RU', en: 'en-GB', ky: 'ky-KG', de: 'de-DE' }[locale];
}
