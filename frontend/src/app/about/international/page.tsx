"use client";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { Button, Container, Title, Text, Group } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';

import { partnerData } from '../../../data/internationalData';
import { PartnerTab } from '../../../components/international/PartnerTab';
import { inaiSources } from "@/data/inaiSources";

const menuTabs = [
    'Ассоциированный партнер',
    'Проекты ДААД',
    'Партнеры ВУЗы',
    'Проект Erasmus+'
];

export default function InternationalPage() {
    const { msg } = useLocale();
    const [activeTab, setActiveTab] = useState('Ассоциированный партнер');

    return (
        <div className="bg-white py-16 md:py-24 min-h-screen w-full">
            <Container size="lg" className="w-full max-w-[1200px] mx-auto">

              <OriginalLanguageNotice />
                {/* ИСПРАВЛЕННЫЕ ХЛЕБНЫЕ КРОШКИ */}
                <Group gap={8} mb={24}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Международное сотрудничество /") + " "}{msg(activeTab)}
                    </Text>
                </Group>

                <Title
                    order={1}
                    className="text-[32px] md:text-[42px] text-[#1A235E] uppercase tracking-wider mb-16"
                    style={{ fontFamily: "Georgia, 'Times New Roman', Times, serif" }}
                >
                    {msg("Международное сотрудничество")}
                </Title>

                <Button component="a" href={inaiSources.international} target="_blank" rel="noopener noreferrer"
                    color="#1A235E" variant="outline" className="wrap-button">
                    {msg("Открыть на сайте INAI")}
                </Button>

                <div className="relative pl-8 md:pl-12 mt-[50px]">
                    {/* Навигационное меню */}
                    <div className="relative flex flex-col w-full mb-12">
                        {/* Ограниченная серая линия */}
                        <div className="absolute -left-8 md:-left-12 top-0 bottom-0 w-[1px] bg-gray-200" />

                        {menuTabs.map((tab: string) => {
                            const isActive = activeTab === tab;
                            return (
                                <button
                                    key={msg(tab)}
                                    onClick={() => setActiveTab(tab)}
                                    className={`w-fit flex text-left py-3 relative outline-none bg-transparent transition-all ${
                                        isActive
                                            ? 'text-[#1A235E] font-bold text-[18px]'
                                            : 'text-gray-400 hover:text-[#1A235E] text-[18px]'
                                    }`}
                                >
                                    {/* Акцентная синяя линия */}
                                    {isActive && (
                                        <div className="absolute -left-8 md:-left-12 top-0 bottom-0 w-[3px] bg-[#1A235E] z-10" />
                                    )}
                                    {msg(tab)}
                                </button>
                            );
                        })}
                    </div>


                    <div className="w-full animate-fadeIn min-w-0">
                        {activeTab === 'Ассоциированный партнер' && (
                            <PartnerTab data={{ ...partnerData, contractLink: inaiSources.international + "#p1", contractTitle: msg("Открыть на сайте INAI") }} />
                        )}
                        {activeTab === 'Проекты ДААД' && (
                            <Text component="a" href="/students/daad" c="#1A235E" className="underline">
                                {msg("Стипендии DAAD для обучения в WHZ")}
                            </Text>
                        )}
                        {activeTab === 'Партнеры ВУЗы' && (
                            <Group>
                                <Button component="a" href="/about/partners" color="#1A235E" variant="outline" className="wrap-button">
                                    {msg("Партнёрские организации")}
                                </Button>
                                <Button component="a" href={inaiSources.international + "#p3"} target="_blank" rel="noopener noreferrer"
                                    color="#1A235E" variant="subtle" className="wrap-button">{msg("Открыть на сайте INAI")}</Button>
                            </Group>
                        )}
                        {activeTab === 'Проект Erasmus+' && (
                            <>
                                <Text mb="md" maw={800}>{msg("DIGITECH — проект Erasmus+ по цифровизации технологических процессов и модернизации образования.")}</Text>
                                <Button component="a" href={inaiSources.international + "#p4"} target="_blank" rel="noopener noreferrer"
                                    color="#1A235E" variant="outline" className="wrap-button">{msg("Открыть на сайте INAI")}</Button>
                            </>
                        )}
                    </div>
                </div>
            </Container>
        </div>
    );
}