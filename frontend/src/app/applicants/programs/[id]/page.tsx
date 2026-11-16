"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Button, SimpleGrid, Accordion, List, Stack } from '@mantine/core';
import { IconSchool, IconSchool as IconCap, IconSettings, IconCertificate, IconFileCertificate } from '@tabler/icons-react';
import Image from 'next/image';
import { notFound, useParams } from 'next/navigation';
import { programsAPI, getImageUrl } from '@/lib/api';
import { inaiModuleCatalogs, inaiProgramPages, inaiSources } from '@/data/inaiSources';

const getFeatureIcon = (iconName: string) => {
  switch (iconName) {
    case 'time': return <IconCap size={32} color="#20B2AA" stroke={1.5} />;
    case 'settings': return <IconSettings size={32} color="#20B2AA" stroke={1.5} />;
    case 'diploma': return <IconCertificate size={32} color="#20B2AA" stroke={1.5} />;
    case 'certificate': return <IconFileCertificate size={32} color="#20B2AA" stroke={1.5} />;
    default: return <IconCap size={32} color="#20B2AA" stroke={1.5} />;
  }
};

export default function ProgramDetailsPage() {
  const { msg } = useLocale();
  const params = useParams();
  const slug = params?.id as string;

  const [program, setProgram] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    loadProgram();
  }, [slug]);

  async function loadProgram() {
    try {
      setLoading(true);
      setNotFoundError(false);
      setLoadError(false);
      const data = await programsAPI.getBySlugPublic(slug);
      setProgram(data);
    } catch (error) {
      console.error('Failed to load program:', error);
      // The public CMS 404 is authoritative; never resurrect an unpublished record.
      setProgram(null);
      if (error instanceof Error && error.message.includes('HTTP 404')) {
        setNotFoundError(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
        <Container size="md">
          <Text ta="center" c="dimmed" py={40}>{msg("Загрузка...")}</Text>
        </Container>
      </div>
    );
  }

  if (notFoundError) {
    return notFound();
  }
  if (loadError) {
    return (
      <Container size="md" py={80} ta="center">
        <Text role="alert" c="red" mb="md">{msg("Не удалось загрузить программу. Проверьте подключение и повторите запрос.")}</Text>
        <Button onClick={() => void loadProgram()} color="#1A235E">{msg("Повторить загрузку")}</Button>
      </Container>
    );
  }
  if (!program) return notFound();

  // Support optional CMS pageDetails while preserving publication checks on the API.
  const hasPageDetails = !!(program as any).pageDetails;
  const pd = hasPageDetails ? (program as any).pageDetails : null;

  const heroImage     = pd ? pd.heroImage      : program.hero_image;
  const introText     = pd ? pd.introText      : program.intro_text;
  const careerText    = pd ? pd.careerText     : program.career_text;
  const conclusionText= pd ? pd.conclusionText : program.conclusion_text;
  const features      = pd?.features ?? program.features ?? [];
  const skills        = pd?.skills ?? program.skills ?? [];
  const curriculum    = pd?.curriculum ?? program.curriculum ?? [];

  const degree = program.category === "bachelor" || program.category === "master"
    ? program.category as "bachelor" | "master" : null;
  const moduleUrl = Object.hasOwn(inaiModuleCatalogs, program.slug) ? inaiModuleCatalogs[program.slug] : null;
  const officialProgram = Object.hasOwn(inaiProgramPages, program.slug)
    ? inaiProgramPages[program.slug] : degree ? inaiSources.programs[degree] : null;

  // Program content comes from the published CMS API response.
  const professions    = pd?.professions ?? program.professions ?? [];
  const workplacesText = pd ? pd.workplacesText : program.workplaces_text || '';
  const workplaces     = pd?.workplaces ?? program.workplaces ?? [];

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="md">

        {/* Хлебные крошки */}
        <Group gap={8} mb={40}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Программы /") + " "}{program.title}
          </Text>
        </Group>

        {/* Заголовок */}
        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: 'clamp(1.75rem, 7vw, 2.625rem)', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>
          {program.title}
        </Title>

        {/* Главный баннер */}
        {heroImage && (
          <Box style={{ position: 'relative', width: '100%', aspectRatio: '15/9', borderRadius: '16px', overflow: 'hidden', marginBottom: '40px' }}>
            <Image src={getImageUrl(heroImage)} alt={msg("Обложка")} fill style={{ objectFit: 'cover' }} unoptimized />
          </Box>
        )}

        {/* Кнопки */}
        <Group justify="center" gap={30} mb={60}>
          <Button component="a" href={degree === "master" ? "/applicants/rules?degree=master" : "/applicants/rules"} variant="outline" color="#1A235E" radius="xl" size="md" style={{ padding: '0 40px', borderWidth: '2px' }}>
            {msg("Правила поступления")}
          </Button>
          <Button component="a" href="/contacts" variant="outline" color="#1A235E" radius="xl" size="md" style={{ padding: '0 40px', borderWidth: '2px' }}>
            {msg("Задать вопрос")}
          </Button>
        </Group>

        {officialProgram && (
          <Text ta="center" size="sm" mb="lg">
            <a className="underline text-[#1A235E]" href={officialProgram}
              target="_blank" rel="noopener noreferrer">{msg('Программы на сайте INAI')}</a>
          </Text>
        )}

        {/* Вводный текст */}
        {(introText || program.description) && (
          <Text ta="center" size="lg" lh={1.7} c="#333" mb={60} style={{ maxWidth: '900px', margin: '0 auto 60px' }}>
            {introText || program.description}
          </Text>
        )}

        {/* Сетка преимуществ */}
        {features.length > 0 && (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 4 }} spacing={40} mb={60}>
            {features.map((feature: any, index: number) => (
              <Box key={index} ta="center">
                <Box mb={16} style={{ display: 'flex', justifyContent: 'center' }}>
                  {getFeatureIcon(feature.icon)}
                </Box>
                <Title order={4} size="15px" c="#212529" mb={8}>{feature.title}</Title>
                <Text size="13px" c="dimmed" lh={1.5}>{feature.desc}</Text>
              </Box>
            ))}
          </SimpleGrid>
        )}

        {/* Блок Навыков (Синий контейнер) */}
        {skills.length > 0 && (
          <Box style={{
            backgroundColor: '#11183b',
            borderRadius: '12px',
            padding: '40px 50px',
            color: 'white',
            marginBottom: '60px',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <Text style={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              fontSize: '120px', fontWeight: 900, color: 'rgba(255,255,255,0.03)',
              whiteSpace: 'nowrap', pointerEvents: 'none', userSelect: 'none'
            }}>
              KYRGYZ-GERMAN
            </Text>

            <Title order={3} size="24px" mb={30} style={{ position: 'relative', zIndex: 1 }}>
              {msg("Выпускник будет иметь навыки:")}
            </Title>

            <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="xl" style={{ position: 'relative', zIndex: 1 }}>
              {skills.map((skill: string, index: number) => (
                <Text key={index} fw={600} size="16px">{skill}</Text>
              ))}
            </SimpleGrid>
          </Box>
        )}

        {/* Заключительный текст */}
        {conclusionText && (
          <Text ta="center" size="md" lh={1.6} c="dimmed" mb={80} style={{ maxWidth: '900px', margin: '0 auto 80px' }}>
            {conclusionText}
          </Text>
        )}

        {/* ПЛАН ОБУЧЕНИЯ */}
        {(curriculum.length > 0 || officialProgram || moduleUrl) && (
          <>
            <Title order={2} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase' }}>
              {msg("План обучения")}
            </Title>

            {curriculum.length > 0 ? <Accordion
              variant="separated"
              styles={{
                item: { border: 'none', borderBottom: '1px solid #e9ecef', borderRadius: 0, marginBottom: 0 },
                control: { padding: '24px 0', '&:hover': { backgroundColor: 'transparent' } },
                label: { fontWeight: 600, fontSize: '18px', color: '#495057' },
                content: { padding: '0 0 24px 0' }
              }}
            >
              {curriculum.map((course: any, index: number) => (
                <Accordion.Item key={index} value={course.year}>
                  <Accordion.Control>{course.year}</Accordion.Control>
                  <Accordion.Panel>
                    <List spacing="sm" size="md" c="dimmed">
                      {course.subjects.map((subject: string, idx: number) => (
                        <List.Item key={idx}>{subject}</List.Item>
                      ))}
                    </List>
                  </Accordion.Panel>
                </Accordion.Item>
              ))}
            </Accordion> : (
              <Text c="dimmed" mb="sm">{msg("Учебный план пока не размещён на портале.")}</Text>
            )}
            {moduleUrl ? (
              <Button component="a" href={moduleUrl} target="_blank" rel="noopener noreferrer"
                variant="outline" color="#1A235E" mt="md" className="wrap-button">
                {msg("Официальный каталог дисциплин этой программы")}
              </Button>
            ) : officialProgram && (
              <Button component="a" href={officialProgram} target="_blank" rel="noopener noreferrer"
                variant="outline" color="#1A235E" mt="md" className="wrap-button">
                {msg("Открыть на сайте INAI")}
              </Button>
            )}
          </>
        )}

        {/* КЕМ ВЫ СМОЖЕТЕ РАБОТАТЬ */}
        {(careerText || professions.length > 0) && (
          <Box mt={100}>
            <Title order={2} mb={20} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase', color: '#333' }}>
              {msg("Кем вы сможете") + " "}<span style={{ color: '#20B2AA' }}>{msg("работать")}</span>
            </Title>

            {careerText && (
              <Text size="md" lh={1.7} c="#555" mb={40}>
                {careerText}
              </Text>
            )}

            {professions.length > 0 && (
              <Box style={{
                backgroundColor: 'white',
                borderRadius: '12px',
                boxShadow: '0 10px 40px rgba(0,0,0,0.06)',
                borderLeft: '6px solid #1A235E',
                padding: '40px 50px'
              }}>
                <Stack gap="md">
                  {professions.map((career: string, idx: number) => (
                    <Text key={idx} size="15px" fw={500} c="#444">{career}</Text>
                  ))}
                </Stack>
              </Box>
            )}
          </Box>
        )}

        {/* ГДЕ ВЫ СМОЖЕТЕ РАБОТАТЬ */}
        {(workplacesText || workplaces.length > 0) && (
          <Box mt={100}>
            <Title order={2} mb={20} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase', color: '#333' }}>
              {msg("Где вы сможете") + " "}<span style={{ color: '#20B2AA' }}>{msg("работать")}</span>
            </Title>

            {workplacesText && (
              <Text size="md" lh={1.7} c="#555" mb={40}>
                {workplacesText}
              </Text>
            )}

            {workplaces.length > 0 && (
              <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xl">
                {workplaces.map((place: string, idx: number) => {
                  const bgImages = ['/images/work-1.jpg', '/images/work-2.jpg', '/images/work-3.jpg'];
                  return (
                    <Box
                      key={idx}
                      style={{
                        position: 'relative',
                        borderRadius: '16px',
                        overflow: 'hidden',
                        minHeight: '220px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '24px',
                        textAlign: 'center',
                        backgroundImage: `url(${bgImages[idx % bgImages.length]})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundColor: '#1A235E',
                        transition: 'transform 0.3s ease',
                      }}
                    >
                      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.65)' }} />
                      <Text fw={700} size="lg" c="white" style={{ position: 'relative', zIndex: 1, lineHeight: 1.4 }}>
                        {place}
                      </Text>
                    </Box>
                  );
                })}
              </SimpleGrid>
            )}
          </Box>
        )}

        {/* СТАНЬТЕ ДИПЛОМИРОВАННЫМ СПЕЦИАЛИСТОМ */}
        <Box mt={120}>
          <Title order={2} ta="center" c="#1A235E" mb={20} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase' }}>
            {msg("Станьте дипломированным специалистом")}
          </Title>
          <Text ta="center" size="lg" lh={1.7} c="#333" mb={50} style={{ maxWidth: '800px', margin: '0 auto 50px' }}>
            {msg("По окончанию обучения вы получите диплом государственного образца.")}
          </Text>

          <Group justify="center" gap={50}>
            <Box w={600} h={430} bg="#f8f9fa" style={{
              borderRadius: '8px', border: '1px solid #dee2e6', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 10px 30px rgba(0,0,0,0.05)', position: 'relative', overflow: 'hidden'
            }}>
              <Image
                src="/images/диплом.jpg"
                alt={msg("Диплом государственного образца")}
                fill
                style={{ objectFit: 'contain' }}
              />
            </Box>
          </Group>
        </Box>

      </Container>
    </div>
  );
}
