"use client";

import { useEffect, useState } from 'react';
import { Container, Text, Button, Group } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { IconSchool, IconArrowUpRight } from '@tabler/icons-react';
import { getImageUrl, programsAPI } from '@/lib/api';

type PublishedProgram = {
  id: number;
  title: string;
  slug: string;
  image?: string | null;
  is_active: boolean;
  is_published: boolean;
};

export function ProgramsBanner() {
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
            && p.is_published === true && !!p.slug && !!p.title)
          .slice(0, 4));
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

  return (
    <section className="py-24 bg-white" aria-labelledby="home-programs-title">
      <Container size="lg">
        <div className="flex flex-col md:flex-row gap-12 md:gap-20">
          <div className="w-full md:w-2/5 flex flex-col justify-center">
            <Group gap={8} mb={24}>
              <IconSchool size={24} className="text-gray-700" stroke={1.5} />
              <Text className="text-gray-500 font-medium text-sm tracking-wide">
                Учебные программы
              </Text>
            </Group>
            <div className="mb-10">
              <h2 id="home-programs-title"
                style={{ fontFamily: "'Times New Roman', Times, serif" }}
                className="text-[44px] md:text-[52px] font-bold leading-[1.15] text-[#1A235E]">
                <span className="text-[#333333]">Находи свою сферу.</span><br />
                <span className="text-[#2B59C3]">Поступай.</span><br />
                Интегрируйся.
              </h2>
            </div>
            <div className="relative pl-7 mb-12">
              <div className="absolute left-0 top-1 bottom-1 w-[3px] bg-[#1A235E]" />
              <Text className="text-gray-500 text-[15px] leading-relaxed">
                Узнайте об образовательных программах Кыргызско-Германского института
                прикладной информатики и правилах поступления.
              </Text>
            </div>
            <Button component={Link} href="/applicants/programs" size="lg"
              color="#141A51" radius="sm"
              className="w-fit px-8 h-14 shadow-md transition-transform hover:-translate-y-1"
              rightSection={<IconArrowUpRight size={20} />}>
              Узнать больше о программах
            </Button>
          </div>

          <div className="w-full md:w-3/5 min-h-[240px] md:min-h-[500px]">
            {loading ? (
              <div role="status" className="flex h-full min-h-[240px] items-center justify-center text-gray-500">
                Загрузка программ…
              </div>
            ) : error ? (
              <div role="alert" className="flex h-full min-h-[240px] items-center justify-center px-8 text-center text-gray-600">
                Не удалось загрузить опубликованные программы. Попробуйте открыть каталог позже.
              </div>
            ) : programs.length === 0 ? (
              <div role="status" className="flex h-full min-h-[240px] items-center justify-center px-8 text-center text-gray-600">
                Опубликованные программы пока не добавлены.
              </div>
            ) : (
              <div className="flex h-[380px] md:h-[500px] gap-3">
                {programs.map((program) => (
                  <Link key={program.id}
                    href={`/applicants/programs/${encodeURIComponent(program.slug)}`}
                    aria-label={program.title}
                    className="relative min-w-0 flex-1 group overflow-hidden rounded-sm transition-all duration-500 hover:flex-[1.5] focus-visible:ring-4 focus-visible:ring-[#2B59C3]">
                    {program.image ? (
                      <Image src={getImageUrl(program.image)} alt="" fill unoptimized
                        className="object-cover transition-transform duration-700 group-hover:scale-110" />
                    ) : (
                      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-[#1A235E] to-[#2B59C3]" />
                    )}
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/10" />
                    <p className="absolute inset-x-1 bottom-4 text-center text-white font-semibold text-sm md:text-base [writing-mode:vertical-rl] rotate-180 max-h-[90%] mx-auto overflow-hidden">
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
