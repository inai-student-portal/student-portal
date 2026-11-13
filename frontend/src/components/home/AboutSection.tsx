"use client";

import { Container, Title, Text, Button, Group } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { IconSchool, IconArrowUpRight } from '@tabler/icons-react';
import { useLocale } from '@/components/layout/LocaleProvider';

export function AboutSection() {
  const { t } = useLocale();
  return (
      <section className="py-12 sm:py-16 lg:py-24 bg-white overflow-hidden">
        <Container size="lg">
          <div className="flex flex-col lg:flex-row items-center gap-8 sm:gap-12 lg:gap-16">

            <div className="relative w-full lg:w-1/2 h-[300px] sm:h-[400px] lg:h-[500px]">
              <div className="absolute top-0 left-0 w-[75%] aspect-square overflow-hidden">
                <Image
                    src="/images/home-photo-1.webp"
                    alt="VR Training at INAI"
                    fill
                    className="object-cover"
                />
              </div>
              <div className="absolute bottom-0 right-0 w-[65%] aspect-[4/5] overflow-hidden">
                <Image
                    src="/images/home-photo-2.webp"
                    alt={t('heroAlt')}
                    fill
                    className="object-cover"
                />
              </div>
            </div>

            <div className="w-full lg:w-1/2 flex flex-col">

              <Group gap={10} mb={20}>
                <IconSchool size={28} className="text-[#1A235E]" stroke={1.5} />
                <Text className="text-[#1A235E] font-bold text-sm tracking-wide">
                  {t('aboutEyebrow')}
                </Text>
              </Group>

              <Title
                  order={2}
                  style={{ fontFamily: "'Times New Roman', Times, serif" }}
                  className="text-[28px] sm:text-[36px] lg:text-[42px] text-[#1A235E] uppercase tracking-wide mb-6 sm:mb-10">
                {t('aboutTitle')}
              </Title>

              <div className="relative pl-8 mb-10">
                <div className="absolute left-0 top-1 bottom-1 w-[3px] bg-[#1A235E] rounded-full" />
                <Text className="text-gray-500 text-[16px] md:text-[18px] leading-[1.6]">
                  {t('aboutText')}
                </Text>
              </div>

              <div className="mb-10">
                <Text className="text-[#141A51] font-bold text-2xl mb-1">
                  {t('trustTitle')}
                </Text>
                <Text className="text-gray-500 text-lg">
                  {t('trustText')}
                </Text>
              </div>

              <Button
                  component={Link}
                  href="/about"
                  size="lg"
                  color="#141A51"
                  radius="5px"
                  className="self-start sm:self-end max-w-full px-6 sm:px-12 h-14 shadow-lg transition-transform hover:-translate-y-1"
                  rightSection={<IconArrowUpRight size={22} />}
              >
                {t('readAbout')}
              </Button>

            </div>
          </div>
        </Container>
      </section>
  );
}
