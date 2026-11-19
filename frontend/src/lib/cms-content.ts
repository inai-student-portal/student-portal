import type { Locale } from "@/lib/i18n";
export const contentLocales = ["ru", "en", "ky", "de"] as const;
export type Translation = { title: string; excerpt: string; content: string };
export type Translations = Partial<Record<Locale, Translation>>;

export function localContent<T extends { title?: string | null; excerpt?: string | null; content?: string | null; translations?: Translations | null }>(source: T, locale: Locale): T {
  const variant = source.translations?.[locale];
  if (!variant?.title?.trim() || !variant.content?.trim()) return source;
  return { ...source, title: variant.title, excerpt: variant.excerpt || source.excerpt,
    content: variant.content || source.content };
}
