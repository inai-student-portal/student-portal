"use client";

import { useEffect, useState } from 'react';
import { Container } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { IconArrowRight } from '@tabler/icons-react';
import { newsAPI, getImageUrl } from '@/lib/api';
import { localContent, type Translations } from "@/lib/cms-content";
import { useLocale } from '@/components/layout/LocaleProvider';

type NewsItem = {
  translations?: Translations;
  id: number; title: string; excerpt?: string | null; content?: string | null;
  cover_image?: string | null; publish_date?: string | null;
};

export function NewsAndEvents() {
  const { locale, t } = useLocale();
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    newsAPI.getPublicList({ limit: 4 })
      .then((data: unknown) => {
        if (active) setNews(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) { setNews([]); setError(true); }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <section id="news" className="relative bg-[#111A50] py-12 sm:py-16 lg:py-24 overflow-hidden">
      <div aria-hidden="true" className="absolute inset-0 opacity-20 pointer-events-none">
        <Image src="/images/news-bg.svg" alt="" fill className="object-cover" />
      </div>
      <Container size="lg" className="relative z-10">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-12">
          <h2 className="text-[clamp(2rem,5vw,3.5rem)] font-extrabold text-white leading-tight">{t('news')}</h2>
          <Link href="/events?tab=news" className="inline-flex items-center gap-2 rounded-md border border-white/50 px-5 py-3 text-white font-semibold hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            {t('allNews')} <IconArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <p role="status" className="py-12 text-center text-white/80">{t('loadingNews')}</p>
        ) : error ? (
          <p role="alert" className="py-12 text-center text-white/80">{t('errorNews')}</p>
        ) : news.length === 0 ? (
          <p role="status" className="rounded-xl border border-white/20 bg-white/10 px-5 py-12 text-center text-white/90">
            {t('emptyNews')}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {news.map(item => localContent(item, locale)).map(item => (
              <Link key={item.id} href={`/news/${item.id}`}
                className="min-w-0 no-underline bg-white rounded-xl overflow-hidden shadow-xl flex flex-col transition-transform duration-200 hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-teal-300">
                <div className="relative h-44 w-full bg-slate-100">
                  {item.cover_image ? (
                    <Image src={getImageUrl(item.cover_image)} alt={item.title} fill unoptimized className="object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">{t('noImage')}</div>
                  )}
                </div>
                <div className="p-5 flex flex-col grow">
                  {item.publish_date && (
                    <time className="text-xs text-slate-500 mb-3">
                      {new Date(item.publish_date).toLocaleDateString(locale === 'ky' ? 'ky-KG' : locale)}
                    </time>
                  )}
                  <h3 className="font-bold text-[#1A235E] text-base leading-snug line-clamp-3 mb-3">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-3 mb-5">
                    {item.excerpt || item.content?.slice(0, 150) || ''}
                  </p>
                  <span className="inline-flex items-center gap-2 mt-auto font-semibold text-sm text-[#1A235E]">
                    {t('more')} <IconArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </section>
  );
}
