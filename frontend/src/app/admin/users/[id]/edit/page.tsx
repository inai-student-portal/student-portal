'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { DirectionSelect } from "@/components/admin/DirectionSelect";
import { useLocale } from "@/components/layout/LocaleProvider";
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
  const { msg } = useLocale();
  const params = useParams();
  const id = Number(params?.id);
  const router = useRouter();
  const [form, setForm] = useState<UserForm | null>(null);
  const [inactive, setInactive] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [originalRole, setOriginalRole] = useState<string>();
  const [actorRole, setActorRole] = useState('admin');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt, setLoadAttempt] = useState(0);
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
      void Promise.resolve().then(() => {
        setError('Неверный идентификатор пользователя.');
        setLoading(false);
      });
      return;
    }
    void Promise.all([adminAPI.getUser(id), authAPI.getMe()])
      .then(([user, actor]) => {
        if (!active) return;
        setActorRole(actor.role);
        setOriginalRole(user.role);
        setInactive(!user.is_active);
        setForm({
          email: user.email ?? '', full_name: user.full_name ?? '',
          short_name: user.short_name ?? '', role: user.role ?? 'student',
          course: user.course ?? '', group: user.group ?? '',
          direction: user.direction ?? '',
        });
      }).catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : "Не удалось загрузить профиль.");
      }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, loadAttempt]);

  function update(key: keyof UserForm, value: string) {
    setForm(previous => previous ? { ...previous, [key]: value } : previous);
  }

  const isPrivileged = USER_ROLE_OPTIONS.some(item => item.value === form?.role && item.privileged);
  const mayEdit = actorRole === 'superadmin' || !isPrivileged;
  const options = assignableRoleOptions(actorRole, originalRole);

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
      editorChanged(false);
      router.push('/admin/users');
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить пользователя.");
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
    if (!window.confirm(msg("Сбросить пароль пользователя? Все его текущие сессии будут завершены."))) return;
    setResetBusy(true);
    try {
      await adminAPI.resetUserPassword(id, resetOperatorPassword, resetPassword);
      setResetOperatorPassword('');
      setResetPassword('');
      setResetConfirm('');
      setResetSuccess(true);
    } catch (cause) {
      setResetError(cause instanceof Error ? cause.message : "Не удалось восстановить доступ.");
    } finally {
      setResetBusy(false);
    }
  }

  if (loading) return <div role="status" className="p-8"><Loader size="sm" />{" " + msg("Загрузка пользователя…")}</div>;
  if (!form) return <div className="space-y-3">
    <Alert color="red" role="alert">{msg(error) || msg("Пользователь не найден.")}</Alert>
    {Number.isInteger(id) && id > 0 && <Button onClick={() => {
      setError("");
      setLoading(true);
      setLoadAttempt(attempt => attempt + 1);
    }}>{msg("Повторить загрузку")}</Button>}
  </div>;

  async function permanentlyDelete() {
    if (!inactive || actorRole !== "superadmin" || deleting || !form) return;
    const confirmation = window.prompt(msg("Удаление необратимо. Резюме и записи об участии в клубах также будут удалены. Введите email аккаунта для подтверждения."));
    if (confirmation !== form.email) return;
    setDeleting(true);
    try { await adminAPI.deleteUserPermanently(id); router.push("/admin/users"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : msg("Не удалось удалить аккаунт.")); }
    finally { setDeleting(false); }
  }

  return (
    <div className="max-w-[800px] mx-auto space-y-6">
      <Title order={1} size="h2">{msg("Редактировать пользователя")}</Title>
      <Text c="dimmed" size="sm">{msg("Текущая роль:") + " "}{msg(displayUserRole(form.role).label)}</Text>
      {!mayEdit && <Alert color="yellow" role="alert">
        {msg("Редактировать сотрудников с привилегиями может только суперадминистратор.")}
      </Alert>}
      <Paper withBorder p="xl" radius="md">
        <form data-admin-editor onSubmit={submit}>
          <Stack gap="md">
            {inactive && actorRole === "superadmin" && <Button type="button" color="red" variant="outline" loading={deleting}
        onClick={() => void permanentlyDelete()}>{msg("Удалить аккаунт навсегда")}</Button>}
      {error && <Alert color="red" role="alert">{msg(error)}</Alert>}
            <TextInput label="Email" required type="email" disabled={!mayEdit}
              value={form.email} onChange={event => update('email', event.currentTarget.value)} />
            <TextInput label={msg("ФИО")} required disabled={!mayEdit}
              value={form.full_name} onChange={event => update('full_name', event.currentTarget.value)} />
            <TextInput label={msg("Краткое имя")} disabled={!mayEdit}
              value={form.short_name} onChange={event => update('short_name', event.currentTarget.value)} />
            <Select label={msg("Роль")} data={options.map(item => ({ ...item, label: msg(item.label) }))} value={form.role} disabled={!mayEdit}
              onChange={value => update('role', value || form.role)} />
            <TextInput label={msg("Курс")} disabled={!mayEdit}
              value={form.course} onChange={event => update('course', event.currentTarget.value)} />
            <TextInput label={msg("Группа")} disabled={!mayEdit}
              value={form.group} onChange={event => update('group', event.currentTarget.value)} />
            <DirectionSelect value={form.direction} onChange={value => update("direction", value)} disabled={!mayEdit} />
            <Group justify="flex-end">
              <Button component={Link} href="/admin/users" variant="default">{msg("Назад")}</Button>
              <Button type="submit" disabled={!mayEdit} loading={saving} color="#141A51">
                {msg("Сохранить изменения")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
      {mayEdit && (
        <Paper withBorder p="xl" radius="md">
          <Stack gap="sm">
            <Title order={2} size="h3">{msg("Восстановить доступ к аккаунту")}</Title>
            <Text size="sm" c="dimmed">
              {msg("Только после проверки личности по правилам INAI. Восстановление завершит все существующие сеансы пользователя; подключённая MFA останется активной.")}
            </Text>
            {resetError && <Alert role="alert" color="red">{resetError}</Alert>}
            {resetSuccess && <Alert role="status" color="teal">
              {msg("Пароль изменён и старые сессии отозваны. Передайте новый пароль пользователю по безопасному каналу и попросите сменить после входа.")}
            </Alert>}
            <form data-admin-editor onSubmit={handleResetPassword}>
              <Stack gap="md">
                <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }} label={msg("Ваш текущий пароль администратора")} required
                  value={resetOperatorPassword} onChange={event => setResetOperatorPassword(event.currentTarget.value)}
                  autoComplete="current-password" />
                <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }} label={msg("Новый пароль пользователя")} required minLength={12} maxLength={72}
                  value={resetPassword} onChange={event => setResetPassword(event.currentTarget.value)}
                  autoComplete="new-password" />
                <PasswordInput visibilityToggleButtonProps={{ "aria-label": msg("Показать или скрыть пароль") }} label={msg("Подтвердите новый пароль пользователя")} required
                  value={resetConfirm} onChange={event => setResetConfirm(event.currentTarget.value)}
                  autoComplete="new-password" />
                <Group justify="flex-end">
                  <Button type="submit" loading={resetBusy} color="red">
                    {msg("Сбросить пароль пользователя")}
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
