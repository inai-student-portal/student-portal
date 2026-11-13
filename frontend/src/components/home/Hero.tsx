"use client";

import Link from "next/link";
import { Container, Title, Text, Button } from "@mantine/core";
import { IconArrowUpRight } from "@tabler/icons-react";
import { useLocale } from "@/components/layout/LocaleProvider";

export function Hero() {
  const { t } = useLocale();
  return (
      <section className="relative min-h-[520px] sm:min-h-[560px] lg:min-h-[600px] w-full mt-3 sm:mt-6">

        {/* 1. Фоновое изображение */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          <picture>
            <source media="(min-width: 768px)" srcSet="/images/hero-desktop.webp" />
            <source srcSet="/images/hero-mobile.webp" />
            {/* Keep the fallback inline so speculative loading cannot fetch a second hero file. */}
            <img
                src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"
                alt={t('heroAlt')}
                width={1923}
                height={780}
                fetchPriority="high"
                className="absolute inset-0 h-full w-full object-cover object-center"
            />
          </picture>
          <div className="absolute inset-0 bg-black/20 md:bg-transparent" />
        </div>

        <Container size="lg" className="relative z-10 min-h-[520px] sm:min-h-[560px] lg:min-h-[600px] flex items-end py-6 sm:py-12">

          {/* 2. Синяя карточка с контентом */}
          <div className="bg-[#1A235E]/[0.97] p-5 sm:p-8 lg:p-12 text-white w-full max-w-[700px] shadow-2xl rounded-sm flex flex-col gap-5 sm:gap-8">

            <Title
                order={1}
                style={{ fontFamily: "'Times New Roman', Times, serif" }}
                className="text-[clamp(1.75rem,5vw,2.35rem)] text-[#FFFFFF] uppercase tracking-wide m-0 leading-tight"
            >
              {t('heroTitle')}
            </Title>

            <Text className="text-sm md:text-base leading-relaxed opacity-90 font-light m-0">
              {t('heroDescription')}
            </Text>

            <Button
                component={Link}
                href="/applicants/programs"
                variant="white"
                color="#1A235E"
                size="lg"
                radius="xs"
                rightSection={<IconArrowUpRight size={24} />}
                justify="space-between"
                className="wrap-button text-[#1A235E] font-bold hover:bg-gray-100 transition-colors w-full sm:w-auto max-w-full"
            >
              {t('allPrograms')}
            </Button>

          </div>
        </Container>
      </section>
  );
}
