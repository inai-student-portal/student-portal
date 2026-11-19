"use client";

import { localContent } from "@/lib/cms-content";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, SimpleGrid, TextInput, Pagination, UnstyledButton, Button } from '@mantine/core';
import { IconSchool, IconSearch } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { newsAPI, eventsAPI, getImageUrl } from '@/lib/api';
import { formatCalendarDate } from '@/lib/calendar-dates';

export default function EventsPage() {
  const { locale, msg, formatLocale } = useLocale();
  const [activeMainTab, setActiveMainTab] = useState<'Мероприятия' | 'Новости'>('Мероприятия');
  const [activeCategory, setActiveCategory] = useState('Все');
  const [period, setPeriod] = useState<'all' | 'upcoming' | 'past'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activePage, setPage] = useState(1);
  const [data, setData] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>(['Все']);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const pageSize = 10;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'news') setActiveMainTab('Новости');
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    // Every query gets its own result. Discard stale responses after tab/filter changes.
    let active = true;
    setLoading(true);
    setLoadError(false);
    const params = {
      skip: (activePage - 1) * pageSize,
      limit: pageSize,
      category: activeCategory,
      search: debouncedSearch,
    };
    const request = activeMainTab === 'Мероприятия'
      ? eventsAPI.getPublicCatalog({ ...params, period })
      : newsAPI.getPublicCatalog(params);
    request.then((result: { items: any[]; total: number; categories: string[] }) => {
      if (!active) return;
      setData(Array.isArray(result.items) ? result.items : []);
      setTotal(result.total);
      setCategories(['Все', ...(Array.isArray(result.categories) ? result.categories.filter(Boolean) : [])]);
    }).catch((error: unknown) => {
      if (!active) return;
      console.error('Failed to load public archive:', error);
      setData([]);
      setTotal(0);
      setLoadError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [activeMainTab, activeCategory, debouncedSearch, activePage, period, retryKey]);

  const loadData = () => setRetryKey(previous => previous + 1);

  const handleMainTabChange = (tab: 'Мероприятия' | 'Новости') => {
    setActiveMainTab(tab);
    setActiveCategory('Все');
    setSearchQuery('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleCategoryChange = (next: string) => {
    setActiveCategory(next);
    setPage(1);
  };

  const handleSearchChange = (next: string) => {
    setSearchQuery(next);
    setPage(1);
  };

  const totalPages = Math.ceil(total / pageSize);
  const visibleItems = data;

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">

        <Group gap={8} mb={40}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Новости/Мероприятие")}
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
              {msg("Мероприятия")}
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
              {msg("Новости")}
            </Title>
          </UnstyledButton>
        </Group>

        {activeMainTab === 'Мероприятия' && (
          <Group gap="sm" mb="lg" wrap="wrap">
            {([
              ['all', msg("Все")],
              ['upcoming', msg("Сегодня и предстоящие")],
              ['past', msg("Прошедшие")],
            ] as const).map(([value, label]) => (
              <Button key={value} variant={period === value ? 'filled' : 'light'} color="#1A235E"
                aria-pressed={period === value} onClick={() => {
                  setPeriod(value);
                  setActiveCategory('Все');
                  setPage(1);
                }}
              >{label}</Button>
            ))}
          </Group>
        )}

        <TextInput
          placeholder={msg("Поиск")}
          leftSection={<IconSearch size={18} color="#adb5bd" />}
          value={searchQuery}
          onChange={(event) => handleSearchChange(event.currentTarget.value)}
          maxLength={120}
          size="md"
          radius="md"
          mb={32}
          styles={{ input: { backgroundColor: '#f8f9fa', border: 'none', color: '#495057' } }}
        />

        <Group gap={16} mb={40}>
          {categories.map((category: string) => (
            <UnstyledButton
              key={category}
              onClick={() => handleCategoryChange(category)}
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
              {msg(category)}
            </UnstyledButton>
          ))}
        </Group>

        {loading ? (
          <Text ta="center" py={40}>{msg("Загрузка...")}</Text>
        ) : loadError ? (
          <div role="alert" className="py-10 text-center">
            <Text c="red" mb="md">{msg("Не удалось загрузить публикации. Проверьте подключение и попробуйте снова.")}</Text>
            <UnstyledButton
              onClick={() => loadData()}
              className="rounded-lg border border-[#1A235E] px-5 py-2 text-[#1A235E]"
            >
              {msg("Повторить загрузку")}
            </UnstyledButton>
          </div>
        ) : (
          <>
            <SimpleGrid cols={{ base: 1, md: 2 }} spacing={40} mb={60}>
              {visibleItems.map(item => localContent(item, locale)).map((item: any) => {
                const linkHref = activeMainTab === 'Мероприятия' ? `/events/${item.id}` : `/news/${item.id}`;
                const dateText = activeMainTab === 'Мероприятия'
                  ? formatCalendarDate(item.event_date, formatLocale)
                  : (item.publish_date ? new Date(item.publish_date).toLocaleDateString(formatLocale) : '');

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
                          <Text size="sm" c="dimmed">{msg("Нет изображения")}</Text>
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
                        {item.excerpt || msg("Описание отсутствует")}
                      </Text>
                    </Box>
                  </Box>
                );
              })}

              {total === 0 && (
                <Text c="dimmed" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px 0' }}>
                  {msg("По вашему запросу ничего не найдено.")}
                </Text>
              )}
            </SimpleGrid>

            {totalPages > 1 && (
              <Box style={{ display: 'flex', justifyContent: 'center' }}>
                <Pagination
              getControlProps={control => ({ 'aria-label': msg(({ first: 'Первая страница', last: 'Последняя страница', next: 'Следующая страница', previous: 'Предыдущая страница' })[control]) })}
              getItemProps={pageNumber => ({ 'aria-label': msg('Страница {0}', pageNumber) })}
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