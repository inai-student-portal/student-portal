"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from "react";
import { Badge, Button, Card, Group, Select, Stack, Table, Text, Title } from "@mantine/core";
import { clubsAPI, moderationAPI, type ClubApplicationRecord } from "@/lib/api";
import { useAdminPagedList } from "@/hooks/useAdminPagedList";

const labels: Record<string, string> = {
  active: "Одобрена", rejected: "Отклонена", removed: "Участие прекращено", club_closed: "Приём заявок в клуб закрыт",
};

export default function ClubApplicationsPage() {
  const { msg, formatLocale } = useLocale();
  const [clubId, setClubId] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [clubs, setClubs] = useState<{ id: number; name: string }[]>([]);
  const [working, setWorking] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const { records, loading, error, hasMore, loadingMore, moreError, loadMore, reload } =
    useAdminPagedList<ClubApplicationRecord>(JSON.stringify([clubId, history]),
      (skip, limit) => moderationAPI.clubApplications({ clubId, history, skip, limit }));
  useEffect(() => {
    let active = true;
    void clubsAPI.managedClubs().then(rows => { if (active) setClubs(rows); }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function decide(id: number, decision: "approve" | "reject") {
    if (working !== null || loading || error) return;
    setWorking(id); setNotice(""); setActionError("");
    try {
      await moderationAPI.decideClub(id, decision);
      setNotice(decision === "approve" ? "Заявка одобрена" : "Заявка отклонена");
      reload();
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "Не удалось обработать заявку");
    } finally { setWorking(null); }
  }

  return <Stack gap="lg" p={{ base: 0, sm: "xl" }}>
    <Title order={2}>{msg("Заявки в студенческие клубы")}</Title>
    <Group justify="space-between">
      <Group align="end">
        <Select label={msg("Клуб")} placeholder={msg("Все клубы")} clearable searchable
          data={clubs.map(club => ({ value: String(club.id), label: club.name }))}
          value={clubId} onChange={setClubId} />
        <Button variant="light" aria-pressed={history} onClick={() => setHistory(x => !x)}>
          {msg(history ? "Новые заявки" : "История решений")}
        </Button>
      </Group>
      {!history && <Badge color="yellow" variant="light">{msg("Ожидают решения:")} {loading || error ? "—" : records.length}{!loading && !error && hasMore ? "+" : ""}</Badge>}
      <Button variant="light" disabled={working !== null || loading} onClick={reload}>{msg("Обновить")}</Button>
    </Group>
    {(error || actionError || moreError) && <Text c="red" role="alert">{msg(error || actionError || moreError)}</Text>}
    {notice && <Text c="teal" role="status">{msg(notice)}</Text>}
    <Card withBorder radius="md" padding="md">
      {loading ? <Text role="status">{msg("Загружаем заявки…")}</Text> : error ? (
        <Text c="red">{msg("Актуальный список заявок недоступен. Повторите загрузку.")}</Text>
      ) : records.length === 0 ? (
        <Text c="dimmed">{msg(history ? "Решений пока нет." : "Новых заявок пока нет.")}</Text>
      ) : <Table.ScrollContainer minWidth={620}>
        <Table striped highlightOnHover>
          <Table.Thead><Table.Tr>
            {["Студент", "Клуб", "Контакт", "Дата подачи", "Решение"].map(label => <Table.Th key={label}>{msg(label)}</Table.Th>)}
          </Table.Tr></Table.Thead>
          <Table.Tbody>{records.map(item => <Table.Tr key={item.id}>
            <Table.Td>{item.student_name || "#" + item.user_id}</Table.Td>
            <Table.Td>{item.club_name}</Table.Td>
            <Table.Td>{item.contact || msg("Не указан")}</Table.Td>
            <Table.Td>{new Date(item.joined_at).toLocaleDateString(formatLocale, { timeZone: "Asia/Bishkek" })}</Table.Td>
            <Table.Td>{history ? <Badge>{msg(labels[item.status] || item.status)}</Badge> :
              <Group gap="xs" wrap="nowrap">
                <Button size="xs" color="teal" disabled={working !== null} loading={working === item.id}
                  onClick={() => void decide(item.id, "approve")}>{msg("Одобрить")}</Button>
                <Button size="xs" color="red" variant="outline" disabled={working !== null}
                  onClick={() => void decide(item.id, "reject")}>{msg("Отклонить")}</Button>
              </Group>}</Table.Td>
          </Table.Tr>)}</Table.Tbody>
        </Table>
      </Table.ScrollContainer>}
      {hasMore && <Button mt="sm" variant="light" loading={loadingMore} onClick={() => void loadMore()}>{msg("Загрузить ещё")}</Button>}
    </Card>
  </Stack>;
}
