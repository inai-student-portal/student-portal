'use client';

import { useState, useEffect } from 'react';
import { SimpleGrid, Group, Text, Box } from '@mantine/core';
import { IconMapPin, IconPhone, IconMail, IconClock } from '@tabler/icons-react';
import { settingsAPI } from '@/lib/api';

export function ContactInfo() {
    const [settings, setSettings] = useState<any>({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSettings();
    }, []);

    async function loadSettings() {
        try {
            setLoading(true);
            const data = await settingsAPI.getAll();

            // Convert array to object for easier access
            const settingsObj: any = {};
            data.forEach((item: any) => {
                settingsObj[item.key] = item.value;
            });
            setSettings(settingsObj);
        } catch (error) {
            console.error('Failed to load settings:', error);
        } finally {
            setLoading(false);
        }
    }

    const data = [
        { icon: IconMapPin, text: settings.contact_address || 'Улица Анкара, 1/5, 720082' },
        { icon: IconClock, text: settings.contact_hours || 'Пн-Пт с 9:00 - 17:00' },
        { icon: IconPhone, text: settings.contact_phone || '+996 500 549 238' },
        { icon: IconMail, text: settings.contact_email || 'info@inai.kg' },
    ];

    if (loading) {
        return (
            <SimpleGrid cols={2} spacing={30}>
                <Text size="sm" c="dimmed">Загрузка...</Text>
            </SimpleGrid>
        );
    }

    return (
        <SimpleGrid cols={2} spacing={30}>
            {data.map((item, index) => (
                <Group key={index} align="center" wrap="nowrap" gap="md">
                    <item.icon size={28} className="text-[#1A235E]" stroke={2} />
                    <Text size="sm" className="text-gray-700 font-medium leading-tight">
                        {item.text}
                    </Text>
                </Group>
            ))}
        </SimpleGrid>
    );
}