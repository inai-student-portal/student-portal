"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, SimpleGrid, Button } from '@mantine/core';
import { IconSchool, IconDownload, IconFile, IconCalendar } from '@tabler/icons-react';
import { inaiSources } from "@/data/inaiSources";
import { documentsAPI, getPublicDocumentDownloadUrl } from '@/lib/api';

export default function DefenseSchedulePage() {
    const { msg } = useLocale();
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
        loadDefenseSchedules();
    }, []);

    async function loadDefenseSchedules() {
        try {
            setLoading(true);
            setLoadError(false);
            const data = await documentsAPI.getPublic('schedules-defense');
            setDocuments(data);
        } catch (error) {
            console.error('Failed to load defense schedules:', error);
            setDocuments([]);
            setLoadError(true);
        } finally {
            setLoading(false);
        }
    }

    const formatFileSize = (bytes: number) => {
        if (!bytes) return '';
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    };

    return (
        <section className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

                <Group gap={8} mb={20}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Студентам / График защиты курсовых проектов")}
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
                    {msg("График защиты курсовых проектов")}
                </Title>

                <Button component="a" href={inaiSources.projects} target="_blank" rel="noopener noreferrer"
                    variant="outline" color="#1A235E" mb="lg" className="wrap-button">
                    {msg("Открыть на сайте INAI")}
                </Button>

                {loading ? (
                    <Text ta="center" c="dimmed" py={40}>{msg("Загрузка расписаний...")}</Text>
                ) : loadError ? (
                    <Box role="alert" style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <Text c="red" mb="md">{msg("Не удалось загрузить документы.")}</Text>
                        <Button onClick={() => void loadDefenseSchedules()} variant="outline" color="#1A235E">
                            {msg("Повторить загрузку")}
                        </Button>
                    </Box>
                ) : documents.length === 0 ? (
                    <Box style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <IconCalendar size={64} color="#cbd5e1" stroke={1.5} style={{ margin: '0 auto 20px' }} />
                        <Text c="dimmed" size="lg">{msg("Расписание защиты проектов пока не загружено")}</Text>
                        <Text c="dimmed" size="sm" mt={8}>{msg("Проверьте позже или обратитесь к преподавателю")}</Text>
                    </Box>
                ) : (
                    <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing={30} className="mt-12 animate-fadeIn">
                        {documents.map((doc) => (
                            <Box
                                key={doc.id}
                                style={{
                                    border: '1px solid #e9ecef',
                                    borderRadius: '12px',
                                    padding: '24px',
                                    backgroundColor: 'white',
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                                    transition: 'all 0.3s',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    height: '100%'
                                }}
                                className="hover:shadow-xl hover:-translate-y-1"
                                
                            >
                                <Box mb={16} style={{ display: 'flex', justifyContent: 'center' }}>
                                    <IconFile size={40} color="#1A235E" stroke={1.5} />
                                </Box>

                                <Title order={4} size="16px" c="#1A235E" mb={8} ta="center" lh={1.4}>
                                    {doc.title}
                                </Title>

                                {doc.description && (
                                    <Text size="13px" c="dimmed" mb={12} ta="center" lh={1.5} style={{ flex: 1 }}>
                                        {doc.description}
                                    </Text>
                                )}

                                <Box style={{ borderTop: '1px solid #e9ecef', paddingTop: '12px', marginTop: 'auto' }}>
                                    <Group justify="space-between" gap={8}>
                                        <Text size="11px" c="dimmed">
                                            {formatFileSize(doc.file_size)}
                                        </Text>
                                        <Group gap={4}>
                                            <IconDownload size={12} color="#868e96" />
                                            <Text size="11px" c="dimmed">
                                                {doc.download_count || 0}
                                            </Text>
                                        </Group>
                                    </Group>
                                    {doc.version && (
                                        <Text size="11px" c="dimmed" mt={4}>
                                            {msg("Версия:") + " "}{doc.version}
                                        </Text>
                                    )}
                                </Box>
                                <Button
                                    component="a"
                                    href={getPublicDocumentDownloadUrl(doc) || undefined}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    disabled={!doc.file_path}
                                    fullWidth mt={16} variant="light" color="#1A235E"
                                    leftSection={<IconDownload size={16} />}
                                >
                                    {msg("Скачать документ")}
                                </Button>
                            </Box>
                        ))}
                    </SimpleGrid>
                )}
            </Container>
        </section>
    );
}