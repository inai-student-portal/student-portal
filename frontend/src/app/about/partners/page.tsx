"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';

import { PartnersTab } from '../../../components/partners/PartnersTab';
import { partnersAPI } from '@/lib/api';

export default function PartnersPage() {
    const { msg } = useLocale();
    const [partners, setPartners] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadPartners();
    }, []);

    async function loadPartners() {
        try {
            setLoading(true);
            const data = await partnersAPI.getPublic();
            setPartners(data);
        } catch (error) {
            console.error('Failed to load partners:', error);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="bg-white py-16 md:py-24 min-h-screen w-full">
            <Container size="lg" className="w-full max-w-[1200px] mx-auto">

                {/* ИСПРАВЛЕННЫЕ ХЛЕБНЫЕ КРОШКИ */}
                <Group gap={8} mb={24}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Партнёрские организации")}
                    </Text>
                </Group>

                {/* Главный заголовок */}
                <Title
                    order={1}
                    className="text-[32px] md:text-[42px] text-[#1A235E] uppercase tracking-wider mb-16"
                    style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
                >
                    {msg("Наши партнеры")}
                </Title>

                <div className="relative pl-8 md:pl-12 mt-[50px]">

                    <div className="relative flex flex-col w-full mb-12">
                        <div className="py-3">
                            <h2 className="text-[#1A235E] font-bold text-[18px] md:text-[22px]">
                                {msg("Партнёрские организации")}
                            </h2>
                        </div>
                    </div>

                    {loading ? (
                        <div className="text-center py-10">
                            <Text c="dimmed">{msg("Загрузка...")}</Text>
                        </div>
                    ) : partners.length === 0 ? (
                        <div className="text-center py-10">
                            <Text c="dimmed">{msg("Нет партнеров для отображения")}</Text>
                        </div>
                    ) : (
                        <div className="w-full animate-fadeIn min-w-0">
                            <PartnersTab data={partners} />
                        </div>
                    )}
                </div>
            </Container>
        </div>
    );
}