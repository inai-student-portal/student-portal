"use client";

import { localContent } from "@/lib/cms-content";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Grid, Button } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, notFound } from 'next/navigation';
import { newsAPI, getImageUrl } from '@/lib/api';

export default function NewsDetailsPage() {
  const { locale, msg, formatLocale } = useLocale();
  const params = useParams();
  const currentId = params?.id;

  const [original, setNewsItem] = useState<any>(null);
  const [relatedNews, setRelatedNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    if (currentId) {
      loadNewsData();
    }
  }, [currentId]);

  async function loadNewsData() {
    setLoading(true);
    setLoadError(false);
    setNotFoundError(false);
    setRelatedNews([]);
    try {
      const record = await newsAPI.getByIdPublic(Number(currentId));
      setNewsItem(record);
      // Related cards are optional: their failure must never hide a valid article.
      try {
        setRelatedNews(await newsAPI.getRelated(Number(currentId)));
      } catch (relatedError) {
        console.warn("Related news is temporarily unavailable:", relatedError);
      }
    } catch (error) {
      console.error("Failed to load news:", error);
      setNewsItem(null);
      if (error instanceof Error && error.message.includes("HTTP 404")) {
        setNotFoundError(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  const newsItem = original ? localContent(original, locale) : null;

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
        <Text role="alert" c="red" mb="md">{msg("Не удалось загрузить новость. Проверьте подключение и попробуйте снова.")}</Text>
        <Button onClick={() => void loadNewsData()}>{msg("Повторить загрузку")}</Button>
      </Container>
    );
  }

  // Если новость не найдена, показываем 404
  if (notFoundError || !newsItem) {
    return notFound();
  }

  return (
    <div className="bg-white py-12 md:py-20 min-h-screen">
      <Container size="lg" className="max-w-[1000px] mx-auto">

        {/* Хлебные крошки */}
        <Group gap={8} mb={12}>
          <Text
            component={Link}
            href="/#news"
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
            href="/events?tab=news"
            c="dimmed"
            fw={500}
            size="sm"
            tt="uppercase"
            style={{ letterSpacing: '1px', textDecoration: 'none' }}
            className="hover:text-[#1A235E] transition-colors"
          >
            {msg("Новости")}
          </Text>
        </Group>

        <Text c="dimmed" size="sm" mb={40}>
          {newsItem.publish_date ? new Date(newsItem.publish_date).toLocaleDateString(formatLocale) : msg("Дата не указана")}
        </Text>

        {/* Главный заголовок */}
        <Title
          order={1}
          ta="center"
          mb={60}
          className="text-[28px] md:text-[36px] text-[#1A235E] uppercase tracking-wider"
          style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
        >
          {newsItem.title}
        </Title>

        {/* Главное изображение */}
        {newsItem.cover_image && (
          <Box className="relative w-full h-[300px] md:h-[500px] rounded-lg overflow-hidden mb-16 shadow-md">
            <Image
              src={getImageUrl(newsItem.cover_image)}
              alt={newsItem.title}
              fill
              className="object-cover"
              unoptimized
            />
          </Box>
        )}

        {/* Блок "Подробности" */}
        <Box className="mb-20">
          <Title
            order={2}
            mb={40}
            className="text-[22px] text-[#1A235E] inline-block border-b-2 border-[#1A235E] pb-2"
          >
            {msg("Подробности")}
          </Title>

          <Box className="flex flex-col gap-5 text-gray-700 leading-relaxed text-[16px] md:text-[17px]">
            <div className="cms-rich" dangerouslySetInnerHTML={{ __html: newsItem.content }} />
          </Box>
        </Box>

        {/* Блок "Читайте также" */}
        {relatedNews.length > 0 && (
          <Box>
            <Title order={3} mb={50} className="text-[24px] text-[#2E2E2E]">
              {msg("Читайте также:")}
            </Title>

            <Grid gutter={40}>
              {relatedNews.map(item => localContent(item, locale)).map((related: any) => (
                <Grid.Col key={related.id} span={{ base: 12, md: 6 }}>
                  <Box
                    component={Link}
                    href={`/news/${related.id}`}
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
                      {related.publish_date && (
                        <Text c="dimmed" size="13px" fw={600} mb={8} tt="uppercase">
                          {new Date(related.publish_date).toLocaleDateString(formatLocale)}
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
                        {related.excerpt || (related.content ? related.content.slice(0, 150) : '')}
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