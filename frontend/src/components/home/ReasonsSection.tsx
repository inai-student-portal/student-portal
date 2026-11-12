"use client";

import { Container, Title, Text, SimpleGrid, Stack, Box, ActionIcon } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { IconArrowRight } from '@tabler/icons-react';
import { useLocale } from '@/components/layout/LocaleProvider';

const reasons = [
  {
    titleKey: 'reasonDaad',
    descriptionKey: 'reasonDaadText',
    icon: '/icons/daad.svg',
    href: '/applicants/daad',
  },
  {
    titleKey: 'reasonEducation',
    descriptionKey: 'reasonEducationText',
    icon: '/icons/education.svg',
    href: '/applicants/programs',
  },
  {
    titleKey: 'reasonGermany',
    descriptionKey: 'reasonGermanyText',
    icon: '/icons/germany.svg',
    href: '/students/daad',
  },
 ] as const;

export function ReasonsSection() {
  const { t } = useLocale();
  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-white">
      <Container size="lg">
        {/* ВЕРХНЯЯ ЧАСТЬ: Заголовок и миссия */}
        <div className="flex flex-col lg:flex-row justify-between items-start mb-8 sm:mb-12 gap-5 lg:gap-8">
          <Title 
              order={2} 
              style={{ fontFamily: "'Times New Roman', Times, serif" }}
              className="text-[28px] sm:text-[36px] lg:text-[42px] text-[#1A235E] uppercase tracking-wide mb-4">
            {t('reasonsTitle')}
          </Title>
          <Text className="text-gray-400 text-sm max-w-md leading-relaxed md:pt-4">
            {t('reasonsDescription')}
          </Text>
        </div>

        {/* ОСНОВНАЯ КАРТОЧКА */}
        <Box className="bg-[#F8F9FA] rounded-2xl sm:rounded-[40px] p-5 sm:p-10 lg:p-14 shadow-sm">
          <SimpleGrid cols={{ base: 1, md: 3 }} spacing={{ base: 'xl', md: 0 }}>
            {reasons.map((item, index) => (
              <div key={item.titleKey} className="relative flex flex-col items-center text-center px-2 sm:px-6">
                
                {/* Вертикальный разделитель (кроме последнего элемента) */}
                {index < reasons.length - 1 && (
                  <div className="hidden md:block absolute right-0 top-1/2 -translate-y-1/2 w-[1px] h-40 bg-gray-300" />
                )}

                <Stack align="center" gap="xl" className="h-full">
                  {/* Иконка */}
                  <Box className="w-20 h-20 relative">
                    <Image 
                      src={item.icon} 
                      alt={t(item.titleKey)} 
                      fill 
                      className="object-contain"
                    />
                  </Box>

                      <Stack gap="md" className="flex-grow">
                        <Text className="text-[#1A235E] font-bold text-2xl leading-tight">
                          {t(item.titleKey)}
                        </Text>
                        <Text className="text-gray-500 text-sm leading-relaxed px-2">
                          {t(item.descriptionKey)}
                        </Text>
                      </Stack>

                      <Link href={item.href}>
                        <ActionIcon
                            variant="outline"
                            color="teal"
                            size="xl"
                            radius="xl"
                            className="mt-4 border-gray-300 hover:bg-teal-50 transition-colors"
                        >
                          <IconArrowRight size={20} stroke={1.5} className="text-gray-600" />
                        </ActionIcon>
                      </Link>
                    </Stack>

                  </div>
              ))}
            </SimpleGrid>
          </Box>
        </Container>
      </section>
  );
}
