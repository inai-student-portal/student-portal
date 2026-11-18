"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Button, Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import { inaiSources } from "@/data/inaiSources";

export default function DaadScholarshipsPage() {
    const { msg } = useLocale();
    return (
        <section className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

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

                <Text c="dimmed" mb="lg" maw={780}>
                    {msg("Этот раздел для студентов INAI, которые хотят продолжить обучение в университете-партнёре WHZ в Цвиккау. Условия отбора и параметры финансирования проверяйте по объявлению для своего набора.")}
                </Text>
                <Group>
                    <Button component="a" href={inaiSources.daad.zwickau} target="_blank" rel="noopener noreferrer"
                        color="#1A235E" variant="outline" className="wrap-button">
                        {msg("Открыть на сайте INAI")}
                    </Button>
                    <Button component="a" href="/about/international" color="#1A235E" variant="subtle" className="wrap-button">
                        {msg("Международное сотрудничество")}
                    </Button>
                </Group>
            </Container>
        </section>
    );
}