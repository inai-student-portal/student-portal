"use client";

import { inaiSources } from "@/data/inaiSources";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import { StudentRatingContent } from '../../../components/students/StudentRatingContent';

export default function StudentRatingPage() {
    const { msg } = useLocale();
    return (
        <section className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

                <Group gap={8} mb={20}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Студентам / Рейтинг студентов")}
                    </Text>
                </Group>

                {/* Заголовок */}
                <Title
                    order={1}
                    className="text-[32px] md:text-[42px] uppercase tracking-wider mb-16"
                    style={{
                        fontFamily: "Georgia, 'Times New Roman', Times, serif",
                        color: "#1A235E"
                    }}
                >
                    {msg("Рейтинг студентов")}
                </Title>

                <Text size="sm" mt="lg" mb="lg">
                  <a className="underline text-[#1A235E]" href={inaiSources.ratingsArchive} target="_blank" rel="noopener noreferrer">
                    {msg("Открыть на сайте INAI")}
                  </a>
                </Text>
                <div className="mt-12">
                    <StudentRatingContent />
                </div>
            </Container>
        </section>
    );
}