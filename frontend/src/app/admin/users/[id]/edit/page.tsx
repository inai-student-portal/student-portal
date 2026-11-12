'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Alert, Button, Group, Loader, Paper, PasswordInput, Select, Stack, Text, TextInput, Title } from '@mantine/core';
import { adminAPI, authAPI } from '@/lib/api';
import { assignableRoleOptions, displayUserRole, USER_ROLE_OPTIONS } from '@/lib/user-roles';

type UserForm = {
  email: string; full_name: string; short_name: string;
  role: string; course: string; group: string; direction: string;
};

export default function EditUserPage() {
  const params = useParams();
  const id = Number(params?.id);
  const router = useRouter();
  const [form, setForm] = useState<UserForm | null>(null);
  const [actorRole, setActorRole] = useState('admin');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetOperatorPassword, setResetOperatorPassword] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);


  useEffect(() => {
    let active = true;
    if (!Number.isInteger(id) || id <= 0) {
      setError('Неверный идентификатор пользователя.');
      setLoading(false);
      return;
    }
    void Promise.all([adminAPI.getUser(id), authAPI.getMe()])
      .then(([user, actor]) => {
        if (!active) return;
        setActorRole(actor.role);
        setForm({
          email: user.email ?? '', full_name: user.full_name ?? '',
          short_name: user.short_name ?? '', role: user.role ?? 'student',
          course: user.course ?? '', group: user.group ?? '',
          direction: user.direction ?? '',
        });
      }).catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Не удалось загрузить профиль.');
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  function update(key: keyof UserForm, value: string) {
    setForm(previous => previous ? { ...previous, [key]: value } : previous);
  }

  const isPrivileged = USER_ROLE_OPTIONS.some(item => item.value === form?.role && item.privileged);
  const mayEdit = actorRole === 'superadmin' || !isPrivileged;
  const options = actorRole === 'superadmin'
    ? assignableRoleOptions(actorRole)
    : assignableRoleOptions(actorRole);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !mayEdit || saving) return;
    setError('');
    if (!form.email.trim() || !form.full_name.trim()) {
      setError('Email и ФИО обязательны.');
      return;
    }
    if (!options.some(item => item.value === form.role)) {
      setError('Недостаточно прав для назначения роли.');
      return;
    }
    setSaving(true);
    try {
      await adminAPI.updateUser(id, {
        email: form.email.trim(), full_name: form.full_name.trim(),
        short_name: form.short_name.trim(), role: form.role,
        course: form.course.trim(), group: form.group.trim(), direction: form.direction.trim(),
      });
      router.push('/admin/users');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить пользователя.');
    } finally {
      setSaving(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !mayEdit || resetBusy) return;
    setResetError('');
    setResetSuccess(false);
    const bytes = new TextEncoder().encode(resetPassword).length;
    if (resetPassword.length < 12 || resetPassword.length > 72 || bytes > 72) {
      setResetError('Новый пароль должен содержать от 12 до 72 символов и не превышать 72 байта.');
      return;
    }
    if (!resetOperatorPassword || resetConfirm !== resetPassword) {
      setResetError('Подтвердите свой пароль и убедитесь, что новые пароли совпадают.');
      return;
    }
    if (!window.confirm('Сбросить пароль пользователя? Все его текущие сессии будут завершены.')) return;
    setResetBusy(true);
    try {
      await adminAPI.resetUserPassword(id, resetOperatorPassword, resetPassword);
      setResetOperatorPassword('');
      setResetPassword('');
      setResetConfirm('');
      setResetSuccess(true);
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : 'Не удалось восстановить доступ.');
    } finally {
      setResetBusy(false);
    }
  }

  if (loading) return <div role="status" className="p-8"><Loader size="sm" /> Загрузка пользователя…</div>;
  if (!form) return <Alert color="red" role="alert">{error || 'Пользователь не найден.'}</Alert>;

  return (
    <div className="max-w-[800px] mx-auto space-y-6">
      <Title order={1} size="h2">Редактировать пользователя</Title>
      <Text c="dimmed" size="sm">Текущая роль: {displayUserRole(form.role).label}</Text>
      {!mayEdit && <Alert color="yellow" role="alert">
        Редактировать сотрудников с привилегиями может только суперадминистратор.
      </Alert>}
      <Paper withBorder p="xl" radius="md">
        <form onSubmit={submit}>
          <Stack gap="md">
            {error && <Alert color="red" role="alert">{error}</Alert>}
            <TextInput label="Email" required type="email" disabled={!mayEdit}
              value={form.email} onChange={event => update('email', event.currentTarget.value)} />
            <TextInput label="ФИО" required disabled={!mayEdit}
              value={form.full_name} onChange={event => update('full_name', event.currentTarget.value)} />
            <TextInput label="Краткое имя" disabled={!mayEdit}
              value={form.short_name} onChange={event => update('short_name', event.currentTarget.value)} />
            <Select label="Роль" data={options} value={form.role} disabled={!mayEdit}
              onChange={value => update('role', value || form.role)} />
            <TextInput label="Курс" disabled={!mayEdit}
              value={form.course} onChange={event => update('course', event.currentTarget.value)} />
            <TextInput label="Группа" disabled={!mayEdit}
              value={form.group} onChange={event => update('group', event.currentTarget.value)} />
            <TextInput label="Направление" disabled={!mayEdit}
              value={form.direction} onChange={event => update('direction', event.currentTarget.value)} />
            <Group justify="flex-end">
              <Button component={Link} href="/admin/users" variant="default">Назад</Button>
              <Button type="submit" disabled={!mayEdit} loading={saving} color="#141A51">
                Сохранить изменения
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
      {mayEdit && (
        <Paper withBorder p="xl" radius="md">
          <Stack gap="sm">
            <Title order={2} size="h3">Восстановить доступ к аккаунту</Title>
            <Text size="sm" c="dimmed">
              Только после проверки личности по правилам INAI. Восстановление завершит
              все существующие сеансы пользователя; подключённая MFA останется активной.
            </Text>
            {resetError && <Alert role="alert" color="red">{resetError}</Alert>}
            {resetSuccess && <Alert role="status" color="teal">
              Пароль изменён и старые сессии отозваны. Передайте новый пароль
              пользователю по безопасному каналу и попросите сменить после входа.
            </Alert>}
            <form onSubmit={handleResetPassword}>
              <Stack gap="md">
                <PasswordInput label="Ваш текущий пароль администратора" required
                  value={resetOperatorPassword} onChange={event => setResetOperatorPassword(event.currentTarget.value)}
                  autoComplete="current-password" />
                <PasswordInput label="Новый пароль пользователя" required minLength={12} maxLength={72}
                  value={resetPassword} onChange={event => setResetPassword(event.currentTarget.value)}
                  autoComplete="new-password" />
                <PasswordInput label="Подтвердите новый пароль пользователя" required
                  value={resetConfirm} onChange={event => setResetConfirm(event.currentTarget.value)}
                  autoComplete="new-password" />
                <Group justify="flex-end">
                  <Button type="submit" loading={resetBusy} color="red">
                    Сбросить пароль пользователя
                  </Button>
                </Group>
              </Stack>
            </form>
          </Stack>
        </Paper>
      )}
    </div>
  );
}
