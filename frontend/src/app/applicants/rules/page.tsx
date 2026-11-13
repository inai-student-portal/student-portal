"use client";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { Container, Title, Text, Group, Button, Grid, UnstyledButton, Box } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import Link from 'next/link';
import { bachelorSidebarMenu, masterSidebarMenu, admissionRulesData } from '../../../data/admissionData';
import { inaiSources } from '@/data/inaiSources';

export default function AdmissionRulesPage() {
  const { msg } = useLocale();
  const [degree, setDegree] = useState<'bachelor' | 'master'>('bachelor');
  const [activeTab, setActiveTab] = useState('Правила приема студентов');

  // Динамически выбираем меню и контент в зависимости от выбранной степени
  const currentMenu = degree === 'bachelor' ? bachelorSidebarMenu : masterSidebarMenu;
  const currentData = degree === 'bachelor' ? admissionRulesData.bachelor : admissionRulesData.master;
  const officialPage = inaiSources.admissions[degree];
  const officialTabs: Record<string, string> = degree === 'bachelor' ? {
    'План приема': inaiSources.intakePlan2026,
    'Документы для поступления': officialPage + '#p3',
    'Портал заявок': officialPage + '#p4',
    'Для иностранных граждан': officialPage + '#p5',
    'Стипендия ДААД': officialPage + '#p6',
    'Образцы договоров': inaiSources.agreement,
    'Контакты приемной комиссии': officialPage + '#p9',
    'Стоимость обучения': inaiSources.fees2026,
  } : {
    'Документы для поступления': officialPage + '#p2',
    'Портал заявок': officialPage + '#p2',
    'Стипендия ДААД': officialPage + '#p3',
    'Примерное задание программирование': officialPage + '#p4',
    'Контакты приемной комиссии': inaiSources.admissions.bachelor + '#p9',
    'Стоимость обучения': inaiSources.fees2026,
  };

  // Функция для смены степени. Она также сбрасывает боковое меню на первую вкладку
  const handleDegreeChange = (newDegree: 'bachelor' | 'master') => {
    setDegree(newDegree);
    setActiveTab('Правила приема студентов');
  };

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        
        <OriginalLanguageNotice />
        {/* Хлебные крошки */}
        <Group gap={8} mb={32}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Абитуриентам / Правила приема студентов")}
          </Text>
        </Group>

        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', textTransform: 'uppercase' }}>
          {msg("Правила приема студентов")}
        </Title>

        {/* Переключатель степени */}
        <Group mb={60} gap={16}>
          <Button 
            onClick={() => handleDegreeChange('bachelor')}
            variant={degree === 'bachelor' ? 'filled' : 'outline'}
            color="#1A235E"
            size="md"
            radius="xs"
            style={{ 
              backgroundColor: degree === 'bachelor' ? '#1A235E' : 'transparent',
              color: degree === 'bachelor' ? 'white' : '#1A235E',
              borderColor: '#1A235E'
            }}
          >
            {msg("Бакалавриат")}
          </Button>
          <Button 
            onClick={() => handleDegreeChange('master')}
            variant={degree === 'master' ? 'filled' : 'outline'}
            color="#1A235E"
            size="md"
            radius="xs"
            style={{ 
              backgroundColor: degree === 'master' ? '#1A235E' : 'transparent',
              color: degree === 'master' ? 'white' : '#1A235E',
              borderColor: '#1A235E'
            }}
          >
            {msg("Магистратура")}
          </Button>
        </Group>

        <Grid gutter={60}>
          {/* Левое меню (теперь оно динамическое!) */}
          <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
            <div style={{ display: 'flex', flexDirection: 'column', borderLeft: '3px solid #f1f3f5' }}>
              {currentMenu.map((item) => {
                const isActive = activeTab === item;
                return (
                  <UnstyledButton
                    key={item}
                    onClick={() => setActiveTab(item)}
                    style={{
                      padding: '16px 20px',
                      textAlign: 'left',
                      fontWeight: isActive ? 700 : 400,
                      color: isActive ? '#1A235E' : '#495057',
                      borderLeft: isActive ? '3px solid #1A235E' : '3px solid transparent',
                      marginLeft: '-3px',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {msg(item)}
                  </UnstyledButton>
                );
              })}
            </div>
          </Grid.Col>

          {/* Контентная область */}
          <Grid.Col span={{ base: 12, md: 8, lg: 9 }}>
            {activeTab === 'Правила приема студентов' ? (
              <Box>
                <Title order={2} c="#1A235E" mb={32} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase' }}>
                  {currentData.title}
                </Title>

                {currentData.sections.map((section, idx) => (
                  <Box key={idx} mb={section.subtitle ? 40 : 20}>
                    {/* Рендерим подзаголовок только если он есть */}
                    {section.subtitle && (
                      <Title order={3} size="20px" c="#212529" mb={20} fw={600}>
                        {section.subtitle}
                      </Title>
                    )}
                    {section.content.map((p, pIdx) => (
                      <Text key={pIdx} c="#495057" lh={1.7} mb={24} size="15px">
                        {p}
                      </Text>
                    ))}
                  </Box>
                ))}

                <Text fw={500} size="sm" c="dimmed" mb="sm">
                  {msg("Информацию о действующих сроках и документах можно уточнить у сотрудников института.")}
                </Text>
                <Group gap="sm">
                  <Button component={Link} href="/contacts" color="#1A235E" variant="outline">
                    {msg("Контакты института")}
                  </Button>
                  <Button component="a" href={inaiSources.admissionRules2026} target="_blank" rel="noopener noreferrer"
                    color="#1A235E" variant="subtle" className="wrap-button">
                    {msg('Правила приёма INAI на 2026/27 (PDF)')}
                  </Button>
                </Group>
              </Box>
            ) : (
              <Box>
                <Title order={2} size="h3" c="#1A235E" mb="md">{msg(activeTab)}</Title>
                <Text c="dimmed" mb="md">{msg('Актуальные условия и документы публикует институт.')}</Text>
                <Button component="a" href={officialTabs[activeTab] ?? officialPage} target="_blank"
                  rel="noopener noreferrer" color="#1A235E" variant="outline" className="wrap-button">
                  {msg('Открыть на сайте INAI')}
                </Button>
              </Box>
            )}
          </Grid.Col>
        </Grid>
      </Container>
    </div>
  );
}
