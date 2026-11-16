"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Card, Group, Stack, Table, Text, Title } from "@mantine/core";
import { moderationAPI, type ClubApplicationRecord } from "@/lib/api";

export default function ClubApplicationsPage() {
  const { msg, formatLocale } = useLocale();
  const [applications, setApplications] = useState<ClubApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const records = await moderationAPI.clubApplications();
      if (request !== requestId.current) return;
      setApplications(records);
    } catch (cause: unknown) {
      if (request !== requestId.current) return;
      setApplications([]);
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить заявки");
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    return () => { requestId.current += 1; };
  }, [reload]);

  const decide = async (id: number, decision: "approve" | "reject") => {
    if (working !== null || loading || error) return;
    setWorking(id);
    setNotice("");
    setError("");
    try {
      await moderationAPI.decideClub(id, decision);
      setNotice(decision === "approve" ? "Заявка одобрена" : msg("Заявка отклонена"));
      await reload();
    } catch (cause: any) {
      setError(cause.message || "Не удалось обработать заявку");
    } finally {
      setWorking(null);
    }
  };

  return (
    <Stack gap="lg" p="xl">
      <Title order={2}>{msg("Заявки в студенческие клубы")}</Title>
      <Text c="dimmed">{msg("Здесь отображаются заявки со статусом pending, сохранённые в базе данных.")}</Text>
      <Group justify="space-between">
        <Badge color="yellow" variant="light">{msg("Ожидают решения:") + " "}{loading || error ? '—' : applications.length}</Badge>
        <Button variant="light" disabled={working !== null || loading} onClick={() => { void reload(); }}>{msg("Обновить")}</Button>
      </Group>
      {error && <Text c="red" role="alert">{msg(error)}</Text>}
      {notice && <Text c="teal" role="status">{msg(notice)}</Text>}
      <Card withBorder radius="md" padding="md">
        {loading ? <Text>{msg("Загружаем заявки…")}</Text> : error ? (
          <Text c="red">{msg("Актуальный список заявок недоступен. Повторите загрузку.")}</Text>
        ) : applications.length === 0 ? (
          <Text c="dimmed">{msg("Новых заявок пока нет.")}</Text>
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{msg("Студент")}</Table.Th>
                <Table.Th>{msg("Клуб")}</Table.Th>
                <Table.Th>{msg("Контакт")}</Table.Th>
                <Table.Th>{msg("Дата подачи")}</Table.Th>
                <Table.Th>{msg("Решение")}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {applications.map(item => (
                <Table.Tr key={item.id}>
                  <Table.Td>{item.student_name || `#${item.user_id}`}</Table.Td>
                  <Table.Td>{item.club_name}</Table.Td>
                  <Table.Td>{item.contact || msg("Не указан")}</Table.Td>
                  <Table.Td>{new Date(item.joined_at).toLocaleDateString(formatLocale)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <Button size="xs" color="teal" disabled={working !== null || loading || !!error} loading={working === item.id}
                        onClick={() => { void decide(item.id, "approve"); }}>{msg("Одобрить")}</Button>
                      <Button size="xs" color="red" variant="outline" disabled={working !== null || loading || !!error}
                        onClick={() => { void decide(item.id, "reject"); }}>{msg("Отклонить")}</Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Card>
    </Stack>
  );
}
