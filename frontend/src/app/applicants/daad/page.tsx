"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { Container, Title, Text, Group, Button, Box } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';

import { inaiSources } from "@/data/inaiSources";

export default function DaadPage() {
  const { msg } = useLocale();
  const [activeTab, setActiveTab] = useState<'bachelor' | 'master'>('bachelor');

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        
        {/* Хлебные крошки */}
        <Group gap={8} mb={32}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Абитуриентам / ДААД")}
          </Text>
        </Group>

        {/* Заголовок страницы */}
        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', textTransform: 'uppercase' }}>
          {msg("Стипендия ДААД")}
        </Title>

        {/* ВЕРХНИЕ ВКЛАДКИ */}
        <Group mb={60} gap={16}>
          <Button 
            onClick={() => setActiveTab('bachelor')}
            variant={activeTab === 'bachelor' ? 'filled' : 'outline'}
            color="#1A235E"
            size="md"
            radius="xs"
            style={{ 
              backgroundColor: activeTab === 'bachelor' ? '#1A235E' : 'transparent',
              color: activeTab === 'bachelor' ? 'white' : '#1A235E',
              borderColor: '#1A235E'
            }}
          >
            {msg("Бакалавриат")}
          </Button>
          <Button 
            onClick={() => setActiveTab('master')}
            variant={activeTab === 'master' ? 'filled' : 'outline'}
            color="#1A235E"
            size="md"
            radius="xs"
            style={{ 
              backgroundColor: activeTab === 'master' ? '#1A235E' : 'transparent',
              color: activeTab === 'master' ? 'white' : '#1A235E',
              borderColor: '#1A235E'
            }}
          >
            {msg("Магистратура")}
          </Button>
        </Group>

        <Box maw={900}>
          <Text c="#495057" lh={1.7} mb="lg">
            {activeTab === 'bachelor'
              ? msg("INAI публикует условия отбора на грант DAAD для поступивших на бакалавриат. Проверяйте требования для своего набора на сайте института.")
              : msg("Для студентов магистратуры INAI публикует отдельные условия отбора на стипендии DAAD. Актуальные суммы, сроки и наличие мест уточняйте у института.")}
          </Text>
          <Button component="a" href={inaiSources.daad[activeTab]} target="_blank" rel="noopener noreferrer"
            color="#1A235E" variant="outline" className="wrap-button">
            {msg("Открыть на сайте INAI")}
          </Button>
        </Box>
      </Container>
    </div>
  );
}
