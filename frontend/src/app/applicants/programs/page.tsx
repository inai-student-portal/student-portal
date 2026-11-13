"use client";

import { OriginalLanguageNotice } from "@/components/layout/OriginalLanguageNotice";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Button, Grid } from '@mantine/core';
import { IconSchool, IconArrowRight } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { programsAPI, getImageUrl } from '@/lib/api';
import { bachelorData, masterData } from '@/data/programsData';
import { inaiSources } from '@/data/inaiSources';

export default function ProgramsPage() {
  const { msg } = useLocale();
  const [activeTab, setActiveTab] = useState<'bachelor' | 'master'>('bachelor');
  const [programs, setPrograms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Load programs from API
  useEffect(() => {
    loadPrograms();
  }, [activeTab]);

  async function loadPrograms() {
    try {
      setLoading(true);
      setLoadError(false);
      const data = await programsAPI.getPublic(activeTab);
      setPrograms(data);
    } catch (error) {
      console.error('Failed to load programs:', error);
      // Never expose static records when public CMS denies publication or is offline.
      setPrograms([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  // Use hardcoded data for general info (not managed by admin)
  const currentData = activeTab === 'bachelor' ? bachelorData : masterData;

  // Функция для плавной прокрутки к правилам приема
  const scrollToRules = () => {
    const rulesSection = document.getElementById('admission-rules');
    if (rulesSection) {
      rulesSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        <OriginalLanguageNotice />

        {/* Хлебные крошки */}
        <Group gap={8} mb={24}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Абитуриентам / Программы")}
          </Text>
        </Group>

        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 'clamp(1.75rem, 7vw, 2.625rem)', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
          {msg("Программы")}
        </Title>

        {/* НАВИГАЦИОННОЕ МЕНЮ (ВКЛАДКИ) */}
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
          <Button
            className="wrap-button"
            onClick={scrollToRules}
            variant="outline"
            color="gray"
            size="md"
            radius="xs"
            style={{ borderColor: '#ced4da', color: '#495057' }}
          >
            {msg("Правила приема студентов")}
          </Button>
        </Group>

        {/* СПИСОК ПРОГРАММ */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '48px', marginBottom: '80px' }}>
          {loading ? (
            <Text ta="center" c="dimmed" py={40}>{msg("Загрузка программ...")}</Text>
          ) : loadError ? (
            <Box role="alert" ta="center" py={40}>
              <Text c="red" mb="md">{msg("Не удалось загрузить программы. Попробуйте повторить запрос.")}</Text>
              <Button variant="outline" color="#1A235E" onClick={() => void loadPrograms()}>
                {msg("Повторить загрузку")}
              </Button>
            </Box>
          ) : programs.length === 0 ? (
            <Text ta="center" c="dimmed" py={40}>{msg("Программы не найдены")}</Text>
          ) : (
            programs.map((program) => (
              <Box key={program.id} className="flex flex-col lg:flex-row gap-6 lg:gap-10 items-stretch">

                {/* Левая часть: Картинка с вертикальным текстом (УВЕЛИЧЕНО) */}
                <Box className="relative w-full h-[260px] sm:h-[320px] lg:w-[250px] shrink-0" style={{
                  borderRadius: '8px',
                  overflow: 'hidden',
                  backgroundColor: '#000000',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.1)'
                }}>
                  {program.image ? (
                    <Image src={getImageUrl(program.image)} alt={program.title} fill style={{ objectFit: 'cover', opacity: 0.7 }} unoptimized />
                  ) : (
                    <div style={{ width: '100%', height: '100%', backgroundColor: '#1A235E' }} />
                  )}
                  {/* Вертикальный текст поверх картинки */}
                  <div style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0, bottom: 0,
                    display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
                    color: 'white', fontWeight: 600, fontSize: '25px', padding: '20px',
                    writingMode: 'vertical-rl',
                    transform: 'rotate(180deg)' // Переворачиваем текст снизу вверх
                  }}>
                    {program.title}
                  </div>
                </Box>

                {/* Правая часть: Описание и кнопка (ВЫРОВНЕНО ПО ЦЕНТРУ ПО ВЫСОТЕ) */}
                <Box style={{
                  flex: 1,
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  padding: '20px 0'
                }}>
                  <Title order={3} c="#1A235E" size="26px" mb={16}>{program.title}</Title>
                  <Text c="dimmed" size="16px" lh={1.6} mb={32}>
                    {program.description}
                  </Text>

                  {/* Ссылка на внутреннюю страницу программы */}
                  <div>
                    <Link href={`/applicants/programs/${program.slug || program.id}`} style={{ textDecoration: 'none' }}>
                      <Group gap={8} style={{ cursor: 'pointer', display: 'inline-flex' }} className="group">
                        <Box style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#212529', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background-color 0.2s' }} className="group-hover:bg-[#1A235E]">
                          <IconArrowRight size={18} color="white" />
                        </Box>
                        <Text fw={600} size="15px" c="#212529" style={{ transition: 'color 0.2s' }} className="group-hover:text-[#1A235E]">
                          {msg("Узнать больше")}
                        </Text>
                      </Group>
                    </Link>
                  </div>
                </Box>
              </Box>
            ))
          )}
        </div>

        {/* ОБЩЕЕ СВЕДЕНИЕ (Таблица-карточка) */}
        <Title order={2} ta="center" c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 'clamp(1.5rem, 5vw, 2rem)', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
          {activeTab === "bachelor" ? msg("Общие сведения о бакалавриате") : msg("Общие сведения о магистратуре")}
        </Title>

        <Box style={{
          maxWidth: '800px',
          margin: '0 auto 80px',
          border: '1px solid #e9ecef',
          borderRadius: '16px',
          padding: 'clamp(1rem, 6.25vw, 2.5rem)',
          boxShadow: '0 20px 40px rgba(0,0,0,0.03)'
        }}>
          <Grid gutter={0}>
            {/* Рендерим строки таблицы */}
            {[
              { label: msg("Степень"), value: currentData.generalInfo.degree },
              { label: msg("Форма обучения"), value: currentData.generalInfo.format },
              { label: msg("Срок обучения"), value: currentData.generalInfo.duration },
              { label: msg("Длительность / ECTS"), value: currentData.generalInfo.credits },
              ...((currentData.generalInfo as any).practice ? [{ label: msg("Практика"), value: (currentData.generalInfo as any).practice }] : []),
              ...((currentData.generalInfo as any).thesis ? [{ label: msg("Выпускная работа"), value: (currentData.generalInfo as any).thesis }] : []),
              { label: msg("Условия поступления"), value: currentData.generalInfo.admission.map((item, i) => <div key={i} style={{ marginBottom: '8px' }}>— {item}</div>) },
            ].map((row, index, array) => (
              <Grid.Col span={12} key={index} style={{
                padding: '20px 0',
                borderBottom: index !== array.length - 1 ? '1px solid #e9ecef' : 'none'
              }}>
                <Grid>
                  <Grid.Col span={{ base: 12, sm: 4 }}>
                    <Text fw={700} size="15px" c="#212529">{row.label}</Text>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 8 }}>
                    <Box component="div" size="15px" c="#495057" style={{ fontSize: '15px' }}>
                      {row.value}
                    </Box>
                  </Grid.Col>
                </Grid>
              </Grid.Col>
            ))}
          </Grid>

          <Text size="sm" ta="center" c="dimmed" mt="lg">
            <a className="underline text-[#1A235E]" href={inaiSources.programs[activeTab]} target="_blank" rel="noopener noreferrer">{msg('Программы на сайте INAI')}</a>
            {' · '}
            <a className="underline text-[#1A235E]" href={inaiSources.fees2026} target="_blank" rel="noopener noreferrer">{msg('Прейскурант INAI на 2026/27 (PDF)')}</a>
          </Text>

          <Box mt={40} style={{ display: 'flex', justifyContent: 'center' }}>
            <Button component={Link} href="/contacts" color="#FFD700" c="#212529" size="lg" radius="xl"
              className="wrap-button" style={{ paddingInline: 'clamp(1rem, 5vw, 2.5rem)' }}>
              {msg("Контакты института")}
            </Button>
          </Box>
        </Box>

        {/* ЯКОРЬ: ПРАВИЛА ПРИЕМА */}
        <div id="admission-rules" style={{ paddingTop: '40px' }}>
          <Title order={2} c="#1A235E" mb={32} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 'clamp(1.5rem, 5vw, 2rem)', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
            {msg("Правила приема студентов")}
          </Title>

          {activeTab === 'bachelor' ? (
            <Box>
              <Title order={3} size="20px" c="#212529" mb={16}>{msg("1. Общие положения")}</Title>
              <Text c="dimmed" mb={24} lh={1.6}>
                {msg("Настоящие Правила регламентируют прием граждан Кыргызской Республики и граждан других государств в Кыргызско-Германский институт прикладной информатики (далее – КГИПИ) для обучения по образовательным программам высшего профессионального образования по договорам с оплатой стоимости обучения с юридическими и (или) физическими лицами (далее - договор с оплатой стоимости обучения). На первый курс в КГИПИ принимаются лица, имеющие среднее общее и среднее профессиональное образование. На последующие курсы принимаются лица, имеющие академическую справку установленного образца о незаконченном высшем профессиональном образовании или диплом государственного образца о высшем профессиональном образовании различных уровней. КГИПИ объявляет прием после согласования с МОиН КР перечня направлений подготовки и их плана приема.")}
              </Text>

              <Title order={3} size="20px" c="#212529" mb={16}>{msg("2. Организация приема в КГИПИ")}</Title>
              <Text c="dimmed" mb={24} lh={1.6}>
                {msg("Для организации приема студентов на очную форму обучения по договору с оплатой стоимости обучения приказом руководителя вуза создается приемная комиссия, председателем которой является ректор КГИПИ. Председатель приемной комиссии несет ответственность за выполнение плана приема, соблюдение предельного контингента, установленного лицензией, а также требований нормативно-правовых актов по приему в вузы, определяет обязанности членов приемной и апелляционной комиссий, утверждает порядок их работы, график приема граждан приемной и апелляционной комиссиями. Состав, полномочия и порядок деятельности приемной комиссии определяется положением, утверждаемым ректором КГИПИ. Срок полномочий приемной комиссии составляет один год. Приемная комиссия обязана осуществлять контроль за достоверностью сведений об участии абитуриента в ОРТ, а также имеет право осуществлять проверку иных документов об образовании, представляемых абитуриентом.")}
              </Text>

              <Title order={3} size="20px" c="#212529" style={{ textDecoration: 'underline' }}>
                {msg("3. ПРАВИЛА ПРИЕМА в INAI.kg")}
              </Title>
            </Box>
          ) : (
            <Box>
              <Text c="dimmed" mb={24} lh={1.6}>
                {msg("Актуальные условия поступления в магистратуру уточняйте в официальных правилах приема.")}
              </Text>
              <Button component={Link} href="/applicants/rules" variant="outline" color="#1A235E">
                {msg("Открыть правила приема")}
              </Button>
            </Box>
          )}
        </div>

      </Container>
    </div>
  );
}
