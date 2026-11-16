"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import Link from 'next/link';
import { Container, Title, Text, Button } from '@mantine/core';
import { IconHome } from '@tabler/icons-react';

export default function NotFound() {
  const { msg } = useLocale();
  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <Container size="sm" className="text-center">
        <Title order={1} className="text-[120px] font-bold text-[#1A235E] mb-4">
          404
        </Title>
        <Title order={2} className="text-3xl font-bold text-gray-800 mb-4">
          {msg("Страница не найдена")}
        </Title>
        <Text className="text-gray-600 mb-8 text-lg">
          {msg("К сожалению, запрашиваемая страница не существует или была удалена.")}
        </Text>
        <Button
          component="a"
          href="/"
          size="lg"
          leftSection={<IconHome size={20} />}
          className="bg-[#1A235E] hover:bg-[#11183b]"
        >
          {msg("Вернуться на главную")}
        </Button>
      </Container>
    </div>
  );
}
