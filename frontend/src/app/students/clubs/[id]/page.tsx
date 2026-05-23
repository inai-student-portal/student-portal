"use client";

import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Grid, List, TextInput, Select, MultiSelect, Button } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import Image from 'next/image';
import { notFound, useParams } from 'next/navigation';
import Link from 'next/link';

import { clubsData, groupOptions, clubOptions } from '../../../../data/clubData';
import { clubsAPI } from '@/lib/api';
import { getProfileState, joinClub, leaveClub, PROFILE_EVENT, type ProfileState } from '../../../../data/profileStore';

const validateContact = (value: string): boolean => {
  const telegramRegex = /^@[a-zA-Z0-9_]{3,}$/;
  const phoneRegex = /^\+996\d{9}$/;
  return telegramRegex.test(value) || phoneRegex.test(value);
};

export default function ClubDetailsPage() {
  const params = useParams();
  const currentId = params?.id as string;

  const [club, setClub] = useState<any>(null);
  const [myClubs, setMyClubs] = useState<any[]>([]);
  const [loadingClubs, setLoadingClubs] = useState(true);
  const [loadingClub, setLoadingClub] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    group: '',
    contact: '',
    directions: [] as string[],
  });
  const [errors, setErrors] = useState({ name: false, group: false, contact: false, directions: false });
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadClubData();
    loadMyClubs();
  }, [currentId]);

  const loadClubData = async () => {
    try {
      const clubData = await clubsAPI.getClubBySlug(currentId);
      setClub(clubData);
      setFormData(prev => ({ ...prev, directions: [clubData.name] }));
    } catch (error) {
      console.error("Failed to load club:", error);
    } finally {
      setLoadingClub(false);
    }
  };

  const loadMyClubs = async () => {
    try {
      const clubs = await clubsAPI.getMyClubs();
      setMyClubs(clubs);
    } catch (error) {
      console.error("Failed to load clubs:", error);
    } finally {
      setLoadingClubs(false);
    }
  };

  if (loadingClub) {
    return <Container size="lg" py={80}>Loading...</Container>;
  }

  if (!club) return notFound();

  // Check if user is already in this club by matching club name
  const isAlreadyInThisClub = myClubs.some(c => c.club_name === club.name);

  const handleContactChange = (value: string) => {
    // Если начинается с @ — это Telegram username, не трогаем
    if (value.startsWith('@')) {
      setFormData({ ...formData, contact: value });
      return;
    }
    // Иначе — форматируем как номер телефона
    const digits = value.replace(/\D/g, '');
    if (digits.length === 0) {
      setFormData({ ...formData, contact: '' });
    } else if (digits.startsWith('996')) {
      setFormData({ ...formData, contact: '+' + digits });
    } else if (digits.startsWith('0')) {
      setFormData({ ...formData, contact: '+996' + digits.slice(1) });
    } else {
      setFormData({ ...formData, contact: '+996' + digits });
    }
  };

  const handleSubmit = async () => {
    const newErrors = {
      name: formData.name.trim() === '',
      group: formData.group === '',
      contact: !validateContact(formData.contact),
      directions: formData.directions.length === 0,
    };
    setErrors(newErrors);

    if (!Object.values(newErrors).includes(true)) {
      setSubmitting(true);
      try {
        await clubsAPI.joinClub(club.id);
        await loadMyClubs();
        setIsSuccess(true);
      } catch (error: any) {
        console.error("Failed to join club:", error);
        alert(error.message || "Не удалось вступить в клуб");
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleLeave = async () => {
    setSubmitting(true);
    try {
      const clubToLeave = myClubs.find(c => c.club_name === club.name);
      if (clubToLeave) {
        await clubsAPI.leaveClub(clubToLeave.club_id);
        await loadMyClubs();
        setIsSuccess(false);
      }
    } catch (error: any) {
      console.error("Failed to leave club:", error);
      alert(error.message || "Не удалось покинуть клуб");
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyles = (isError: boolean) => ({
    input: {
      backgroundColor: '#f1f3f5',
      border: isError ? '1px solid #fa5252' : 'none',
      color: '#212529',
      padding: '24px 16px',
      borderRadius: '8px',
    },
  });

  return (
      <div style={{ backgroundColor: 'white', padding: '80px 0', minHeight: '100vh' }}>
        <Container size="lg">

          {/* Хлебные крошки */}
          <Group gap={8} mb={40}>
            <IconSchool size={20} color="#1A235E" stroke={1.5} />
            <Group gap={6}>
              <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>Студентам</Text>
              <Text c="dimmed" fw={500} size="sm" tt="uppercase"> / </Text>
              <Text component={Link} href="/students/senate" c="dimmed" fw={500} size="sm" tt="uppercase"
                    style={{ letterSpacing: '1px' }} className="hover:text-[#1A235E]">
                Студенческий сенат
              </Text>
              <Text c="dimmed" fw={500} size="sm" tt="uppercase"> / </Text>
              <Text c="#1A235E" fw={600} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                {club.title}
              </Text>
            </Group>
          </Group>

          {/* Заголовок */}
          <Box style={{ position: 'relative', display: 'inline-block', marginBottom: '60px' }}>
            <Title order={1} c="#1A235E" style={{ fontFamily: "'Times New Roman', Times, serif", fontSize: '42px', textTransform: 'uppercase', position: 'relative', zIndex: 2 }}>
              {club.name}
            </Title>
            <Box style={{ position: 'absolute', bottom: '4px', left: 0, right: '-10px', height: '14px', backgroundColor: '#FFD700', opacity: 0.6, zIndex: 1 }} />
          </Box>

          {/* Основные направления */}
          <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>Основные направления деятельности</Title>
          <List spacing="sm" size="md" c="#495057" mb={60} style={{ paddingLeft: '20px' }}>
            {club.activities?.map((act: string, idx: number) => <List.Item key={idx}>{act}</List.Item>)}
          </List>

          {/* Почему стоит вступить */}
          <Grid gutter={60} align="center" mb={60}>
            <Grid.Col span={{ base: 12, md: 7 }}>
              <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>Почему стоит вступить в клуб?</Title>
              <Box style={{ borderLeft: '4px solid #1A235E', paddingLeft: '20px' }}>
                <Text c="#495057" size="md" lh={1.7}>{club.quote}</Text>
              </Box>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 5 }}>
              <Box style={{ position: 'relative', width: '100%', height: '250px' }}>
                <Image src={club.image_url} alt="Club image" fill style={{ objectFit: 'contain' }} unoptimized />
              </Box>
            </Grid.Col>
          </Grid>

          {/* Что это дает */}
          <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>Что это дает студенту?</Title>
          <List spacing="sm" size="md" c="#495057" mb={80} style={{ paddingLeft: '20px' }}>
            {club.benefits?.map((ben: string, idx: number) => <List.Item key={idx}>{ben}</List.Item>)}
          </List>

          {/* Карточка лидера */}
          <Box style={{
            display: 'flex', gap: '24px', alignItems: 'center',
            backgroundColor: 'white', borderRadius: '16px', padding: '24px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.05)', maxWidth: '500px', marginBottom: '80px'
          }}>
            <Box style={{ position: 'relative', width: '120px', height: '140px', backgroundColor: '#1A235E', borderRadius: '12px' }}>
              <Box style={{ position: 'absolute', top: 0, left: '15px', right: 0, bottom: 0, overflow: 'hidden', borderRadius: '0 12px 12px 0' }}>
                <Image src={club.leader_image} alt={club.leader_name} fill style={{ objectFit: 'cover' }} unoptimized />
              </Box>
            </Box>
            <Box flex={1}>
              <Title order={3} style={{ fontSize: '22px' }} c="#1A235E" mb={8}>{club.leader_name}</Title>
              <Text c="dimmed" fz="13px" mb={12} lh={1.4}>{club.leader_role}</Text>
              <Text c="dimmed" fz="13px">{club.leader_email}</Text>
            </Box>
          </Box>

          {/* ФОРМА */}
          <Box style={{
            maxWidth: '700px', margin: '0 auto',
            backgroundColor: 'white', borderRadius: '24px', padding: '60px 40px',
            boxShadow: '0 20px 50px rgba(0,0,0,0.05)', border: '1px solid #f1f3f5'
          }}>
            <Title order={2} ta="center" c="#212529" style={{ fontSize: '32px' }} mb={40}>
              Вступай в команду!
            </Title>

            <Box style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

              <Box>
                <Text fw={500} size="sm" mb={8} c={errors.name ? '#fa5252' : '#212529'}>
                  Как к вам обращаться?
                </Text>
                <TextInput
                    placeholder={errors.name ? "Это поле обязательно." : "Иванов Иван"}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    styles={inputStyles(errors.name)}
                    onFocus={() => setErrors({ ...errors, name: false })}
                />
              </Box>

              <Box>
                <Text fw={500} size="sm" mb={8} c={errors.group ? '#fa5252' : '#212529'}>
                  Группа / Курс:
                </Text>
                <Select
                    placeholder={errors.group ? "Это поле обязательно." : "Выберите группу"}
                    data={groupOptions}
                    value={formData.group || null}
                    onChange={(val) => setFormData({ ...formData, group: val || '' })}
                    styles={inputStyles(errors.group)}
                    onFocus={() => setErrors({ ...errors, group: false })}
                />
              </Box>

              <Box>
                <Text fw={500} size="sm" mb={8} c={errors.contact ? '#fa5252' : '#212529'}>
                  Контакт в Telegram/WhatsApp
                </Text>
                <TextInput
                    placeholder="@username или +996XXXXXXXXX"
                    value={formData.contact}
                    onChange={(e) => handleContactChange(e.target.value)}
                    error={errors.contact ? "Введите @username или номер в формате +996XXXXXXXXX" : undefined}
                    styles={inputStyles(errors.contact)}
                    onFocus={() => setErrors({ ...errors, contact: false })}
                />
              </Box>

              <Box>
                <Text fw={500} size="sm" mb={8} c={errors.directions ? '#fa5252' : '#212529'}>
                  Выбери своё направление (можно несколько)
                </Text>
                <MultiSelect
                    placeholder={errors.directions ? "Это поле обязательно." : "Выберите направление"}
                    data={clubOptions}
                    value={formData.directions}
                    onChange={(val) => setFormData({ ...formData, directions: val })}
                    styles={inputStyles(errors.directions)}
                    onFocus={() => setErrors({ ...errors, directions: false })}
                />
              </Box>

              <Box mt={20}>
                {isSuccess ? (
                    <Box ta="center">
                      <Button fullWidth size="lg" radius="xl"
                              style={{ backgroundColor: '#9aa5e9', color: '#1A235E', padding: '0', height: '54px', marginBottom: '16px' }}>
                        Заявка отправлена! Почти в команде!
                      </Button>
                      <Text c="dimmed" size="sm" lh={1.6}>
                        Твоя заявка успешно отправлена и уже летит в наш штаб. Мы изучим её и напишем тебе в Telegram/WhatsApp в течение <strong>24 часов.</strong><br />
                        А пока подписывайся на наш канал, чтобы быть в курсе всех движей)
                      </Text>
                    </Box>
                ) : isAlreadyInThisClub ? (
                    <Box ta="center">
                      <Text c="#1A235E" fw={600} size="md" mb={16}>Ты уже состоишь в этом клубе</Text>
                      <Group justify="center" gap={16}>
                        <Button component={Link} href="/students/profile" radius="xl" size="md"
                                style={{ backgroundColor: '#1A235E', color: '#fff', padding: '0 32px', height: 48 }}>
                          Перейти в профиль
                        </Button>
                        <Button radius="xl" size="md" variant="outline" color="red"
                                style={{ padding: '0 32px', height: 48 }} onClick={handleLeave}
                                loading={submitting} disabled={submitting}>
                          Покинуть клуб
                        </Button>
                      </Group>
                    </Box>
                ) : (
                    <Button fullWidth size="lg" radius="xl" color="#FFD700" c="#212529"
                            style={{ height: '54px' }} onClick={handleSubmit}
                            loading={submitting} disabled={submitting}>
                      Отправить заявку
                    </Button>
                )}
              </Box>

            </Box>
          </Box>

        </Container>
      </div>
  );
}
