"use client";

import { useState, useEffect } from 'react';
import { Container, Title, Text, Group } from '@mantine/core';
import Image from 'next/image';
import { IconArrowRight } from '@tabler/icons-react';
import Link from 'next/link';
import { eventsAPI, getImageUrl } from '@/lib/api';
import { localContent } from "@/lib/cms-content";
import { useLocale } from '@/components/layout/LocaleProvider';

const eventCategories = [
  { value: 'Предстоящие', labelKey: 'upcoming' },
  { value: 'Воркаут', labelKey: 'categoryWorkout' },
  { value: 'Хакатоны', labelKey: 'categoryHackathons' },
  { value: 'Гостевые лекции', labelKey: 'categoryGuestLectures' },
  { value: 'Праздники', labelKey: 'categoryHolidays' },
  { value: 'Конференции', labelKey: 'categoryConferences' },
  { value: 'Дни открытых дверей', labelKey: 'categoryOpenDays' },
  { value: 'Олимпиады', labelKey: 'categoryOlympiads' },
  { value: 'Спорт', labelKey: 'categorySport' },
] as const;

function currentBishkekDate() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Bishkek', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map(part => parts.find(p => p.type === part)?.value).join('-');
}

export function EventsSection() {
  const { locale, t } = useLocale();
  const [activeTab, setActiveTab] = useState<string>('Предстоящие');
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    const params: { limit: number; category?: string; upcoming: boolean } = { limit: 50, upcoming: true };
    if (activeTab !== 'Предстоящие') params.category = activeTab;
    eventsAPI.getPublicList(params)
      .then((data: unknown) => {
        if (!active) return;
        // A running demo can be refreshed without replacing its older backend.
        // Keep the same calendar behavior even if it ignores `upcoming`.
        const today = currentBishkekDate();
        setEvents(Array.isArray(data) ? data
          .filter(event => typeof event.event_date === 'string' && event.event_date >= today)
          .sort((a, b) => a.event_date.localeCompare(b.event_date)
            || (a.event_time || '').localeCompare(b.event_time || '') || a.id - b.id) : []);
      })
      .catch(() => {
        if (active) { setEvents([]); setError(true); }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeTab]);

  return (
    <section id="events" className="py-12 sm:py-16 lg:py-24 bg-[#FAFAFA]">
      <Container size="lg">
        
        {/* ЗАГОЛОВОК СЕКЦИИ */}
        <Title 
          order={2} 
          style={{ marginBottom: '30px' }}
          className="text-[clamp(2rem,5vw,3.25rem)] font-extrabold text-[#1A235E]"
        >
          {t('events')}
        </Title>

        {/* ФИЛЬТРЫ (Вкладки) */}
        <div className="flex flex-wrap gap-2 sm:gap-3 mb-8 sm:mb-12">
          {eventCategories.map((category) => (
            <button
              key={category.value}
              type="button"
              onClick={() => setActiveTab(category.value)}
              aria-pressed={activeTab === category.value}
              className={`px-3 sm:px-5 py-2 rounded-md text-sm font-semibold transition-colors duration-200 border-2 ${
                activeTab === category.value
                  ? 'bg-[#1A235E] text-white border-[#1A235E]'
                  : 'bg-white text-[#1A235E] border-[#1A235E] hover:bg-gray-50'
              }`}
            >
              {t(category.labelKey)}
            </button>
          ))}
        </div>

        {/* СПИСОК КАРТОЧЕК */}
        {loading ? (
          <div className="text-center py-20">
            <Text className="text-gray-500">{t('loadingEvents')}</Text>
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-gray-600">{t('errorEvents')}</p>
        ) : (
          <>
            <div className="flex flex-col gap-6 sm:gap-8">
              {events.map(item => localContent(item, locale)).map((event: any) => (
                <Link
                  href={`/events/${event.id}`}
                  key={event.id}
                  className="bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] overflow-hidden flex flex-col lg:flex-row p-4 sm:p-6 gap-4 sm:gap-8 items-center cursor-pointer group hover:shadow-lg transition-all duration-200"
                >
                  {/* Левая часть: Изображение */}
                  <div className="relative w-full lg:w-[43%] h-[200px] sm:h-[250px] lg:h-[280px] shrink-0 rounded-xl overflow-hidden">
                    {event.cover_image ? (
                      <Image
                        src={getImageUrl(event.cover_image)}
                        alt={event.title}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                        <Text size="sm" c="dimmed">{t('noImage')}</Text>
                      </div>
                    )}
                  </div>

                  {/* Правая часть: Контент */}
                  <div className="w-full min-w-0 lg:w-[57%] flex flex-col justify-center py-2 lg:py-4 lg:pr-4">

                    {/* 1. ЗАГОЛОВОК */}
                    <Title
                      order={3}
                      style={{ marginBottom: '24px' }}
                      className="text-[#1A235E] font-bold text-2xl md:text-[28px] leading-tight group-hover:text-[#2A347E] transition-colors"
                    >
                      {event.title}
                    </Title>

                    {/* 2. ТЕКСТ */}
                    <Text
                      style={{ marginBottom: '40px' }}
                      className="text-gray-400 text-[15px] leading-relaxed line-clamp-4"
                    >
                      {event.excerpt || event.content?.substring(0, 200) + '...'}
                    </Text>

                    {/* 3. КНОПКА-ССЫЛКА */}
                    <Group gap="md" className="w-fit">
                      <div className="w-12 h-12 rounded-full bg-[#333333] flex items-center justify-center text-white group-hover:bg-[#1A235E] transition-colors duration-300">
                        <IconArrowRight size={20} stroke={2} />
                      </div>
                      <Text className="text-[#1A235E] font-bold text-[15px]">
                        {t('more')}
                      </Text>
                    </Group>
                  </div>
                </Link>
              ))}

              {/* Сообщение, если по фильтру ничего не найдено */}
              {events.length === 0 && (
                <Text className="text-gray-500 text-center py-10">
                  {t('emptyEvents')}
                </Text>
              )}
            </div>

            {/* КНОПКА "БОЛЬШЕ МЕРОПРИЯТИЙ" */}
            <div className="mt-12 flex justify-end">
              <Link
                href="/events"
                className="flex items-center gap-3 bg-[#1A235E] text-white px-8 py-3.5 rounded-md text-[15px] font-semibold hover:bg-[#11183b] transition-colors duration-200 shadow-sm"
              >
                {t('seeEvents')}
                <IconArrowRight size={18} stroke={2} />
              </Link>
            </div>
          </>
        )}

      </Container>
    </section>
  );
}
