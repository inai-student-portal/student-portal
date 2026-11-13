'use client';

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { useLocale } from "@/components/layout/LocaleProvider";
import { notFound, useParams } from 'next/navigation';
import Link from 'next/link';
import { Container, Title, Text, Breadcrumbs, Anchor, Button } from '@mantine/core';
import { coursesData } from '@/data/catalogData';

const GraduationCapIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 text-[#1A235E]">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
    </svg>
);

export default function CourseSyllabusPage() {
    const { msg } = useLocale();
    const { courseId } = useParams<{ courseId: string }>();
    const course = coursesData[courseId];

    if (!course) {
        notFound();
    }

    const breadcrumbs = [
        <div key="1" className="flex items-center">
            <GraduationCapIcon />
            <Anchor component={Link} href="/applicants/programs" c="dimmed" size="sm" className="no-underline hover:underline text-gray-500 font-medium uppercase" style={{ letterSpacing: '1px' }}>
                {msg("Программы")}
            </Anchor>
        </div>,
        <Anchor key="2" component={Link} href="/applicants/catalog" c="dimmed" size="sm" className="no-underline hover:underline text-gray-500 font-medium uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Каталог дисциплин")}
        </Anchor>
    ];

    return (
        <main className="min-h-screen bg-white py-16 md:py-24">
            <Container size="md">

              <OriginalLanguageNotice />
                <Breadcrumbs separator="/" mt="xs" mb="xl">
                    {breadcrumbs}
                </Breadcrumbs>

                {/* Заголовок со шрифтом Times New Roman как на AboutPage */}
                <Title
                    order={1}
                    mb={40}
                    style={{ fontFamily: "'Times New Roman', Times, serif" }}
                    className="text-[32px] md:text-[42px] uppercase leading-tight tracking-wide"
                >
                    <span className="text-[#1A235E]">{course.title}</span>{' '}
                    <span className="text-gray-500 text-[24px] md:text-[32px]">{msg("ИНФОРМАЦИЯ О ДИСЦИПЛИНЕ")}</span>
                </Title>

                {/* Описание с акцентной линией (как на AboutPage) */}
                <div className="relative pl-6 mb-14 max-w-4xl">
                    <div className="absolute left-0 top-0 bottom-0 w-[3px] bg-[#1A235E] rounded-full" />
                    <Text className="text-gray-600 text-[16px] leading-[1.85]">
                        {course.isPlaceholder ? msg(course.shortDescription) : course.shortDescription}
                    </Text>
                </div>

                <div role="status" className="mb-12 rounded-lg border border-amber-200 bg-amber-50 p-5">
                    <Text fw={600} c="#6A4D00">{msg("PDF-силлабус пока не опубликован институтом.")}</Text>
                    <Text size="sm" mt="xs" c="dimmed">
                        {msg("Основная информация о дисциплине доступна ниже. Уточнить наличие официального документа можно в институте.")}
                    </Text>
                    <Button component={Link} href="/contacts" mt="md" variant="outline" color="#1A235E">
                        {msg("Контакты института")}
                    </Button>
                </div>

                <div className="max-w-xl mb-16 rounded-lg overflow-hidden border border-gray-200">
                    <table className="w-full text-left border-collapse bg-white">
                        <tbody>
                            <tr className="border-b border-gray-200">
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 w-1/2 text-[15px]">{msg("Кредиты")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.credits ?? msg("Не опубликовано")}</td>
                            </tr>
                            <tr className="border-b border-gray-200">
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Аудиторных часов")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.contactHours ?? msg("Не опубликовано")}</td>
                            </tr>
                            <tr className="border-b border-gray-200">
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Самостоятельно")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.independentHours === null ? msg("Не опубликовано") : msg("{0} ч.", course.independentHours)}</td>
                            </tr>
                            <tr className="border-b border-gray-200">
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Семестры")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.isPlaceholder ? msg(course.semesters) : course.semesters}</td>
                            </tr>
                            <tr className="border-b border-gray-200">
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Язык обучения")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.isPlaceholder ? msg(course.language) : course.language}</td>
                            </tr>
                            {course.finalLevel && (
                                <tr className="border-b border-gray-200">
                                    <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Итоговый уровень")}</td>
                                    <td className="p-4 text-gray-600 text-[15px]">{course.finalLevel}</td>
                                </tr>
                            )}
                            <tr>
                                <td className="p-4 font-bold text-[#1A235E] border-r border-gray-200 text-[15px]">{msg("Форма контроля")}</td>
                                <td className="p-4 text-gray-600 text-[15px]">{course.isPlaceholder ? msg(course.controlForm) : course.controlForm}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div className="mb-16">
                    <Title order={2} className="text-xl font-bold text-[#1A235E] mb-6 uppercase tracking-wider">
                        {msg("О дисциплине")}
                    </Title>
                    <div className="flex flex-col gap-4 text-gray-600 text-[16px] leading-[1.85] max-w-4xl">
                        {course.aboutCourse.map((paragraph, index) => (
                            <p key={index} className="m-0">{course.isPlaceholder ? msg(paragraph) : paragraph}</p>
                        ))}
                    </div>
                </div>

                {course.isPlaceholder ? (
                    <Text size="sm" c="dimmed" mb="lg">
                        {msg("Информация о преподавателе пока не опубликована.")}
                    </Text>
                ) : (
                <div>
                    <Title order={3} className="text-xl font-bold text-[#1A235E] mb-6 uppercase tracking-wider">
                        {msg("Преподаватели")}
                    </Title>

                    <div className="border border-gray-100 shadow-sm rounded-2xl p-6 flex items-center gap-6 max-w-md bg-[#F8F9FA]">
                        <div className="w-24 h-32 bg-gray-200 rounded-lg overflow-hidden flex-shrink-0">
                            {course.instructor.avatarUrl ? (
                                <img src={course.instructor.avatarUrl} alt={course.isPlaceholder ? msg(course.instructor.name) : course.instructor.name} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400 bg-gray-200 text-2xl font-bold">
                                    {course.instructor.name.charAt(0)}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col">
                            <Text fw={700} className="text-[#1A235E] leading-snug mb-2 text-base">
                                {course.isPlaceholder ? msg(course.instructor.name) : course.instructor.name}
                            </Text>
                            <Text className="text-gray-500 mb-4 text-[14px]">
                                {course.instructor.position}
                            </Text>
                            <Text className="text-gray-500 text-[14px]">
                                {course.instructor.email}
                            </Text>
                        </div>
                    </div>
                </div>
                )}

            </Container>
        </main>
    );
}