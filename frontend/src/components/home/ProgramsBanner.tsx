"use client";

import { useEffect, useState } from 'react';
import { Container, Text, Button, Group, SegmentedControl } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { IconSchool, IconArrowUpRight } from '@tabler/icons-react';
import { getImageUrl, programsAPI } from '@/lib/api';
import { useLocale } from '@/components/layout/LocaleProvider';

type PublishedProgram = {
  id: number;
  title: string;
  slug: string;
  image?: string | null;
  category?: string;
  is_active: boolean;
  is_published: boolean;
};

export function ProgramsBanner() {
  const { t, msg } = useLocale();
  const [category, setCategory] = useState("all");
  const [programs, setPrograms] = useState<PublishedProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await programsAPI.getPublic();
        if (!active) return;
        // Fail closed: never show unpublished or archived records even if
        // a misconfigured API accidentally includes them.
        setPrograms((Array.isArray(result) ? result : [])
          .filter((p: PublishedProgram) => p.is_active === true
            && p.is_published === true && !!p.slug && !!p.title));
      } catch (cause) {
        console.error('Failed to load published programs:', cause);
        if (active) {
          setError(true);
          setPrograms([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const visible = programs.filter(p => category === "all" || p.category === category).slice(0, 4);

  return (
    <section className="py-12 sm:py-16 lg:py-24 bg-white" aria-labelledby="home-programs-title">
      <Container size="lg">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16">
          <div className="w-full lg:w-2/5 flex flex-col justify-center">
            <Group gap={8} mb={24}>
              <IconSchool size={24} className="text-gray-700" stroke={1.5} />
              <Text className="text-gray-500 font-medium text-sm tracking-wide">
                {t('academicPrograms')}
              </Text>
            </Group>
            <SegmentedControl aria-label={msg("Уровень обучения")} value={category} onChange={setCategory} data={[
              { value: "all", label: msg("Все") }, { value: "bachelor", label: msg("Бакалавриат") },
              { value: "master", label: msg("Магистратура") },
            ]} className="mb-4 self-start" />
            <div className="mb-10">
              <h2 id="home-programs-title"
                style={{ fontFamily: "'Times New Roman', Times, serif" }}
                className="text-[clamp(2rem,6vw,3.25rem)] font-bold leading-[1.15] text-[#1A235E]">
                <span className="text-[#333333]">{t('programsTitle1')}</span><br />
                <span className="text-[#2B59C3]">{t('programsTitle2')}</span><br />
                {t('programsTitle3')}
              </h2>
            </div>
            <div className="relative pl-7 mb-12">
              <div className="absolute left-0 top-1 bottom-1 w-[3px] bg-[#1A235E]" />
              <Text className="text-gray-500 text-[15px] leading-relaxed">
                {t('programsDescription')}
              </Text>
            </div>
            <Button component={Link} href="/applicants/programs" size="lg"
              color="#141A51" radius="sm"
              className="w-fit px-8 h-14 shadow-md transition-transform hover:-translate-y-1"
              rightSection={<IconArrowUpRight size={20} />}>
              {t('readPrograms')}
            </Button>
          </div>

          <div className="w-full lg:w-3/5 min-h-[240px] lg:min-h-[450px]">
            {loading ? (
              <div role="status" className="flex h-full min-h-[240px] items-center justify-center text-gray-500">
                {t('loadingPrograms')}
              </div>
            ) : error ? (
              <div role="alert" className="flex h-full min-h-[240px] items-center justify-center px-8 text-center text-gray-600">
                {t('errorPrograms')}
              </div>
            ) : visible.length === 0 ? (
              process.env.NODE_ENV !== 'production' ? (
                <div className="flex flex-col gap-3" aria-label={t('previewPrograms')}>
                  <p className="text-xs font-semibold text-amber-700">{t('previewPrograms')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['previewProgram1', 'previewProgram2', 'previewProgram3'] as const).map((key, index) => (
                      <div key={key} className="relative flex items-end min-h-[150px] sm:min-h-[340px] overflow-hidden rounded-lg p-5 text-white"
                        style={{ background: ['linear-gradient(145deg,#152158,#2b59c3)', 'linear-gradient(145deg,#11556f,#1a235e)', 'linear-gradient(145deg,#324270,#187c86)'][index] }}>
                        <span className="text-lg sm:text-base font-bold break-words">{t(key)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div role="status" className="flex min-h-[240px] items-center justify-center px-8 text-center text-gray-600">
                  {t('emptyPrograms')}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 sm:flex sm:h-[380px] lg:h-[500px] gap-3">
                {visible.map((program) => (
                  <Link key={program.id}
                    href={`/applicants/programs/${encodeURIComponent(program.slug)}`}
                    aria-label={program.title}
                    className="relative min-w-0 min-h-[150px] sm:min-h-0 sm:flex-1 group overflow-hidden rounded-lg transition-all duration-300 sm:hover:flex-[1.5] focus-visible:ring-4 focus-visible:ring-[#2B59C3]">
                    {program.image ? (
                      <Image src={getImageUrl(program.image)} alt="" fill unoptimized
                        className="object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#1A235E] to-[#2B59C3]" />
                    )}
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/10" />
                    <p className="absolute inset-x-4 bottom-4 text-left sm:text-center text-white font-semibold text-sm md:text-base sm:[writing-mode:vertical-rl] sm:rotate-180 sm:max-h-[90%] sm:mx-auto overflow-hidden break-words">
                      {program.title}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
