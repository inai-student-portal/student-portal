"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import Link from 'next/link';
import { Button, Container, Title, Text, Group, Grid, UnstyledButton } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';

import { monKrDocuments, kgipiDocuments } from '../../../data/normativeDocsData';
import { MonKrTab } from '../../../components/documents/MonKrTab';
import { inaiSources } from '@/data/inaiSources';

const menuTabs = [
  'НПА МОН КР',
  'НПА КГИПИ'
];

export default function NormativeDocumentsPage() {
  const { msg } = useLocale();
  const [activeTab, setActiveTab] = useState('НПА МОН КР');

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        
        {/* Хлебные крошки */}
        <Group gap={8} mb={24}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Нормативные документы /") + " "}{msg(activeTab)}
          </Text>
        </Group>

        {/* Заголовок */}
        <Title 
          order={1} 
          c="#1A235E" 
          mb={60} 
          style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '38px', textTransform: 'uppercase' }}
        >
          {msg("Нормативные документы")}
        </Title>

        {/* НАДЕЖНАЯ СЕТКА */}
        <Grid gutter={60}>
          
          {/* ЛЕВАЯ ЧАСТЬ: МЕНЮ */}
          <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
            <div style={{ display: 'flex', flexDirection: 'column', borderLeft: '3px solid #f1f3f5' }}>
              {menuTabs.map((tab) => {
                const isActive = activeTab === tab;
                return (
                  <UnstyledButton
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      width: '100%',
                      fontWeight: isActive ? 700 : 500,
                      color: isActive ? '#1A235E' : '#868e96',
                      borderLeft: isActive ? '3px solid #1A235E' : '3px solid transparent',
                      marginLeft: '-3px', // Накладываем синюю рамку на серую
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {msg(tab)}
                  </UnstyledButton>
                );
              })}
            </div>
          </Grid.Col>

          {/* ПРАВАЯ ЧАСТЬ: КОНТЕНТ */}
          <Grid.Col span={{ base: 12, md: 8, lg: 9 }}>
            {activeTab === 'НПА МОН КР' && (
              <MonKrTab data={monKrDocuments} title={msg("НПА МОН КР")} />
            )}
            
            {activeTab === 'НПА КГИПИ' && (
              <MonKrTab data={kgipiDocuments} title={msg("НПА КГИПИ")} />
            )}
          </Grid.Col>

        </Grid>

        <Group mt="lg">
          <Button component={Link} href="/students/documents?category=regulations" variant="outline" color="#1A235E" className="wrap-button">
            {msg("Положения в библиотеке портала")}
          </Button>
          <Button component="a" href={inaiSources.normative} target="_blank" rel="noopener noreferrer"
            variant="subtle" color="#1A235E" className="wrap-button">
            {msg("Все нормативные документы на сайте INAI")}
          </Button>
        </Group>
      </Container>
    </div>
  );
}
