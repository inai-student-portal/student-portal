"use client";

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Container, Title, Text } from '@mantine/core';
import { pagesAPI, getImageUrl } from '@/lib/api';

export default function PublicPageDisplay() {
    const params = useParams();
    const slug = params.slug as string;

    const [page, setPage] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadPage();
    }, [slug]);

    async function loadPage() {
        try {
            setLoading(true);
            setError(null);
            const data = await pagesAPI.getBySlug(slug);
            setPage(data);
        } catch (error: any) {
            console.error('Failed to load page:', error);
            setError('Страница не найдена');
        } finally {
            setLoading(false);
        }
    }

    if (loading) {
        return (
            <main className="bg-white py-16 md:py-24 min-h-screen">
                <Container size="lg" className="max-w-[1200px]">
                    <Text ta="center" c="dimmed" py={40}>Загрузка...</Text>
                </Container>
            </main>
        );
    }

    if (error || !page) {
        return (
            <main className="bg-white py-16 md:py-24 min-h-screen">
                <Container size="lg" className="max-w-[1200px]">
                    <div className="text-center py-20">
                        <Title order={1} className="text-[32px] md:text-[42px] text-[#1A235E] mb-4">
                            404
                        </Title>
                        <Text c="dimmed" size="lg">
                            {error || 'Страница не найдена'}
                        </Text>
                    </div>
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
                                        <p className="whitespace-pre-wrap">{block.content}</p>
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
                                                    <p className="whitespace-pre-wrap">{block.content}</p>
                                                </div>
                                            </>
                                        ) : (
                                            <>
                                                {/* Text on left */}
                                                <div className="prose prose-lg" style={{ color: '#374151', lineHeight: '1.8' }}>
                                                    <p className="whitespace-pre-wrap">{block.content}</p>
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
                    <Text c="dimmed" ta="center" py={40}>Нет содержимого</Text>
                )}

                {/* Metadata */}
                {page.updated_at && (
                    <div className="mt-16 pt-6 border-t border-gray-200">
                        <Text size="sm" c="dimmed">
                            Последнее обновление: {new Date(page.updated_at).toLocaleDateString('ru-RU', {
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
