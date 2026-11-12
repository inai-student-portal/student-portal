'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, Button, Group, Paper, PasswordInput, Select, Stack, Text, TextInput, Title } from '@mantine/core';
import { adminAPI, authAPI } from '@/lib/api';
import { assignableRoleOptions } from '@/lib/user-roles';

type FormState = {
  email: string; password: string; full_name: string; short_name: string;
  role: string; course: string; group: string; direction: string;
};

export default function CreateUserPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>({
    email: '', password: '', full_name: '', short_name: '',
    role: 'student', course: '', group: '', direction: '',
  });
  const [actorRole, setActorRole] = useState('admin');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void authAPI.getMe().then((actor: { role: string }) => setActorRole(actor.role))
      .catch(() => setError('Не удалось проверить права администратора.'));
  }, []);

  function update(key: keyof FormState, value: string) {
    setForm(previous => ({ ...previous, [key]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError('');
    if (!form.email.trim() || !form.full_name.trim() || form.password.length < 12) {
      setError('Укажите email, ФИО и пароль длиной не менее 12 символов.');
      return;
    }
    if (!assignableRoleOptions(actorRole).some(item => item.value === form.role)) {
      setError('Недостаточно прав для назначения выбранной роли.');
      return;
    }
    setSaving(true);
    try {
      await adminAPI.createUser({
        ...form, email: form.email.trim(), full_name: form.full_name.trim(),
        short_name: form.short_name.trim(), course: form.course.trim(),
        group: form.group.trim(), direction: form.direction.trim(),
        is_active: true,
      });
      router.push('/admin/users');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось создать пользователя.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[800px] mx-auto space-y-6">
      <Title order={1} size="h2">Создать пользователя</Title>
      <Text c="dimmed" size="sm">
        Создавайте учётные записи только по утверждённой политике INAI.
        Временный пароль передавайте пользователю через безопасный согласованный канал. При первом входе потребуется выбрать собственный пароль.
      </Text>
      <Paper withBorder p="xl" radius="md">
        <form onSubmit={submit}>
          <Stack gap="md">
            {error && <Alert color="red" role="alert">{error}</Alert>}
            <TextInput label="Email" type="email" required value={form.email}
              onChange={event => update('email', event.currentTarget.value)} />
            <PasswordInput label="Временный пароль" required minLength={12}
              description="Не менее 12 символов. Не используйте общий пароль для нескольких аккаунтов."
              value={form.password} onChange={event => update('password', event.currentTarget.value)} />
            <TextInput label="ФИО" required value={form.full_name}
              onChange={event => update('full_name', event.currentTarget.value)} />
            <TextInput label="Краткое имя" value={form.short_name}
              onChange={event => update('short_name', event.currentTarget.value)} />
            <Select label="Роль" required value={form.role} data={assignableRoleOptions(actorRole)}
              onChange={value => update('role', value || 'student')} />
            <TextInput label="Курс" value={form.course}
              onChange={event => update('course', event.currentTarget.value)} />
            <TextInput label="Группа" value={form.group}
              onChange={event => update('group', event.currentTarget.value)} />
            <TextInput label="Направление" value={form.direction}
              onChange={event => update('direction', event.currentTarget.value)} />
            <Group justify="flex-end">
              <Button component={Link} href="/admin/users" variant="default">Отмена</Button>
              <Button type="submit" loading={saving} color="#141A51">Создать пользователя</Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </div>
  );
}
