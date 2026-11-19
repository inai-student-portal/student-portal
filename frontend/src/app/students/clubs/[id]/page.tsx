"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { Container, Title, Text, Group, Box, Grid, List, TextInput, Button } from '@mantine/core';
import { IconSchool } from '@tabler/icons-react';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import Link from 'next/link';

import { clubPath, withClubReturnPath } from '@/lib/account-navigation';
import { APIRequestError, clubsAPI, getImageUrl } from '@/lib/api';

type MembershipState = 'loading' | 'guest' | 'student' | 'staff' | 'password' | 'unavailable';

const validateContact = (value: string): boolean => {
  const telegramRegex = /^@[a-zA-Z0-9_]{3,32}$/;
  const phoneRegex = /^\+996\d{9}$/;
  return telegramRegex.test(value) || phoneRegex.test(value);
};

export default function ClubDetailsPage() {
  const params = useParams();
  const currentId = params?.id as string;
  // Changing clubs must discard the previous club's form and in-flight state.
  return <ClubDetails key={currentId} currentId={currentId} />;
}

function membershipStateFromError(error: unknown): MembershipState {
  if (error instanceof APIRequestError && error.status === 401) return 'guest';
  if (error instanceof APIRequestError && error.status === 403) {
    return error.message === 'Password update required' ? 'password' : 'staff';
  }
  return 'unavailable';
}

