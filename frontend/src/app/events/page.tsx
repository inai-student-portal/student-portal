"use client";

import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, SimpleGrid, TextInput, Pagination, UnstyledButton } from '@mantine/core';
import { IconSchool, IconSearch } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { newsAPI, eventsAPI, getImageUrl } from '@/lib/api';

export default function EventsPage() {
  const [activeMainTab, setActiveMainTab] = useState<'Мероприятия' | 'Новости'>('Мероприятия');
  const [activeCategory, setActiveCategory] = useState<string>('Все');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activePage, setPage] = useState<number>(1);
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const pageSize = 10;

  // ПРОВЕРКА ПАРАМЕТРА ИЗ URL ПРИ ЗАГРУЗКЕ
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('tab') === 'news') {
      setActiveMainTab('Новости');
    }
  }, []);

  // Загрузка данных при изменении вкладки
  useEffect(() => {
    loadData();
  }, [activeMainTab]);

  // Changing the visible result set must not leave the visitor on an empty
  // page from the previous filter.
  useEffect(() => {
    setPage(1);
  }, [activeMainTab, activeCategory, searchQuery]);

  async function loadData() {
    try {
      setLoading(true);
      setLoadError(false);
      if (activeMainTab === 'Мероприятия') {
        const events = await eventsAPI.getPublicList({ limit: 50 });
        setData(Array.isArray(events) ? events : []);
      } else {
        const news = await newsAPI.getPublicList({ limit: 50 });
        setData(Array.isArray(news) ? news : []);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
      setData([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  // Обработчик переключения главных вкладок
  const handleMainTabChange = (tab: 'Мероприятия' | 'Новости') => {
    setActiveMainTab(tab);
    setActiveCategory('Все');
    setSearchQuery('');
  };

  // Получаем уникальные категории из данных
  const categories = ['Все', ...Array.from(new Set(data.map((item: any) => item.category).filter(Boolean)))];

  // Фильтруем по категории
  const categoryFilteredData = activeCategory === 'Все'
    ? data
    : data.filter((item: any) => item.category === activeCategory);

  // Фильтруем по поиску
  const finalFilteredData = categoryFilteredData.filter((item: any) =>
    item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (item.excerpt && item.excerpt.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const totalPages = Math.ceil(finalFilteredData.length / pageSize);
  const visibleItems = finalFilteredData.slice((activePage - 1) * pageSize, activePage * pageSize);

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">

        <Group gap={8} mb={40}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            Новости/Мероприятие
          </Text>
        </Group>

        <Group gap={40} mb={32} style={{ borderBottom: '2px solid #f1f3f5' }}>
          <UnstyledButton
            onClick={() => handleMainTabChange('Мероприятия')}
            style={{
              paddingBottom: '16px',
              borderBottom: activeMainTab === 'Мероприятия' ? '3px solid #1A235E' : '3px solid transparent',
              marginBottom: '-2px'
            }}
          >
            <Title order={1} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', color: activeMainTab === 'Мероприятия' ? '#1A235E' : '#85BDBF', transition: 'color 0.2s ease' }}>
              Мероприятия
            </Title>
          </UnstyledButton>

          <UnstyledButton
            onClick={() => handleMainTabChange('Новости')}
            style={{
              paddingBottom: '16px',
              borderBottom: activeMainTab === 'Новости' ? '3px solid #1A235E' : '3px solid transparent',
              marginBottom: '-2px'
            }}
          >
            <Title order={1} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', color: activeMainTab === 'Новости' ? '#1A235E' : '#85BDBF', transition: 'color 0.2s ease' }}>
              Новости
            </Title>
          </UnstyledButton>
        </Group>

        <TextInput
          placeholder="Поиск"
          leftSection={<IconSearch size={18} color="#adb5bd" />}
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.currentTarget.value)}
          size="md"
          radius="md"
          mb={32}
          styles={{ input: { backgroundColor: '#f8f9fa', border: 'none', color: '#495057' } }}
        />

        <Group gap={16} mb={40}>
          {categories.map((category: string) => (
            <UnstyledButton
              key={category}
              onClick={() => setActiveCategory(category)}
              style={{
                padding: '10px 24px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 600,
                border: activeCategory === category ? '2px solid #1A235E' : '1px solid #dee2e6',
                backgroundColor: activeCategory === category ? '#1A235E' : 'white',
                color: activeCategory === category ? 'white' : '#495057',
                transition: 'all 0.2s ease'
              }}
            >
              {category}
            </UnstyledButton>
          ))}
        </Group>

        {loading ? (
          <Text ta="center" py={40}>Загрузка...</Text>
        ) : loadError ? (
          <div role="alert" className="py-10 text-center">
            <Text c="red" mb="md">Не удалось загрузить публикации. Проверьте подключение и попробуйте снова.</Text>
            <UnstyledButton
              onClick={() => void loadData()}
              className="rounded-lg border border-[#1A235E] px-5 py-2 text-[#1A235E]"
            >
              Повторить загрузку
            </UnstyledButton>
          </div>
        ) : (
          <>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing={40} mb={60}>
              {visibleItems.map((item: any) => {
                const linkHref = activeMainTab === 'Мероприятия' ? `/events/${item.id}` : `/news/${item.id}`;
                const dateText = activeMainTab === 'Мероприятия'
                  ? (item.event_date ? new Date(item.event_date).toLocaleDateString('ru') : '')
                  : (item.publish_date ? new Date(item.publish_date).toLocaleDateString('ru') : '');

                return (
                  <Box
                    key={item.id}
                    component={Link}
                    href={linkHref}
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
                      cursor: 'pointer'
                    }}
                    className="hover:-translate-y-2 hover:shadow-lg group"
                  >
                    <Box style={{ position: 'relative', width: '100%', height: '260px', overflow: 'hidden' }}>
                      {item.cover_image ? (
                        <Image
                          src={getImageUrl(item.cover_image)}
                          alt={item.title}
                          fill
                          style={{ objectFit: 'cover' }}
                          className="transition-transform duration-500 group-hover:scale-105"
                          unoptimized
                        />
                      ) : (
                        <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                          <Text size="sm" c="dimmed">Нет изображения</Text>
                        </div>
                      )}
                    </Box>
                    <Box p={32} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                      {dateText && (
                        <Text c="dimmed" size="13px" fw={600} mb={8} tt="uppercase">{dateText}</Text>
                      )}
                      <Title
                        order={3}
                        c="#1A235E"
                        size="20px"
                        mb={16}
                        lh={1.4}
                        className="group-hover:text-[#2A347E] transition-colors"
                      >
                        {item.title}
                      </Title>
                      <Text c="dimmed" size="14px" lh={1.6} style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {item.excerpt || 'Описание отсутствует'}
                      </Text>
                    </Box>
                  </Box>
                );
              })}

              {finalFilteredData.length === 0 && (
                <Text c="dimmed" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0' }}>
                  По вашему запросу ничего не найдено.
                </Text>
              )}
            </SimpleGrid>

            {finalFilteredData.length > 0 && (
              <Box style={{ display: 'flex', justifyContent: 'center' }}>
                <Pagination
                  total={totalPages}
                  value={activePage}
                  onChange={setPage}
                  color="#1A235E"
                  size="lg"
                  radius="md"
                  withEdges={false}
                />
              </Box>
            )}
          </>
        )}
      </Container>
    </div>
  );
}