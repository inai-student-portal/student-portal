'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import { SimpleGrid, Group, Text } from '@mantine/core';
import { IconMapPin, IconPhone, IconMail, IconClock } from '@tabler/icons-react';

export function ContactInfo({ address, settings, loading, loadError }: {
    address: string;
    settings: Record<string, string>;
    loading: boolean;
    loadError: boolean;
}) {
    const { msg } = useLocale();
    const data = [
        { icon: IconMapPin, text: address },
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