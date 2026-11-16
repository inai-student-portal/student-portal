"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from 'react';
import { Container, Title, Text, Group, Stack, ActionIcon } from '@mantine/core';
import { IconSchool, IconBrandInstagram, IconBrandYoutube } from '@tabler/icons-react';
import { ContactInfo } from '../../components/contacts/ContactInfo';
import { ContactMap } from '../../components/contacts/ContactMap';
import { settingsAPI } from '@/lib/api';

function safeSocialUrl(value: string | undefined, fallback: string): string | null {
    const candidate = value === undefined ? fallback : value;
    if (!candidate) return null;
    try {
        const parsed = new URL(candidate);
        return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : null;
    } catch {
        return null;
    }
}

export default function ContactsPage() {
    const { msg } = useLocale();
    const [settings, setSettings] = useState<{ contacts?: Record<string, string>; social?: Record<string, string> }>({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    useEffect(() => {
        let active = true;
        settingsAPI.getPublic()
            .then((data) => { if (active) setSettings(data || {}); })
            .catch(() => { if (active) setLoadError(true); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);
    const social = settings.social || {};
    const contacts = settings.contacts || {};
    const address = contacts.contact_address || msg("Улица Анкара, 1/5, 720082");
    const instagram = safeSocialUrl(social.instagram_url, 'https://www.instagram.com/inai.kg?igsh=aTkxbDI4bWRtM204');
    const youtube = safeSocialUrl(social.youtube_url, 'https://youtube.com/@kgfiproject3728?si=zWGQz5UaAXCes_cE');
    return (
        <div className="bg-white py-16 md:py-24 min-h-screen">
            <Container size="lg" className="max-w-[1200px]">

                {/* Хлебные крошки */}
                <Group gap={8} mb={24}>
                    <IconSchool size={20} className="text-[#1A235E]" stroke={1.5} />
                    <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                        {msg("Главная / Контакты")}
                    </Text>
                </Group>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">

                    {/* ЛЕВАЯ ЧАСТЬ (5 колонок) */}
                    <div className="lg:col-span-5">
                        <Title
                            order={1}
                            className="text-[48px] font-serif text-[#1A235E] uppercase"
                            style={{
                                fontFamily: 'Georgia, serif',
                                marginBottom: '30px' // Точный отступ под заголовком
                            }}
                        >
                            {msg("Контакты")}
                        </Title>

                        <Text
                            className="text-gray-600 leading-relaxed"
                            style={{
                                fontSize: '16px',
                                marginBottom: '60px'
                            }}
                        >
                            {msg("Если у вас есть вопросы о поступлении, обучении или сотрудничестве, вы можете связаться с нами любым удобным способом. Сотрудники института готовы предоставить необходимую информацию.")}
                        </Text>

                        <ContactInfo address={address} settings={contacts} loading={loading} loadError={loadError} />

                        {/* Соцсети */}
                        <Stack gap="md" mt={100}>
                            <Text className="text-[#1A235E] font-bold text-lg">
                                {msg("Мы в социальных сетях:")}
                            </Text>
                            <Group gap="lg">
                                

                                

                                {instagram && <ActionIcon
                                    component="a"
                                    href={instagram}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Instagram INAI"
                                    variant="transparent" 
                                    size="xl" 
                                    className="text-pink-600 hover:scale-110 transition-transform"
                                >
                                    <IconBrandInstagram size={35} />
                                </ActionIcon>}

                                {youtube && <ActionIcon
                                    component="a"
                                    href={youtube}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="YouTube INAI"
                                    variant="transparent" 
                                    size="xl" 
                                    className="text-red-600 hover:scale-110 transition-transform"
                                >
                                    <IconBrandYoutube size={35} />
                                </ActionIcon>}
                            </Group>
                        </Stack>
                    </div>

                    <div className="lg:col-span-7 h-full min-h-[500px]">
                        {!loading && <ContactMap address={contacts.contact_address || "Анкара 1/5 Бишкек"} />}
                    </div>

                </div>
            </Container>
        </div>
    );
}