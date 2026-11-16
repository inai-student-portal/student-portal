"use client";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { useLocale } from "@/components/layout/LocaleProvider";
import { Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import { daadScholarshipData } from '../../../data/scholarshipsData';
import { ScholarshipContent } from '../../../components/students/ScholarshipContent';

export default function DaadScholarshipsPage() {
    const { msg } = useLocale();
    return (
        <section className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

              <OriginalLanguageNotice />
                {/* Хлебные крошки */}
                <Group gap={8} mb={20}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Студентам / ДААД стипендии")}
                    </Text>
                </Group>

                <Title
                    order={1}
                    className="text-[32px] md:text-[42px] uppercase tracking-wider mb-16"
                    style={{
                        fontFamily: "Georgia, 'Times New Roman', Times, serif",
                        color: "#1A235E"
                    }}
                >
                    {msg("ДААД стипендии (германская служба академических обменов)")}
                </Title>

                <div className="mt-12">
                    <div className="animate-fadeIn">
                        <ScholarshipContent data={daadScholarshipData} />
                    </div>
                </div>
            </Container>
        </section>
    );
}