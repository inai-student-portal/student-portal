"use client";
import { Accordion, Stack, Textarea, TextInput } from "@mantine/core";
import { useLocale } from "@/components/layout/LocaleProvider";
import { contentLocales, type Translations, type Translation } from "@/lib/cms-content";

export function TranslationsEditor({ value, onChange }: { value: Translations; onChange: (next: Translations) => void }) {
  const { msg } = useLocale();
  const languages = { ru: "Русский", en: "English", ky: "Кыргызча", de: "Deutsch" };
  return <Accordion variant="contained">
    <Accordion.Item value="languages">
      <Accordion.Control>{msg("Переводы контента")}</Accordion.Control>
      <Accordion.Panel>
        <Accordion variant="separated">
          {contentLocales.map(locale => {
            const entry = value[locale] ?? { title: "", excerpt: "", content: "" };
            const set = (key: keyof Translation, text: string) =>
              onChange({ ...value, [locale]: { ...entry, [key]: text } });
            return <Accordion.Item key={locale} value={locale}>
              <Accordion.Control>{languages[locale]}</Accordion.Control>
              <Accordion.Panel><Stack gap="sm">
                <TextInput label={msg("Заголовок")} value={entry.title} onChange={e => set("title", e.currentTarget.value)} />
                <Textarea label={msg("Краткое описание")} value={entry.excerpt} onChange={e => set("excerpt", e.currentTarget.value)} />
                <Textarea label={msg("Текст")} description={msg("Поддерживается базовый HTML. Без заголовка и текста показывается оригинал.")}
                  value={entry.content} onChange={e => set("content", e.currentTarget.value)} minRows={4} />
              </Stack></Accordion.Panel>
            </Accordion.Item>;
          })}
        </Accordion>
      </Accordion.Panel>
    </Accordion.Item>
  </Accordion>;
}
