"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Container, Title, Text } from '@mantine/core';
import { pagesAPI, getImageUrl } from '@/lib/api';

export default function PublicPageDisplay() {
    const { msg, formatLocale } = useLocale();
    const params = useParams();
    const slug = params.slug as string;

    const [page, setPage] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notFoundError, setNotFoundError] = useState(false);

    useEffect(() => {
        loadPage();
    }, [slug]);

    async function loadPage() {
        try {
            setLoading(true);
            setError(null);
            setNotFoundError(false);
            const data = await pagesAPI.getBySlug(slug);
            setPage(data);
        } catch (error: any) {
            console.error('Failed to load page:', error);
            setPage(null);
            const missing = error instanceof Error && error.message.includes('HTTP 404');
            setNotFoundError(missing);
            setError(missing
                ? msg("Страница не найдена") : msg("Не удалось загрузить страницу. Попробуйте позже."));
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <main className="bg-white py-16 md:py-24 min-h-screen">
                <Container size="lg" className="max-w-[1200px]">
                    <Text ta="center" c="dimmed" py={40}>{msg("Загрузка...")}</Text>
                </Container>
            </main>
        );
    }

    if (error || !page) {
        const missing = notFoundError || !error;
        return (
            <main className="bg-white py-16 md:py-24 min-h-screen">
                <Container size="lg" className="max-w-[1200px] text-center">
                    <Title order={1} className="text-[32px] md:text-[42px] text-[#1A235E] mb-4">
                        {missing ? '404' : msg("Страница временно недоступна")}
                    </Title>
                    <Text role="alert" c="dimmed" size="lg">{msg(error ?? "") || msg("Страница не найдена")}</Text>
                    {!missing && (
                        <button type="button" className="mt-6 underline text-[#1A235E]"
                            onClick={() => void loadPage()}>{msg("Повторить загрузку")}</button>
                    )}
                </Container>
            </main>
        );
    }

    return (
        <main className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

                {/* Page Title */}
                <Title
                    order={1}
                    className="text-[32px] md:text-[42px] uppercase tracking-wider mb-12"
                    style={{
                        fontFamily: "Georgia, 'Times New Roman', Times, serif",
                        color: "#1A235E"
                    }}
                >
                    {page.title}
                </Title>

                {/* Content Blocks */}
                {page.content_blocks && page.content_blocks.length > 0 ? (
                    <div className="space-y-12">
                        {page.content_blocks.map((block: any, index: number) => (
                            <div key={index}>
                                {block.type === 'text' && (
                                    <div className="prose prose-lg max-w-none" style={{ color: '#374151', lineHeight: '1.8' }}>
                                        <>{block.format === "html" ? <div className="cms-rich" dangerouslySetInnerHTML={{ __html: block.content }} /> : <p className="whitespace-pre-wrap">{block.content}</p>}</>
                                    </div>
                                )}

                                {block.type === 'image' && block.image_url && (
                                    <div className="flex justify-center">
                                        <img
                                            src={getImageUrl(block.image_url)}
                                            alt=""
                                            className="max-w-full h-auto rounded-xl shadow-lg"
                                        />
                                    </div>
                                )}

                                {block.type === 'text-image' && (
                                    <div className={`grid grid-cols-1 md:grid-cols-2 gap-8 items-center`}>
                                        {block.layout === 'left' ? (
                                            <>
                                                {/* Image on left */}
                                                {block.image_url && (
                                                    <div>
                                                        <img
                                                            src={getImageUrl(block.image_url)}
                                                            alt=""
                                                            className="w-full h-auto rounded-xl shadow-lg"
                                                        />
                                                    </div>
                                                )}
                                                {/* Text on right */}
                                                <div className="prose prose-lg" style={{ color: '#374151', lineHeight: '1.8' }}>
                                                    <>{block.format === "html" ? <div className="cms-rich" dangerouslySetInnerHTML={{ __html: block.content }} /> : <p className="whitespace-pre-wrap">{block.content}</p>}</>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                {/* Text on left */}
                                                <div className="prose prose-lg" style={{ color: '#374151', lineHeight: '1.8' }}>
                                                    <>{block.format === "html" ? <div className="cms-rich" dangerouslySetInnerHTML={{ __html: block.content }} /> : <p className="whitespace-pre-wrap">{block.content}</p>}</>
                                                </div>
                                                {/* Image on right */}
                                                {block.image_url && (
                                                    <div>
                                                        <img
                                                            src={getImageUrl(block.image_url)}
                                                            alt=""
                                                            className="w-full h-auto rounded-xl shadow-lg"
                                                        />
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : page.content ? (
                    // Fallback to legacy content field
                    <div
                        className="prose prose-lg max-w-none"
                        style={{ color: '#374151', lineHeight: '1.8' }}
                        dangerouslySetInnerHTML={{ __html: page.content }}
                    />
                ) : (
                    <Text c="dimmed" ta="center" py={40}>{msg("Нет содержимого")}</Text>
                )}

                {/* Metadata */}
                {page.updated_at && (
                    <div className="mt-16 pt-6 border-t border-gray-200">
                        <Text size="sm" c="dimmed">
                            {msg("Последнее обновление:") + " "}{new Date(page.updated_at).toLocaleDateString(formatLocale, {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            })}
                        </Text>
                    </div>
                )}
            </Container>
        </main>
    );
}
