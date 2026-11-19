"use client";
import { Box, Button, Group, Text, Title } from "@mantine/core";
import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/components/layout/LocaleProvider";
import { getImageUrl } from "@/lib/api";
import { parseApiUtc } from "@/lib/datetime-local";
import { formatCalendarDate } from "@/lib/calendar-dates";
import { calendarLink, mapLink } from "@/lib/event-links";

export type ArticleData = {
  title: string; content: string; cover_image?: string | null; publish_date?: string | null;
  event_date?: string; event_time?: string; location?: string; organizer?: string; organizer_teacher_id?: number | null;
};

export function ArticleContent({ article, kind }: { article: ArticleData; kind: "news" | "event" }) {
  const { msg, formatLocale } = useLocale();
  const isEvent = kind === "event";
  const calendarUrl = isEvent ? calendarLink(article) : null;
  const publication = parseApiUtc(article.publish_date);
  return <>
    {isEvent ? <><Text c="dimmed" size="sm" mb={40}>
      {formatCalendarDate(article.event_date, formatLocale) || msg("Дата не указана")}
      {article.event_time && ` • ${article.event_time}`}
      {article.location && ` • ${article.location}`}
    </Text>
    <Group gap="sm" justify="center" mb="md">
      {article.location && <Button component="a" href={mapLink(article.location)} target="_blank"
        rel="noopener noreferrer" variant="light">{msg("Открыть на карте")}</Button>}
      {calendarUrl && <Button component="a" href={calendarUrl} target="_blank"
        rel="noopener noreferrer" variant="outline">{msg("Добавить в Google Calendar")}</Button>}
    </Group>

    </> : <Text c="dimmed" size="sm" mb={40}>
      {publication?.toLocaleDateString(formatLocale, { timeZone: "Asia/Bishkek" }) || msg("Дата не указана")}
    </Text>}

    {/* Главный заголовок */}
    <Title
      order={1}
      ta="center"
      mb={60}
      className="text-[28px] md:text-[36px] text-[#1A235E] uppercase tracking-wider"
      style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
    >
      {article.title}
    </Title>

    {/* Главное изображение */}
    {article.cover_image && (
      <Box className="relative w-full h-[300px] md:h-[500px] rounded-lg overflow-hidden mb-16 shadow-md">
        <Image
          src={getImageUrl(article.cover_image)}
          alt={article.title}
          fill
          className="object-cover"
          unoptimized
        />
      </Box>
    )}

    {/* Блок "О событии" */}
    <Box className="mb-20">
      <Title
        order={2}
        mb={isEvent ? 30 : 40}
        className="text-[22px] text-[#1A235E] inline-block border-b-2 border-[#1A235E] pb-2"
      >
        {msg(isEvent ? "О событии" : "Подробности")}
      </Title>

      <Box className="flex flex-col gap-5 text-gray-700 leading-relaxed text-[16px] md:text-[17px]">
        <div className="cms-rich" dangerouslySetInnerHTML={{ __html: article.content }} />
      </Box>

      {/* Информация об организаторе */}
      {isEvent && (article.organizer || article.organizer_teacher_id) && (
        <Box mt={30}>
          <Text fw={600} c="#1A235E" mb={8}>{msg("Организатор:")}</Text>
          {article.organizer_teacher_id
            ? <Text component={Link} href={'/about/organigram/' + article.organizer_teacher_id} td="underline">
                {article.organizer || msg("Профиль организатора")}
              </Text>
            : <Text c="dimmed">{article.organizer}</Text>}
        </Box>
      )}
    </Box>
  </>;
}
