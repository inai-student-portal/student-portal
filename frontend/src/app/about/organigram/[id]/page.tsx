"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Grid } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import Image from 'next/image';
import { notFound, useParams } from 'next/navigation';
import { teachersAPI, getImageUrl } from '../../../../lib/api';

export default function PersonProfilePage() {
  const { msg } = useLocale();
  const params = useParams();
  const currentId = params?.id;

  const [person, setPerson] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPerson();
  }, [currentId]);

  async function loadPerson() {
    try {
      setLoading(true);
      // Load all teachers and find the one with matching ID
      const allTeachers = await teachersAPI.getPublic();
      const found = allTeachers.find((p: any) => String(p.id) === String(currentId));

      if (!found) {
        setPerson(null);
      } else {
        setPerson(found);
      }
    } catch (error) {
      console.error('Failed to load teacher:', error);
      setPerson(null);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
        <Container size="lg">
          <Text c="dimmed" ta="center">{msg("Загрузка...")}</Text>
        </Container>
      </div>
    );
  }

  if (!person) {
    return notFound();
  }

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'leadership': return msg("Руководство");
      case 'teacher': return msg("Преподаватель");
      case 'project_bureau': return msg("Проектное бюро");
      case 'staff': return msg("Сотрудник");
      default: return category;
    }
  };

  return (
    <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
      <Container size="lg">
        
        <Group gap={8} mb={40}>
          <IconSchool size={20} color="#1A235E" stroke={1.5} />
          <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
            {msg("Органиграмма /") + " "}{getCategoryLabel(person.category)}
          </Text>
        </Group>

        <Title order={1} c="#1A235E" mb={40} style={{ fontFamily: 'serif', fontSize: '36px', textTransform: 'uppercase' }}>
          {getCategoryLabel(person.category)}
        </Title>

        {/* ВЕРХНИЙ БЛОК: Фото + Контакты */}
        <Grid gutter={50} mb={60}>
          <Grid.Col span={{ base: 12, sm: 4, md: 3 }}>
            <Box style={{ position: 'relative', width: '100%', aspectRatio: '3/4', borderRadius: '4px', overflow: 'hidden', boxShadow: '0 10px 20px rgba(0,0,0,0.1)' }}>
              {person.photo ? (
                <Image src={getImageUrl(person.photo)} alt={person.full_name} fill style={{ objectFit: 'cover' }} unoptimized />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#adb5bd', backgroundColor: '#f8f9fa' }}>{msg("Нет фото")}</div>
              )}
            </Box>
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 8, md: 9 }}>
            <Title order={2} c="#1A235E" size="24px" mb={16} tt="uppercase" style={{ borderBottom: '1px solid #e9ecef', paddingBottom: '16px' }}>
              {person.role || getCategoryLabel(person.category)}
            </Title>

            <Text fw={700} size="xl" mb={24}>{person.full_name}</Text>

            <Grid gutter={40}>
              <Grid.Col span={{ base: 12, sm: 6 }}>
                <Box mb={16}>
                  <Text fw={700} size="sm" mb={4}>{msg("Учебное звание:")}</Text>
                  <Text c="dimmed">{person.academic_title || '—'}</Text>
                </Box>
                <Box mb={16}>
                  <Text fw={700} size="sm" mb={4}>E-mail:</Text>
                  <Text c="dimmed">{person.email || '—'}</Text>
                </Box>
              </Grid.Col>

              <Grid.Col span={{ base: 12, sm: 6 }}>
                <Box mb={16}>
                  <Text fw={700} size="sm" mb={4}>{msg("Учебная степень:")}</Text>
                  <Text c="dimmed">{person.degree || '—'}</Text>
                </Box>
                <Box mb={16}>
                  <Text fw={700} size="sm" mb={4}>{msg("Телефон:")}</Text>
                  <Text c="dimmed">{person.phone || '—'}</Text>
                </Box>
              </Grid.Col>
            </Grid>
          </Grid.Col>
        </Grid>

        {/* НИЖНИЙ БЛОК: Списки */}
        {person.education && person.education.length > 0 && (
          <Box mb={40}>
            <Title order={3} size="18px" tt="uppercase" mb={20}>{msg("Образование")}</Title>
            {person.education.map((item: any, index: number) => (
              <Box key={index} mb={12}>
                <Text fw={500}>{item.year}</Text>
                <Text>{item.institution}</Text>
                <Text c="dimmed">{item.degree}</Text>
              </Box>
            ))}
          </Box>
        )}

        {person.qualifications && person.qualifications.length > 0 && (
          <Box mb={40}>
            <Title order={3} size="18px" tt="uppercase" mb={20}>{msg("Повышение квалификации")}</Title>
            {person.qualifications.map((item: any, index: number) => (
              <Box key={index} mb={16}>
                <Text fw={500}>{item.year}</Text>
                <Text>{item.place}</Text>
                <Text c="dimmed">{item.topic}</Text>
              </Box>
            ))}
          </Box>
        )}

        {person.achievements && person.achievements.length > 0 && (
          <Box mb={40}>
            <Title order={3} size="18px" tt="uppercase" mb={20}>{msg("Достижения, поощрения")}</Title>
            <ol style={{ paddingLeft: '20px', margin: 0 }}>
              {person.achievements.map((item: string, index: number) => (
                <li key={index} style={{ marginBottom: '8px' }}>
                  <Text>{item}</Text>
                </li>
              ))}
            </ol>
          </Box>
        )}

      </Container>
    </div>
  );
}