"use client";

import { ArticleContent } from "@/components/cms/ArticleContent";
import { formatCalendarDate } from "@/lib/calendar-dates";
import { localContent } from "@/lib/cms-content";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Button, Grid } from '@mantine/core';
import { IconArrowRight } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, notFound } from 'next/navigation';
import { eventsAPI, getImageUrl } from '@/lib/api';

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

        <ArticleContent article={event} kind="event" />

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