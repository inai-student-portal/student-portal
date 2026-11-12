'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Alert, Button, Group, Loader, Paper, Select, Stack, Text, TextInput, Title } from '@mantine/core';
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
    </div>
  );
}
