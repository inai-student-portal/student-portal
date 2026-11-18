"use client";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { inaiModuleCatalogs } from "@/data/inaiSources";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useRef } from 'react';
import { Container, Title, Breadcrumbs, Anchor, Select, Text } from '@mantine/core';
import Link from 'next/link';
import { directions, catalogsByDirection, getCourseTitleById } from '@/data/catalogData';

const GraduationCapIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 text-[#1A235E]">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
);

export default function CatalogPage() {
    const { msg } = useLocale();
    const [selectedDirection, setSelectedDirection] = useState<string | null>(directions[0]);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);

    // Создаем ссылку для хранения таймера задержки
    const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Функция для открытия (сбрасывает таймер закрытия, если он был запущен)
    const openDropdown = () => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
        }
        setIsDropdownOpen(true);
    };

    // Функция для закрытия (запускает закрытие с задержкой в 150мс)
    const closeDropdown = () => {
        closeTimeoutRef.current = setTimeout(() => {
            setIsDropdownOpen(false);
        }, 150);
    };

    const currentCatalog = selectedDirection ? catalogsByDirection[selectedDirection] : {};

    const breadcrumbs = [
        <div key="1" className="flex items-center">
            <GraduationCapIcon />
            <Anchor component={Link} href="/applicants/programs" c="dimmed" size="sm" className="no-underline hover:underline text-gray-500 font-medium uppercase" style={{ letterSpacing: '1px' }}>
                {msg("Программы")}
            </Anchor>
        </div>,
        <Text key="2" size="sm" c="dimmed" className="font-medium uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Каталог дисциплин")}
        </Text>,
    ];

    return (
        <main className="min-h-screen bg-white py-16 md:py-24">
            <Container size="md">
                <OriginalLanguageNotice />

                <Breadcrumbs separator="/" mt="xs" mb="xl">
                    {breadcrumbs}
                </Breadcrumbs>

                <Title
                    order={1}
                    mb={40}
                    style={{ fontFamily: "'Times New Roman', Times, serif" }}
                    className="text-[32px] md:text-[42px] text-[#1A235E] uppercase leading-tight tracking-wide"
                >
                    {msg("КАТАЛОГ ДИСЦИПЛИН")}
                </Title>
                <Text c="dimmed" mb="sm">{msg("Это справочный каталог портала. Актуальные планы и модули сверяйте на странице своей программы.")}</Text>
                <Text component={Link} href="/applicants/programs" c="#1A235E" mb="xs" className="underline">
                    {msg("Программы")}
                </Text>
                <Text component="a" href={inaiModuleCatalogs['software-engineering']} target="_blank" rel="noopener noreferrer"
                    c="#1A235E" mb="lg" className="underline">
                    {msg("Официальный каталог дисциплин: Программные технологии")}
                </Text>

                <div
                    className="mb-14 w-full sm:w-[350px]"
                    // Теперь используем наши новые функции с задержкой
                    onMouseEnter={openDropdown}
                    onMouseLeave={closeDropdown}
                >
                    <Select
                        data={directions.map(value => ({ value, label: msg(value) }))}
                        value={selectedDirection}
                        onChange={(val) => {
                            setSelectedDirection(val);
                            setIsDropdownOpen(false);
                        }}
                        dropdownOpened={isDropdownOpen}
                        // offset: 0 убирает физический зазор между кнопкой и списком для дополнительной надежности
                        comboboxProps={{ withinPortal: false, offset: 0 }}
                        variant="unstyled"
                        allowDeselect={false}
                        styles={{
                            input: {
                                textAlign: 'center',
                                paddingLeft: '36px',
                                fontSize: '15px',
                            }
                        }}
                        classNames={{
                            // Убрали mt-2 из dropdown, чтобы список прилегал плотнее к кнопке
                            input: '!bg-[#1A235E] !text-white font-medium !h-[56px] rounded-lg cursor-pointer w-full',
                            dropdown: 'bg-white border border-gray-200 shadow-xl rounded-b-lg p-0',
                            option: 'hover:bg-gray-50 text-[#1A235E] py-4 px-6 !text-[15px] text-center font-medium transition-colors',
                        }}
                        rightSection={
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="20"
                                height="20"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className={`text-white mr-3 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`}
                            >
                                <path d="m6 9 6 6 6-6" />
                            </svg>
                        }
                    />
                </div>

                <div className="flex flex-col gap-10">
                    {currentCatalog && Object.entries(currentCatalog).map(([year, courseIds], index) => (
                        <div key={msg(year)} className="flex flex-col">
                            <Title order={3} className="text-lg font-bold text-gray-500 mb-6 uppercase tracking-wider">
                                {msg(year)}
                            </Title>

                            <div className="flex flex-wrap gap-4 mb-10">
                                {courseIds.map((courseId, idx) => (
                                    <Link
                                        key={`${courseId}-${idx}`}
                                        href={`/applicants/catalog/${courseId}`}
                                        className="border border-gray-300 rounded-md px-5 py-3 text-[14px] text-gray-600 hover:border-[#1A235E] hover:text-[#1A235E] hover:shadow-sm transition-all no-underline font-medium"
                                    >
                                        {getCourseTitleById(courseId)}
                                    </Link>
                                ))}
                            </div>

                            {index !== Object.keys(currentCatalog).length - 1 && (
                                <div className="w-full h-[1px] bg-gray-200"></div>
                            )}
                        </div>
                    ))}

                    {(!currentCatalog || Object.keys(currentCatalog).length === 0) && (
                        <Text className="text-gray-500 italic">{msg("Для данного направления каталог дисциплин пока формируется.")}</Text>
                    )}
                </div>
            </Container>
        </main>
    );
}