"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Container, Title, Text, Group, Button, Grid, UnstyledButton, Box } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import Link from 'next/link';
import { bachelorSidebarMenu, masterSidebarMenu } from '../../../data/admissionData';
import { inaiSources } from '@/data/inaiSources';

export default function AdmissionRulesPage() {
  const { msg } = useLocale();
  return <Suspense fallback={<Container size="lg" py="xl">{msg("Загрузка...")}</Container>}>
    <AdmissionRules />
  </Suspense>;
}

function AdmissionRules() {
  const degree = useSearchParams().get('degree') === 'master' ? 'master' : 'bachelor';
  return <AdmissionRulesContent key={degree} degree={degree} />;
}

function AdmissionRulesContent({ degree }: { degree: 'bachelor' | 'master' }) {
  const { msg } = useLocale();
  const [activeTab, setActiveTab] = useState('Правила приема студентов');
  const officialPage = inaiSources.admissions[degree];
  const currentMenu = degree === 'bachelor' ? bachelorSidebarMenu : masterSidebarMenu.filter(item => item !== 'Портал заявок');
  const officialTabs: Record<string, string> = degree === 'bachelor' ? {
    'План приема': officialPage + '#p2',
    'Документы для поступления': officialPage + '#p3',
    'Портал заявок': officialPage + '#p4',
    'Для иностранных граждан': officialPage + '#p5',
    'Стипендия ДААД': inaiSources.daad.bachelor,
    'Образцы договоров': officialPage + '#p8',
    'Контакты приемной комиссии': inaiSources.admissionsContact,
    'Стоимость обучения': inaiSources.admissionsTuition,
  } : {
    'Документы для поступления': officialPage + '#p2',
    'Стипендия ДААД': inaiSources.daad.master,
    'Примерное задание программирование': officialPage + '#p4',
    'Контакты приемной комиссии': inaiSources.admissionsContact,
    'Стоимость обучения': inaiSources.admissionsTuition,
  };

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        
        {/* Хлебные крошки */}
        <Group gap={8} mb={32}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Абитуриентам / Правила приема студентов")}
          </Text>
        </Group>

        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 'clamp(1.75rem, 7vw, 2.625rem)', textTransform: 'uppercase' }}>
          {msg("Правила приема студентов")}
        </Title>

        {/* Переключатель степени */}
        <Group mb={60} gap={16}>
          <Button 
            component={Link} href="/applicants/rules" aria-current={degree === "bachelor" ? "page" : undefined}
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
            component={Link} href="/applicants/rules?degree=master" aria-current={degree === "master" ? "page" : undefined}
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
                    aria-pressed={isActive}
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
            <Box>
              <Title order={2} size="h3" c="#1A235E" mb="md">{msg(activeTab)}</Title>
              {activeTab === 'Правила приема студентов' ? (
                <Text mb="md" c="dimmed">{degree === 'bachelor'
                  ? msg("Институт опубликовал порядок подачи заявок на бакалавриат на 2027/28 учебный год. Сроки туров, перечень документов и условия конкурса сверяйте на сайте INAI.")
                  : msg("На странице магистратуры INAI опубликованы требования к образованию, документы и порядок вступительного собеседования. Сроки приёма уточняйте у приёмной комиссии.")}</Text>
              ) : activeTab === 'Стоимость обучения' || activeTab === 'План приема' || activeTab === 'Образцы договоров' ? (
                <Text c="dimmed" mb="md">{msg("Если документ за нужный учебный год не открывается, запросите действующую версию у приёмной комиссии.")}</Text>
              ) : (
                <Text c="dimmed" mb="md">{msg("Актуальные условия и документы публикует институт.")}</Text>
              )}
              <Group gap="sm">
                <Button component="a" href={officialTabs[activeTab] ?? officialPage} target="_blank"
                  rel="noopener noreferrer" color="#1A235E" variant="outline" className="wrap-button">
                  {msg("Открыть на сайте INAI")}
                </Button>
                {degree === 'bachelor' && activeTab === 'Портал заявок' && (
                  <Button component="a" href={inaiSources.admissionsPortal} target="_blank" rel="noopener noreferrer"
                    color="#1A235E" className="wrap-button">{msg("Портал подачи заявок")}</Button>
                )}
                {degree === 'bachelor' && activeTab === 'Для иностранных граждан' && (
                  <Button component="a" href={inaiSources.foreignAdmissionsPortal} target="_blank" rel="noopener noreferrer"
                    color="#1A235E" className="wrap-button">{msg("Портал для иностранных абитуриентов")}</Button>
                )}
                <Button component={Link} href="/contacts" color="#1A235E" variant="subtle" className="wrap-button">
                  {msg("Контакты института")}
                </Button>
              </Group>
            </Box>
          </Grid.Col>
        </Grid>
      </Container>
    </div>
  );
}
