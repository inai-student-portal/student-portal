"use client";

import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Group, Paper, Select, Stack, Text, TextInput, Title } from "@mantine/core";
import { adminAPI, clubsAPI } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";

export function ClubRoster({ clubId, allowAssignments = false }: { clubId: number; allowAssignments?: boolean }) {
  const { msg } = useLocale();
  const [members, setMembers] = useState<{ id: number; student_name: string }[]>([]);
  const [moderators, setModerators] = useState<{ id: number; name: string }[]>([]);
  const [candidates, setCandidates] = useState<{ value: string; label: string }[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    const rows = await clubsAPI.members(clubId);
    const moderators = allowAssignments ? await clubsAPI.moderators(clubId) : [];
    setMembers(rows); setModerators(moderators);
  }, [clubId, allowAssignments]);
  async function refresh() {
    setBusy(true); setError("");
    try { await load(); setLoaded(true); }
    catch { setError(msg("Не удалось загрузить состав клуба.")); }
    finally { setBusy(false); }
  }
  async function mutate(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); await load(); setSelected(null); }
    catch (e) { setError(e instanceof Error ? msg(e.message) : msg("Не удалось сохранить изменения.")); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!allowAssignments || !loaded || search.trim().length < 2) return;
    let active = true;
    const timer = setTimeout(() => {
      void adminAPI.listUsers({ role: "student", search: search.trim(), limit: 15 }).then(
        (rows: { id: number; full_name: string; email: string; is_active: boolean }[]) => {
          if (active) setCandidates(rows.filter(r => r.is_active).map(r => ({ value: String(r.id), label: r.full_name + " · " + r.email })));
        },
      ).catch(() => { if (active) setError("Не удалось найти студентов."); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [search, allowAssignments, loaded]);

  return <Paper withBorder p="md"><Stack gap="sm">
    <Group justify="space-between">
      <Title order={3}>{msg("Участники клуба")}</Title>
      <Button type="button" variant="light" loading={busy} onClick={() => void refresh()}>{msg(loaded ? "Обновить" : "Показать участников")}</Button>
    </Group>
    {error && <Alert color="red" role="alert">{msg(error)}</Alert>}
    {loaded && <>
      {!members.length && <Text c="dimmed">{msg("Активных участников нет.")}</Text>}
      {members.map(member => <Group key={member.id} justify="space-between">
        <Text>{member.student_name}</Text>
        <Button type="button" size="xs" color="red" variant="light" disabled={busy} onClick={() => {
          if (window.confirm(msg("Исключить участника из клуба?"))) void mutate(() => clubsAPI.removeMember(clubId, member.id));
        }}>{msg("Исключить")}</Button>
      </Group>)}
      {allowAssignments && <>
        <Title order={4}>{msg("Модераторы этого клуба")}</Title>
        {moderators.map(member => <Group key={member.id} justify="space-between">
          <Text>{member.name}</Text>
          <Button type="button" size="xs" variant="light" disabled={busy}
            onClick={() => void mutate(() => clubsAPI.setModerator(clubId, member.id, false))}>{msg("Отозвать право")}</Button>
        </Group>)}
        <TextInput label={msg("Поиск студента по имени или email")} value={search}
          onChange={e => { setSearch(e.currentTarget.value); setCandidates([]); setSelected(null); }} />
        <Group align="end">
          <Select label={msg("Студент")} data={candidates} value={selected} onChange={setSelected} />
          <Button type="button" disabled={busy || !selected} onClick={() => selected && void mutate(() => clubsAPI.setModerator(clubId, Number(selected), true))}>{msg("Назначить модератором")}</Button>
        </Group>
      </>}
    </>}
  </Stack></Paper>;
}