function ClubDetails({ currentId }: { currentId: string }) {
  const { msg } = useLocale();

  const [club, setClub] = useState<any>(null);
  const [myClubs, setMyClubs] = useState<any[]>([]);
  const [membershipState, setMembershipState] = useState<MembershipState>('loading');
  const [loadingClub, setLoadingClub] = useState(true);
  const [contact, setContact] = useState('');
  const [contactError, setContactError] = useState('');
  const [actionError, setActionError] = useState('');
  const [loadError, setLoadError] = useState<'missing' | 'unavailable' | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    // These requests belong to one keyed club page. Late responses from an
    // old slug must never overwrite the selected club or its membership.
    void clubsAPI.getClubBySlug(currentId)
      .then(data => { if (active) setClub(data); })
      .catch(error => {
        if (active) setLoadError(
          error instanceof APIRequestError && error.status === 404 ? 'missing' : 'unavailable'
        );
      })
      .finally(() => { if (active) setLoadingClub(false); });

    void clubsAPI.getMyClubs()
      .then(data => {
        if (!active) return;
        setMyClubs(data);
        setMembershipState('student');
      })
      .catch(error => {
        if (!active) return;
        setMyClubs([]);
        setMembershipState(membershipStateFromError(error));
      });
    return () => { active = false; };
  }, [currentId]);

  const loadClubData = async () => {
    setLoadingClub(true);
    setLoadError(null);
    try {
      const clubData = await clubsAPI.getClubBySlug(currentId);
      setClub(clubData);
    } catch (error) {
      setLoadError(error instanceof APIRequestError && error.status === 404 ? "missing" : "unavailable");
    } finally {
      setLoadingClub(false);
    }
  };

  const loadMyClubs = async () => {
    setMembershipState('loading');
    try {
      setMyClubs(await clubsAPI.getMyClubs());
      setMembershipState('student');
    } catch (error) {
      // A guest must sign in, staff can't apply, and transient errors can retry.
      setMyClubs([]);
      setMembershipState(membershipStateFromError(error));
    }
  };

  if (loadingClub) {
    return <Container size="lg" py={80} role="status">{msg("Загрузка...")}</Container>;
  }

  if (loadError === 'missing') {
    return <Container size="lg" py={80}>
      <Text role="status" mb="md">{msg("Страница клуба пока не опубликована.")}</Text>
      <Button component={Link} href="/students/clubs">{msg("Студенческие клубы")}</Button>
    </Container>;
  }

  if (loadError || !club) {
    return (
      <Container size="lg" py={80}>
        <Text role="alert" mb="md">{msg("Не удалось загрузить сведения о клубе. Возможно, он больше не опубликован или сервис недоступен.")}</Text>
        <Button onClick={() => void loadClubData()}>{msg("Попробовать снова")}</Button>
      </Container>
    );
  }

  const membership = myClubs.find(c => c.club_id === club.id);

  const handleSubmit = async () => {
    setActionError('');
    if (membershipState !== 'student' || submitting) return;
    if (!validateContact(contact.trim())) {
      setContactError('Введите @username или номер +996XXXXXXXXX');
      return;
    }
    setContactError('');
    setSubmitting(true);
    try {
      // The backend stores exactly the selected club and supplied contact.
      // Do not request details the API cannot persist.
      await clubsAPI.joinClub(club.id, contact.trim());
      await loadMyClubs();
      setIsSuccess(true);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Не удалось отправить заявку");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrLeave = async () => {
    if (!membership || membershipState !== 'student' || submitting) return;
    setActionError('');
    setSubmitting(true);
    try {
      if (membership.status === 'pending') {
        await clubsAPI.cancelApplication(club.id);
      } else if (membership.status === 'active') {
        await clubsAPI.leaveClub(club.id);
      }
      setIsSuccess(false);
      await loadMyClubs();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Не удалось обновить заявку");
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
              <Text c="dimmed" fw={500} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>{msg("Студентам")}</Text>
              <Text c="dimmed" fw={500} size="sm" tt="uppercase"> / </Text>
              <Text component={Link} href="/students/senate" c="dimmed" fw={500} size="sm" tt="uppercase"
                    style={{ letterSpacing: '1px' }} className="hover:text-[#1A235E]">
                {msg("Студенческий сенат")}
              </Text>
              <Text c="dimmed" fw={500} size="sm" tt="uppercase"> / </Text>
              <Text c="#1A235E" fw={600} size="sm" tt="uppercase" style={{ letterSpacing: '1px' }}>
                {club.name}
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

          {club.description && (
            <Text c="#495057" size="lg" lh={1.7} mb={48}>{club.description}</Text>
          )}

          {!!club.activities?.length && <>
          <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>{msg("Основные направления деятельности")}</Title>
          <List spacing="sm" size="md" c="#495057" mb={60} style={{ paddingLeft: '20px' }}>
            {club.activities?.map((act: string, idx: number) => <List.Item key={idx}>{act}</List.Item>)}
          </List>

          </>}

          {(club.quote || club.image_url) && (
          <Grid gutter={60} align="center" mb={60}>
            {club.quote && <Grid.Col span={{ base: 12, md: 7 }}>
              <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>{msg("Почему стоит вступить в клуб?")}</Title>
              <Box style={{ borderLeft: '4px solid #1A235E', paddingLeft: '20px' }}>
                <Text c="#495057" size="md" lh={1.7}>{club.quote}</Text>
              </Box>
            </Grid.Col>}
            <Grid.Col span={{ base: 12, md: 5 }}>
              <Box style={{ position: 'relative', width: '100%', height: '250px' }}>
                {club.image_url ? <Image src={getImageUrl(club.image_url)} alt={msg("Изображение клуба {0}", club.name)} fill style={{ objectFit: 'contain' }} unoptimized /> : <Box className="h-full flex items-center justify-center bg-gray-50 rounded-lg"><Text c="dimmed">{msg("Фото клуба пока не добавлено")}</Text></Box>}
              </Box>
            </Grid.Col>
          </Grid>)}

          {!!club.benefits?.length && <>
          <Title order={2} style={{ fontSize: '22px' }} c="#212529" mb={24}>{msg("Что это дает студенту?")}</Title>
          <List spacing="sm" size="md" c="#495057" mb={80} style={{ paddingLeft: '20px' }}>
            {club.benefits?.map((ben: string, idx: number) => <List.Item key={idx}>{ben}</List.Item>)}
          </List>

          </>}

          {(club.leader_name || club.leader_teacher_id) && (
          <Box style={{
            display: 'flex', gap: '24px', alignItems: 'center',
            backgroundColor: 'white', borderRadius: '16px', padding: '24px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.05)', maxWidth: '500px', marginBottom: '80px'
          }}>
            <Box style={{ position: 'relative', width: '120px', height: '140px', backgroundColor: '#1A235E', borderRadius: '12px' }}>
              <Box style={{ position: 'absolute', top: 0, left: '15px', right: 0, bottom: 0, overflow: 'hidden', borderRadius: '0 12px 12px 0' }}>
                {club.leader_image ? <Image src={getImageUrl(club.leader_image)} alt={club.leader_name || msg("Представитель клуба")} fill style={{ objectFit: 'cover' }} unoptimized /> : <Box className="h-full flex items-center justify-center text-white"><IconSchool size={36} /></Box>}
              </Box>
            </Box>
            <Box flex={1}>
              <Title order={3} style={{ fontSize: '22px' }} c="#1A235E" mb={8}>{club.leader_teacher_id
                ? <Link className="underline" href={'/about/organigram/' + club.leader_teacher_id}>
                    {club.leader_name || msg("Профиль руководителя")}
                  </Link> : club.leader_name}</Title>
              <Text c="dimmed" fz="13px" mb={12} lh={1.4}>{club.leader_role}</Text>
              <Text c="dimmed" fz="13px">{club.leader_email}</Text>
            </Box>
          </Box>)}

          {/* A club application saves only the selected club and a contact method. */}
          <Box style={{ maxWidth: '700px', margin: '0 auto', backgroundColor: 'white', borderRadius: '24px', padding: '40px 32px', boxShadow: '0 20px 50px rgba(0,0,0,0.05)', border: '1px solid #f1f3f5' }}>
            <Title order={2} ta="center" c="#212529" style={{ fontSize: '30px' }} mb={24}>
              {msg("Вступить в клуб")}
            </Title>
            {actionError && <Text role="alert" c="red" mb="md">{msg(actionError)}</Text>}
            {membershipState === 'loading' ? (
              <Text ta="center" role="status">{msg("Загрузка...")}</Text>
            ) : membershipState === 'guest' ? (
              <Box ta="center">
                <Text mb="sm">{msg("Войдите в аккаунт, чтобы подать заявку в клуб.")}</Text>
                <Button component={Link} href={withClubReturnPath("/login", clubPath(currentId))}>{msg("Войти")}</Button>
              </Box>
            ) : membershipState === 'staff' ? (
              <Text ta="center">{msg("Подать заявку в клуб могут только студенты.")}</Text>
            ) : membershipState === 'password' ? (
              <Box ta="center">
                <Text mb="sm">{msg("Чтобы продолжить, смените временный пароль.")}</Text>
                <Button component={Link} href={withClubReturnPath("/change-password", clubPath(currentId))}>{msg("Изменить пароль")}</Button>
              </Box>
            ) : membershipState === 'unavailable' ? (
              <Box role="alert" ta="center">
                <Text c="red" size="sm" mb="sm">{msg("Не удалось проверить статус заявки. Повторите загрузку.")}</Text>
                <Button variant="light" onClick={() => void loadMyClubs()}>{msg("Повторить проверку")}</Button>
              </Box>
            ) : isSuccess ? (
              <Text role="status" ta="center" c="teal">{msg("Заявка сохранена и ожидает решения администратора. Проверить её статус можно в личном кабинете.")}</Text>
            ) : membership ? (
              <Box ta="center">
                <Text fw={600} c="#1A235E" mb="md">
                  {membership.status === 'pending' ? msg("Заявка на рассмотрении") : msg("Вы состоите в этом клубе")}
                </Text>
                <Group justify="center">
                  <Button component={Link} href="/students/profile" variant="outline" color="#1A235E">{msg("Личный кабинет")}</Button>
                  <Button variant="outline" color="red" loading={submitting} onClick={handleCancelOrLeave}>
                    {membership.status === 'pending' ? msg("Отменить заявку") : msg("Покинуть клуб")}
                  </Button>
                </Group>
              </Box>
            ) : (
              <Box>
                <Text mb="sm" c="dimmed" size="sm">{msg("Для заявки требуется только контакт. Имя и учебная группа берутся из вашей учётной записи.")}</Text>
                <TextInput label={msg("Контакт в Telegram или WhatsApp")} placeholder={msg("@username или +996XXXXXXXXX")}
                  value={contact} onChange={event => { setContact(event.currentTarget.value); setContactError(''); }}
                  error={msg(contactError)} styles={inputStyles(!!contactError)} mb="lg" />
                <Button fullWidth size="lg" color="#141A51" loading={submitting}
                  disabled={submitting} onClick={handleSubmit}>{msg("Отправить заявку")}</Button>
              </Box>
            )}
          </Box>

        </Container>
      </div>
  );
}
