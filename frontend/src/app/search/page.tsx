"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Badge, Container, Group, SimpleGrid, Text, Title } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import Link from "next/link";
import { searchAPI, type PublicSearchHit } from "@/lib/api";

// Only public routes verified to exist in Next.js. CMS records are loaded from
// FastAPI, never from the old static newsData/eventsData arrays.
const staticPages: PublicSearchHit[] = [
  { kind: "page", id: -1, title: "Главная", description: "Кыргызско-Германский институт прикладной информатики", link: "/", date: null },
  { kind: "page", id: -2, title: "Контакты", description: "Адрес и контактная информация института", link: "/contacts", date: null },
  { kind: "page", id: -3, title: "О нас", description: "Информация об институте", link: "/about", date: null },
  { kind: "page", id: -4, title: "Руководство", description: "Организационная структура института", link: "/about/organigram", date: null },
  { kind: "page", id: -5, title: "Нормативные документы", description: "Нормативные документы института", link: "/about/documents", date: null },
  { kind: "page", id: -6, title: "Международное сотрудничество", description: "Международные программы и партнёрства", link: "/about/international", date: null },
  { kind: "page", id: -7, title: "Наши партнёры", description: "Организации — партнёры института", link: "/about/partners", date: null },
  { kind: "page", id: -8, title: "Учебные программы", description: "Программы для абитуриентов", link: "/applicants/programs", date: null },
  { kind: "page", id: -9, title: "Правила приёма", description: "Условия поступления", link: "/applicants/rules", date: null },
  { kind: "page", id: -10, title: "Стипендия DAAD", description: "Стипендии и программы обмена", link: "/applicants/daad", date: null },
  { kind: "page", id: -11, title: "Каталог дисциплин", description: "Учебный каталог", link: "/applicants/catalog", date: null },
  { kind: "page", id: -12, title: "Мероприятия", description: "Мероприятия института", link: "/events", date: null },
  { kind: "page", id: -13, title: "Документы для студентов", description: "Документы и формы", link: "/students/documents", date: null },
  { kind: "page", id: -14, title: "Студенческий сенат", description: "Студенческая жизнь", link: "/students/senate", date: null },
  { kind: "page", id: -15, title: "Выпускники", description: "Ассоциация выпускников", link: "/alumni/association", date: null },
];

function SearchResults() {
  const { msg, formatLocale } = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const rawQuery = params.get("q") || "";
  const query = rawQuery.trim();
  const [input, setInput] = useState(rawQuery);
  const [cmsResults, setCmsResults] = useState<PublicSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => setInput(rawQuery), [rawQuery]);

  useEffect(() => {
    const abort = new AbortController();
    setCmsResults([]);
    setError("");
    if (!query) {
      setLoading(false);
      return () => abort.abort();
    }
    if (query.length > 120) {
      setLoading(false);
      setError("Запрос слишком длинный: максимум 120 символов.");
      return () => abort.abort();
    }
    setLoading(true);
    searchAPI.search(query, abort.signal)
      .then(results => {
        if (!abort.signal.aborted) setCmsResults(results);
      })
      .catch(() => {
        if (!abort.signal.aborted) setError("Не удалось загрузить публикации. Попробуйте повторить поиск.");
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [query]);

  const staticResults = useMemo(() => {
    if (!query || query.length > 120) return [];
    const needle = query.toLocaleLowerCase(formatLocale);
    return staticPages.map(item => ({
      ...item, title: msg(item.title), description: msg(item.description),
    })).filter((item, index) =>
      [item.title, item.description, staticPages[index].title, staticPages[index].description]
        .some(text => text.toLocaleLowerCase(formatLocale).includes(needle))
    );
  }, [query, msg, formatLocale]);

  const results = [...cmsResults, ...staticResults];
  const category = (kind: PublicSearchHit["kind"]) =>
    kind === "news" ? msg("Новость") : kind === "event" ? msg("Мероприятие") : msg("Страница сайта");

  return (
    <>
      <Group gap={8} mb={24}>
        <IconSearch size={20} color="#1A235E" />
        <Text c="dimmed" fw={500} size="sm">{msg("Главная / Поиск")}</Text>
      </Group>
      <Title order={1} mb={24} c="#1A235E">{msg("Поиск по сайту")}</Title>
      <form
        className="flex flex-col gap-3 sm:flex-row mb-8"
        onSubmit={event => {
          event.preventDefault();
          router.push(`/search?q=${encodeURIComponent(input.trim())}`);
        }}
      >
        <input
          aria-label={msg("Поиск по сайту")}
          className="w-full rounded-lg border border-gray-300 px-4 py-3"
          placeholder={msg("Новости, мероприятия, страницы...")}
          value={input}
          onChange={event => setInput(event.target.value)}
          maxLength={120}
        />
        <button
          type="submit"
          className="rounded-lg bg-[#1A235E] px-7 py-3 text-white font-semibold"
        >
          {msg("Найти")}
        </button>
      </form>
      {!query && <Text c="dimmed">{msg("Введите запрос, чтобы найти опубликованные материалы и страницы института.")}</Text>}
      {query && !error && (
        <Text c="dimmed" mb={28} role="status">
          {loading ? msg("Поиск опубликованных материалов...") :
            msg("По запросу «{0}» найдено: {1}", query, results.length)}
        </Text>
      )}
      {error && <Text c="red" mb={24} role="alert">{msg(error)}</Text>}
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        {results.map(item => (
          <Link
            key={`${item.kind}-${item.id}`}
            href={item.link}
            className="block rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md"
          >
            <Badge color="indigo" variant="light" mb={14}>{category(item.kind)}</Badge>
            <Title order={3} size="lg" c="#1A235E" mb={10}>{item.title}</Title>
            {item.date && <Text c="dimmed" size="xs" mb={10}>{new Date(item.date).toLocaleDateString(formatLocale)}</Text>}
            <Text c="dimmed" size="sm" lineClamp={3}>
              {item.description || msg("Открыть материал")}
            </Text>
          </Link>
        ))}
      </SimpleGrid>
      {query && !loading && !error && results.length === 0 && (
        <div className="rounded-2xl bg-gray-50 py-14 text-center">
          <Text fw={600}>{msg("Ничего не найдено")}</Text>
          <Text c="dimmed" size="sm">{msg("Попробуйте другой запрос.")}</Text>
        </div>
      )}
    </>
  );
}

export default function SearchPage() {
  const { msg, formatLocale } = useLocale();
  return (
    <main className="min-h-screen bg-white py-12 md:py-20">
      <Container size="lg">
        <Suspense fallback={<Text c="dimmed">{msg("Загрузка поиска...")}</Text>}>
          <SearchResults />
        </Suspense>
      </Container>
    </main>
  );
}
