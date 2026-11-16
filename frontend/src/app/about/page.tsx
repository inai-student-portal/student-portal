"use client";

import { inaiSources } from "@/data/inaiSources";
import { useLocale } from "@/components/layout/LocaleProvider";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { Container, Title, Text } from '@mantine/core';
import Image from 'next/image';
import { IconSchool } from '@tabler/icons-react';
import { aboutData } from '../../data/aboutData';

export default function AboutPage() {
  const { msg } = useLocale();
  return (
      <div className="bg-white py-16 md:py-24">
        <Container size="md">

          <OriginalLanguageNotice />
          <div className="flex items-center gap-2 mb-8">
            <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
            <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
              {aboutData.breadcrumb}
            </Text>
          </div>

          {/* Заголовок */}
          <Title
              order={1}
              mb={40}
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
              className="text-[32px] md:text-[42px] text-[#1A235E] uppercase leading-tight tracking-wide"
          >
            {aboutData.title}
          </Title>

          <Text size="sm" mb="lg">
            <a className="underline text-[#1A235E]" href={inaiSources.about} target="_blank" rel="noopener noreferrer">
              {msg("Открыть на сайте INAI")}
            </a>
          </Text>
          {/* Акцентный блок с синей линией  */}
          <div className="relative pl-6 mb-14">
            <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#1A235E] rounded-full" />
            <Text className="text-gray-500 text-[17px] leading-[1.8]">
              {aboutData.accentText}
            </Text>
          </div>

          {/* Абзацы */}
          <div className="flex flex-col gap-6 mb-12">
            {aboutData.paragraphs.map((p, i) => (
                <Text key={i} className="text-gray-600 text-[16px] leading-[1.85]">{p}</Text>
            ))}
          </div>

          {/* Блок программ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-12 p-10 bg-[#F8F9FA] rounded-2xl">
            <div className="sm:pl-6">
              <Text className="font-bold text-[#1A235E] text-[13px] uppercase tracking-wider mb-6">
                {aboutData.programs.bachelor.label}
              </Text>
              <div className="flex flex-col gap-3">
                {aboutData.programs.bachelor.items.map((item, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-[7px] w-[5px] h-[5px] rounded-full bg-[#1A235E] shrink-0" />
                      <Text className="text-gray-600 text-[14px] leading-[1.6]">{item}</Text>
                    </div>
                ))}
              </div>
            </div>
            <div className="sm:pl-6">
              <Text className="font-bold text-[#1A235E] text-[13px] uppercase tracking-wider mb-6">
                {aboutData.programs.master.label}
              </Text>
              <div className="flex flex-col gap-3">
                {aboutData.programs.master.items.map((item, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-[7px] w-[5px] h-[5px] rounded-full bg-[#1A235E] shrink-0" />
                      <Text className="text-gray-600 text-[14px] leading-[1.6]">{item}</Text>
                    </div>
                ))}
              </div>
            </div>
          </div>

          {/* Абзацы после списков */}
          <div className="flex flex-col gap-6 mb-20">
            {aboutData.paragraphsAfter.map((p, i) => (
                <Text key={i} className="text-gray-600 text-[16px] leading-[1.85]">{p}</Text>
            ))}
          </div>

          {/* Галерея */}
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aboutData.gallery.filter(g => !g.wide).map((img, i) => (
                  <div key={i} className="relative h-[300px] md:h-[420px] rounded-2xl overflow-hidden bg-gray-100">
                    <Image
                        src={img.src}
                        alt={img.alt}
                        fill
                        className="object-cover hover:scale-105 transition-transform duration-700"
                    />
                  </div>
              ))}
            </div>
            {aboutData.gallery.filter(g => g.wide).map((img, i) => (
                <div key={i} className="relative h-[380px] md:h-[560px] w-full rounded-2xl overflow-hidden bg-gray-100">
                  <Image
                      src={img.src}
                      alt={img.alt}
                      fill
                      className="object-cover object-top hover:scale-105 transition-transform duration-700"
                  />
                </div>
            ))}
          </div>

        </Container>
      </div>
  );
}
