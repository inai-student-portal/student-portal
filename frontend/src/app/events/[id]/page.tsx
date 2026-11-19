"use client";

import { calendarLink, mapLink } from "@/lib/event-links";
import { localContent } from "@/lib/cms-content";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Button, Grid } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, notFound } from 'next/navigation';
import { eventsAPI, getImageUrl } from '@/lib/api';
import { formatCalendarDate } from '@/lib/calendar-dates';

export default function EventDetailsPage() {
  const { locale, msg, formatLocale } = useLocale();
  const params = useParams();
  const currentId = params?.id;

  const [original, setEvent] = useState<any>(null);
  const [relatedEvents, setRelatedEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    if (currentId) {
      loadEventData();
    }
  }, [currentId]);

  async function loadEventData() {
    setLoading(true);
    setLoadError(false);
    setNotFoundError(false);
    setRelatedEvents([]);
    try {
      const record = await eventsAPI.getByIdPublic(Number(currentId));
      setEvent(record);
      // Related cards are optional: their failure must never hide a valid article.
      try {
        const all = await eventsAPI.getPublicList({ limit: 3 });
        setRelatedEvents(all.filter((item: any) => item.id !== Number(currentId)).slice(0, 2));
      } catch (relatedError) {
        console.warn("Related event is temporarily unavailable:", relatedError);
      }
    } catch (error) {
      console.error("Failed to load event:", error);
      setEvent(null);
      if (error instanceof Error && error.message.includes("HTTP 404")) {
        setNotFoundError(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  const event = original ? localContent(original, locale) : null;

  if (loading) {
    return (
      <div className="bg-white py-12 md:py-20 min-h-screen">
        <Container size="lg">
          <Text ta="center">{msg("Загрузка...")}</Text>
        </Container>
      </div>
    );
  }

  if (loadError) {
    return (
      <Container size="lg" py={80} ta="center">
        <Text role="alert" c="red" mb="md">{msg("Не удалось загрузить мероприятие. Проверьте подключение и попробуйте снова.")}</Text>
        <Button onClick={() => void loadEventData()}>{msg("Повторить загрузку")}</Button>
      </Container>
    );
  }

  // Если мероприятие не найдено, показываем 404
  if (!event) {
    return notFound();
  }

  const calendarUrl = calendarLink(event);
  return (
    <div className="bg-white py-12 md:py-20 min-h-screen">
      <Container size="lg" className="max-w-[1000px] mx-auto">

        {/* Хлебные крошки */}
        <Group gap={8} mb={12}>
          <Text
            component={Link}
            href="/#events"
            c="dimmed"
            fw={500}
            size="sm"
            tt="uppercase"
            style={{ letterSpacing: '1px', textDecoration: 'none' }}
            className="hover:text-[#1A235E] transition-colors"
          >
            {msg("Главная")}
          </Text>
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            /
          </Text>
          <Text
            component={Link}
            href="/events"
            c="dimmed"
            fw={500}
            size="sm"
            tt="uppercase"
            style={{ letterSpacing: '1px', textDecoration: 'none' }}
            className="hover:text-[#1A235E] transition-colors"
          >
            {msg("Мероприятия")}
          </Text>
        </Group>

        <Text c="dimmed" size="sm" mb={40}>
          {formatCalendarDate(event.event_date, formatLocale) || msg("Дата не указана")}
          {event.event_time && ` • ${event.event_time}`}
          {event.location && ` • ${event.location}`}
        </Text>
        <Group gap="sm" justify="center" mb="md">
          {event.location && <Button component="a" href={mapLink(event.location)} target="_blank"
            rel="noopener noreferrer" variant="light">{msg("Открыть на карте")}</Button>}
          {calendarUrl && <Button component="a" href={calendarUrl} target="_blank"
            rel="noopener noreferrer" variant="outline">{msg("Добавить в Google Calendar")}</Button>}
        </Group>

        {/* Главный заголовок */}
        <Title
          order={1}
          ta="center"
          mb={60}
          className="text-[28px] md:text-[36px] text-[#1A235E] uppercase tracking-wider"
          style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
        >
          {event.title}
        </Title>

        {/* Главное изображение */}
        {event.cover_image && (
          <Box className="relative w-full h-[300px] md:h-[500px] rounded-lg overflow-hidden mb-16 shadow-md">
            <Image
              src={getImageUrl(event.cover_image)}
              alt={event.title}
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
            mb={30}
            className="text-[22px] text-[#1A235E] inline-block border-b-2 border-[#1A235E] pb-2"
          >
            {msg("О событии")}
          </Title>

          <Box className="flex flex-col gap-5 text-gray-700 leading-relaxed text-[16px] md:text-[17px]">
            <div className="cms-rich" dangerouslySetInnerHTML={{ __html: event.content }} />
          </Box>

          {/* Информация об организаторе */}
          {(event.organizer || event.organizer_teacher_id) && (
            <Box mt={30}>
              <Text fw={600} c="#1A235E" mb={8}>{msg("Организатор:")}</Text>
              {event.organizer_teacher_id
                ? <Text component={Link} href={'/about/organigram/' + event.organizer_teacher_id} td="underline">
                    {event.organizer || msg("Профиль организатора")}
                  </Text>
                : <Text c="dimmed">{event.organizer}</Text>}
            </Box>
          )}
        </Box>


        {/* Блок "Читайте также" */}
        {relatedEvents.length > 0 && (
          <Box>
            <Title order={3} mb={50} className="text-[24px] text-[#2E2E2E]">
              {msg("Другие мероприятия:")}
            </Title>

            <Grid gutter={40}>
              {relatedEvents.map(item => localContent(item, locale)).map((related: any) => (
                <Grid.Col key={related.id} span={{ base: 12, md: 6 }}>
                  <Box
                    component={Link}
                    href={`/events/${related.id}`}
                    style={{
                      backgroundColor: 'white',
                      borderRadius: '24px',
                      overflow: 'hidden',
                      boxShadow: '0 10px 40px rgba(0,0,0,0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      textDecoration: 'none',
                      color: 'inherit',
                      transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                      cursor: 'pointer',
                      height: '100%'
                    }}
                    className="hover:-translate-y-2 hover:shadow-lg group"
                  >
                    {related.cover_image && (
                      <Box style={{ position: 'relative', width: '100%', height: '260px', overflow: 'hidden' }}>
                        <Image
                          src={getImageUrl(related.cover_image)}
                          alt={related.title}
                          fill
                          style={{ objectFit: 'cover' }}
                          className="transition-transform duration-500 group-hover:scale-105"
                          unoptimized
                        />
                      </Box>
                    )}
                    <Box p={32} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      {related.event_date && (
                        <Text c="dimmed" size="13px" fw={600} mb={8} tt="uppercase">
                          {formatCalendarDate(related.event_date, formatLocale)}
                        </Text>
                      )}
                      <Title
                        order={3}
                        c="#1A235E"
                        size="20px"
                        mb={16}
                        lh={1.4}
                        className="group-hover:text-[#2A347E] transition-colors"
                      >
                        {related.title}
                      </Title>
                      <Text c="dimmed" size="14px" lh={1.6} style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {related.excerpt || msg("Описание отсутствует")}
                      </Text>
                    </Box>
                  </Box>
                </Grid.Col>
              ))}
            </Grid>
          </Box>
        )}

      </Container>
    </div>
  );
}