"use client";

import { Button, Container, Group, Title, Text } from '@mantine/core';
import Image from 'next/image';
import Link from 'next/link';
import { inaiSources } from "@/data/inaiSources";
import { useLocale } from "@/components/layout/LocaleProvider";
import { IconSchool } from '@tabler/icons-react';
import { alumniEventsData } from '../../../data/alumniEventsData';

export default function AlumniEventsPage() {
    const { msg } = useLocale();
    const { breadcrumb, title, paragraphs, scholarshipTitle, students, photos } = alumniEventsData;

    const topPhotos = photos.slice(0, 2);
    const bottomPhotos = photos.slice(2, 5);

    return (
        <div className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="md">

                {/* Хлебные крошки */}
                <div className="flex items-center gap-2 mb-8">
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {breadcrumb}
                    </Text>
                </div>

                {/* Заголовок */}
                <Title
                    order={1}
                    mb={40}
                    style={{ fontFamily: "'Times New Roman', Times, serif" }}
                    className="text-[32px] md:text-[42px] text-[#1A235E] uppercase leading-tight tracking-wide"
                >
                    {title}
                </Title>

                <Text c="dimmed" mb="md">{msg("Архив материалов Ассоциации выпускников. Актуальные мероприятия публикуются в общем календаре портала.")}</Text>
                <Group mb="xl">
                    <Button component={Link} href="/events" variant="outline" color="#1A235E" className="wrap-button">
                        {msg("Мероприятия института")}
                    </Button>
                    <Button component="a" href={inaiSources.alumniEvents} target="_blank" rel="noopener noreferrer"
                        variant="subtle" color="#1A235E" className="wrap-button">{msg("Открыть на сайте INAI")}</Button>
                </Group>

                {/* Абзацы */}
                <div className="flex flex-col gap-5 mb-6">
                    {paragraphs.map((p, i) => (
                        <Text key={i} className="text-gray-600 text-[16px] leading-[1.85]">{p}</Text>
                    ))}
                </div>

                {/* Заголовок списка */}
                <Text
                    style={{ marginBottom: '28px' }}
                    className="font-bold text-gray-800 text-[16px] mb-6"
                >
                    {scholarshipTitle}
                </Text>

                {/* Список студентов */}
                <ol className={`flex flex-col gap-2 pl-1${photos.length > 0 ? ' mb-10' : ''}`}>
                    {students.map((s, i) => (
                        <li key={i} className="flex items-baseline gap-2 text-gray-600 text-[15px]">
                            <span className="text-gray-400 w-5 shrink-0">{i + 1}.</span>
                            <span className="min-w-[220px]">{s.name}</span>
                            <span className="text-gray-400">{s.group}</span>
                        </li>
                    ))}
                </ol>

                {photos.length > 0 && (
                    <div className="flex flex-col gap-4">
                        <div className="grid grid-cols-2 gap-4">
                            {topPhotos.map(photo => (
                                <div
                                    key={photo.src}
                                    className="relative h-[260px] md:h-[340px] rounded-2xl overflow-hidden bg-gray-100"
                                >
                                    <Image src={photo.src} alt={photo.alt} fill className="object-cover" />
                                </div>
                            ))}
                        </div>
                        {bottomPhotos.length > 0 && (
                            <div className="grid grid-cols-3 gap-4">
                                {bottomPhotos.map(photo => (
                                    <div
                                        key={photo.src}
                                        className="relative h-[200px] md:h-[260px] rounded-2xl overflow-hidden bg-gray-100"
                                    >
                                        <Image src={photo.src} alt={photo.alt} fill className="object-cover" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

            </Container>
        </div>
    );
}
