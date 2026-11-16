"use client";

import { inaiSources } from "@/data/inaiSources";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';

import { bachelorsDocs, mastersDocs, GraduateDoc } from '@/data/graduatesDocsData';
import { DocsList } from '@/components/graduates/DocsList';

const menuTabs = [
  'Выпускникам 4-курса',
  'Выпускникам магистратуры'
];

function GraduatesContent() {
  const { msg } = useLocale();
  const searchParams = useSearchParams();
  const router = useRouter();

  // По умолчанию открываем первый таб
  const [activeTab, setActiveTab] = useState('Выпускникам 4-курса');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'master') {
      setActiveTab('Выпускникам магистратуры');
    } else if (tabParam === 'bachelor') {
      setActiveTab('Выпускникам 4-курса');
    }
  }, [searchParams]);

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    const param = tab === 'Выпускникам магистратуры' ? 'master' : 'bachelor';
    // ИСПРАВЛЕНО: Теперь пушит на правильный физический роут /students/seniors
    router.push(`/students/seniors?tab=${param}`, { scroll: false });
  };

  const currentDocs: GraduateDoc[] = activeTab === 'Выпускникам 4-курса' ? bachelorsDocs : mastersDocs;
  const currentTitle = activeTab === 'Выпускникам 4-курса' ? msg("ВЫПУСКНИКАМ 4-КУРСА") : msg("ВЫПУСКНИКАМ МАГИСТРАТУРЫ");

  return (
    <div className="bg-white py-16 md:py-24 min-h-screen w-full">
      <Container size="lg" className="w-full max-w-[1200px] mx-auto">

        {/* Хлебные крошки */}
        <Group gap={8} mb={24}>
          <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Выпускникам /") + " "}{msg(activeTab)}
          </Text>
        </Group>

        {/* Главный заголовок страницы */}
        <Title
          order={1}
          style={{ fontFamily: "'Times New Roman', Times, serif", marginBottom: '80px' }}
          className="text-[32px] md:text-[42px] text-[#1A235E] uppercase tracking-wider mb-20"
        >
          {msg(currentTitle)}
        </Title>

        {/* ЖЕСТКАЯ СЕТКА GRID НА 12 КОЛОНОК */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 w-full items-start">

          {/* ЛЕВАЯ ЧАСТЬ */}
          <div className="md:col-span-4 lg:col-span-3 w-full border-l-[3px] border-gray-100">
            <div className="flex flex-col w-full">
              {menuTabs.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <button
                    key={tab}
                    onClick={() => handleTabChange(tab)}
                    className={`w-full flex text-left py-4 pl-6 -ml-[3px] border-l-[3px] outline-none bg-transparent transition-colors ${isActive
                      ? 'border-[#1A235E] text-[#1A235E] font-bold text-[15px]'
                      : 'border-transparent text-gray-500 hover:text-[#1A235E] text-[15px]'
                    }`}
                  >
                    {msg(tab)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ПРАВАЯ ЧАСТЬ */}
          <div className="md:col-span-8 lg:col-span-9 w-full min-w-0 overflow-hidden">
            <Text size="sm" mb="md">
              <a className="underline text-[#1A235E]"
                href={inaiSources.graduatingStudents + (activeTab === 'Выпускникам магистратуры' ? '#p2' : '#p1')}
                target="_blank" rel="noopener noreferrer">{msg("Открыть на сайте INAI")}</a>
            </Text>
            <div className="animate-fadeIn" key={activeTab}>
              <DocsList docs={currentDocs} />
            </div>
          </div>

        </div>
      </Container>
    </div>
  );
}

export default function GraduatesInfoPage() {
  const { msg } = useLocale();
  return (
    <Suspense fallback={<div className="py-20 text-center">{msg("Загрузка...")}</div>}>
      <GraduatesContent />
    </Suspense>
  );
}
