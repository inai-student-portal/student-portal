"use client";

import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Button, SimpleGrid, Accordion, List } from '@mantine/core';
import { IconSchool, IconSchool as IconCap, IconSettings, IconCertificate, IconFileCertificate } from '@tabler/icons-react';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { programsAPI, getImageUrl } from '@/lib/api';
import { bachelorData, masterData } from '../../../../data/programsData';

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
  const params = useParams();
  const slug = params?.id as string;

  const [program, setProgram] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    loadProgram();
  }, [slug]);

  async function loadProgram() {
    try {
      setLoading(true);
      const data = await programsAPI.getBySlugPublic(slug);
      setProgram(data);
    } catch (error) {
      console.error('Failed to load program:', error);
      // Fallback to hardcoded data
      const fallbackProgram =
        bachelorData.programs.find(p => p.id === slug) ||
        masterData.programs.find(p => p.id === slug);

      if (fallbackProgram && (fallbackProgram as any).pageDetails) {
        setProgram(fallbackProgram);
      } else {
        setNotFoundError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
        <Container size="md">
          <Text ta="center" c="dimmed" py={40}>Загрузка...</Text>
        </Container>
      </div>
    );
  }

  if (notFoundError || !program) {
    return notFound();
  }

  // For API data, use the fields directly; for fallback data, use pageDetails
  const hasPageDetails = (program as any).pageDetails;
  const heroImage = hasPageDetails ? (program as any).pageDetails.heroImage : program.hero_image;
  const introText = hasPageDetails ? (program as any).pageDetails.introText : program.intro_text;
  const careerText = hasPageDetails ? (program as any).pageDetails.careerText : program.career_text;
  const conclusionText = hasPageDetails ? (program as any).pageDetails.conclusionText : program.conclusion_text;
  const features = hasPageDetails ? (program as any).pageDetails.features : program.features || [];
  const skills = hasPageDetails ? (program as any).pageDetails.skills : program.skills || [];
  const curriculum = hasPageDetails ? (program as any).pageDetails.curriculum : program.curriculum || [];

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="md">

        {/* Хлебные крошки */}
        <Group gap={8} mb={40}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            Программы / {program.title}
          </Text>
        </Group>

        {/* Заголовок */}
        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', textTransform: 'uppercase' }}>
          {program.title}
        </Title>

        {/* Главный баннер */}
        <Box style={{ position: 'relative', width: '100%', aspectRatio: '15/9', borderRadius: '16px', overflow: 'hidden', marginBottom: '40px' }}>
          {heroImage ? (
            <Image src={getImageUrl(heroImage)} alt="Banner" fill style={{ objectFit: 'cover' }} unoptimized />
          ) : (
            <Box style={{ width: '100%', height: '100%', backgroundColor: '#f1f3f5' }} />
          )}
        </Box>

        {/* Кнопки */}
        <Group justify="center" gap={30} mb={60}>
          <Button variant="outline" color="#1A235E" radius="xl" size="md" style={{ padding: '0 40px', borderWidth: '2px' }}>
            Подать заявление
          </Button>
          <Button variant="outline" color="#1A235E" radius="xl" size="md" style={{ padding: '0 40px', borderWidth: '2px' }}>
            Задать вопрос
          </Button>
        </Group>

        {/* Вводный текст */}
        {introText && (
          <Text ta="center" size="lg" lh={1.7} c="#333" mb={60} style={{ maxWidth: '900px', margin: '0 auto 60px' }}>
            {introText}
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

        {careerText && (
          <Text ta="center" size="lg" lh={1.7} c="#333" mb={60} style={{ maxWidth: '900px', margin: '0 auto 60px' }}>
            {careerText}
          </Text>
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
            {/* Фоновый водяной знак KYRGYZ-GERMAN */}
            <Text style={{
              position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
              fontSize: '120px', fontWeight: 900, color: 'rgba(255,255,255,0.03)',
              whiteSpace: 'nowrap', pointerEvents: 'none', userSelect: 'none'
            }}>
              KYRGYZ-GERMAN
            </Text>

            <Title order={3} size="24px" mb={30} style={{ position: 'relative', zIndex: 1 }}>
              Выпускник будет иметь навыки:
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
        {curriculum.length > 0 && (
          <>
            <Title order={2} c="#1A235E" mb={40} style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '32px', textTransform: 'uppercase' }}>
              План обучения
            </Title>

            <Accordion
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
            </Accordion>
          </>
        )}

      </Container>
    </div>
  );
}