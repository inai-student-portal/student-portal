'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { SimpleGrid, Group, Text, Box } from '@mantine/core';
import { IconMapPin, IconPhone, IconMail, IconClock } from '@tabler/icons-react';
import { settingsAPI } from '@/lib/api';

export function ContactInfo() {
    const { msg } = useLocale();
    const [settings, setSettings] = useState<any>({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
        loadSettings();
    }, []);

    async function loadSettings() {
        try {
            setLoading(true);
            setLoadError(false);
            // This component is public. Never query the privileged /settings list.
            const data = await settingsAPI.getPublic();
            setSettings(data?.contacts || {});
        } catch (error) {
            console.error('Failed to load public contacts:', error);
            setLoadError(true);
            setSettings({});
        } finally {
            setLoading(false);
        }
    }

    const data = [
        { icon: IconMapPin, text: settings.contact_address || msg("Улица Анкара, 1/5, 720082") },
        { icon: IconClock, text: settings.contact_hours || msg("Пн-Пт с 9:00 - 17:00") },
        { icon: IconPhone, text: settings.contact_phone || '+996 500 549 238' },
        { icon: IconMail, text: settings.contact_email || 'info@inai.kg' },
    ];

    if (loading) {
        return (
            <SimpleGrid cols={2} spacing={30}>
                <Text size="sm" c="dimmed">{msg("Загрузка...")}</Text>
            </SimpleGrid>
        );
    }

    return (
        <div>
        {loadError && <Text role="status" size="xs" c="dimmed" mb="sm">{msg("Публичные настройки временно недоступны; показаны справочные контакты.")}</Text>}
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing={30}>
            {data.map((item, index) => (
                <Group key={index} align="center" wrap="nowrap" gap="md">
                    <item.icon size={28} className="text-[#1A235E]" stroke={2} />
                    <Text size="sm" className="text-gray-700 font-medium leading-tight">
                        {item.text}
                    </Text>
                </Group>
            ))}
        </SimpleGrid>
        </div>
    );
}