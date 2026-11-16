"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { Select, Group, Text } from '@mantine/core';
import { IconFileText } from '@tabler/icons-react';
import { studentRatingData } from '../../data/studentRatingData';

export function StudentRatingContent() {
    const { msg } = useLocale();
    // Offer only academic years with real PDF records, not empty future-looking choices.
    const availableYears = Object.keys(studentRatingData).filter(academicYear =>
        Object.values(studentRatingData[academicYear]).some(files => files.length > 0)
    );
    const [year, setYear] = useState<string | null>(availableYears[0] ?? null);
    const [semester, setSemester] = useState<string | null>('Осенняя сессия');

    const currentRatings = year && semester ? studentRatingData[year]?.[semester] || [] : [];

    return (
        <div className="max-w-[900px]">
            <Text mb="md" c="dimmed" role="note">
                {msg("Архив рейтингов за прошлые учебные годы. Здесь доступны только ранее опубликованные PDF-файлы, а не текущий рейтинг студентов. Новые рейтинги будут добавлены после подтверждения институтом.")}
            </Text>
            {/* Секция фильтров на белом фоне */}
            <div className="mb-12">
                <Group align="flex-end" gap="lg">
                    <Select
                        label={msg("Учебный год")}
                        placeholder={msg("Выберите год")}
                        data={availableYears}
                        value={year}
                        onChange={setYear}
                        variant="filled"
                        styles={{
                            input: { backgroundColor: '#F8F9FA', border: 'none' },
                            label: { marginBottom: '8px', color: '#4F4F4F', fontWeight: 500}
                        }}
                        className="flex-1"
                    />
                    <Select
                        label={msg("Семестр")}
                        placeholder={msg("Выберите семестр")}
                        data={['Осенняя сессия', 'Весенняя сессия'].map(value => ({ value, label: msg(value) }))}
                        value={semester}
                        onChange={setSemester}
                        variant="filled"
                        styles={{
                            input: { backgroundColor: '#F8F9FA', border: 'none' },
                            label: { marginBottom: '8px', color: '#4F4F4F', fontWeight: 500 }
                        }}
                        className="flex-1"
                    />
                </Group>
            </div>

            {/* Список файлов  */}
            <div className="flex flex-col gap-4 animate-fadeIn">
                {currentRatings.length > 0 ? (
                    currentRatings.map((item, index) => (
                        <a
                            key={index}
                            href={item.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-4 p-5 rounded-lg border border-gray-100 hover:border-[#1A235E]/30 transition-all hover:bg-gray-50/50 group"
                        >
                            <div className="text-[#1A235E] flex-shrink-0">
                                <IconFileText size={24} stroke={1.5} />
                            </div>
                            <span className="text-[16px] md:text-[18px] font-medium text-[#2E2E2E] group-hover:text-[#1A235E] transition-colors">
                {item.title}
              </span>
                        </a>
                    ))
                ) : (
                    <div className="py-12 text-center text-gray-400 italic border border-dashed border-gray-200 rounded-lg">
                        {msg("Для выбранного периода данные пока не загружены")}
                    </div>
                )}
            </div>
        </div>
    );
}