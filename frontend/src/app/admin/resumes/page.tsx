"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, Group, Select, Stack, Text, Textarea, Title } from "@mantine/core";
import { moderationAPI, type ResumeRecord } from "@/lib/api";

type ResumeFilter = "pending" | "approved" | "rejected" | "withdrawn";

export default function ResumeModerationPage() {
  const [filter, setFilter] = useState<ResumeFilter>("pending");
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [working, setWorking] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setResumes(await moderationAPI.resumes(filter));
      setError("");
    } catch (cause: any) {
      setError(cause.message || "Не удалось загрузить резюме");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void reload(); }, [reload]);

  const decide = async (resume: ResumeRecord, decision: "approve" | "reject") => {
    setWorking(resume.id);
    setError("");
    setNotice("");
    try {
      await moderationAPI.reviewResume(resume.id, decision, notes[resume.id] || "");
      setNotice(decision === "approve" ? "Резюме одобрено" : "Резюме отклонено");
      await reload();
    } catch (cause: any) {
      setError(cause.message || "Не удалось обработать резюме");
    } finally {
      setWorking(null);
    }
  };

  return (
    <Stack gap="lg" p="xl">
      <Title order={2}>Проверка резюме студентов</Title>
      <Text c="dimmed">Резюме доступны только автору и администраторам. Одобрение не публикует данные автоматически.</Text>
      <Group justify="space-between">
        <Select
          label="Статус" value={filter} w={220}
          data={[
            { value: "pending", label: "На проверке" },
            { value: "approved", label: "Одобрены" },
            { value: "rejected", label: "Отклонены" },
            { value: "withdrawn", label: "Отозваны" },
          ]}
          onChange={value => setFilter((value as ResumeFilter) || "pending")}
        />
        <Button variant="light" onClick={() => { void reload(); }}>Обновить</Button>
      </Group>
      {error && <Text c="red" role="alert">{error}</Text>}
      {notice && <Text c="teal" role="status">{notice}</Text>}
      {loading ? <Text>Загрузка резюме…</Text> : resumes.length === 0 ? (
        <Card withBorder><Text c="dimmed">Резюме с таким статусом не найдены.</Text></Card>
      ) : resumes.map(resume => (
        <Card withBorder radius="md" key={resume.id}>
          <Stack gap="sm">
            <Group justify="space-between">
              <Title order={4}>{resume.full_name}</Title>
              <Badge color={resume.status === "pending" ? "yellow" : resume.status === "approved" ? "teal" : "gray"}>
                {resume.status}
              </Badge>
            </Group>
            <Text size="sm">Город: {resume.city} · Студент #{resume.user_id}</Text>
            {resume.linkedin && <Text size="sm">LinkedIn: {resume.linkedin}</Text>}
            {resume.github && <Text size="sm">GitHub: {resume.github}</Text>}
            <Text size="sm">Образование: {resume.education.map(e => e.institution || "").filter(Boolean).join(", ") || "Не указано"}</Text>
            <Text size="sm">Проекты: {resume.projects.map(p => p.title || "").filter(Boolean).join(", ") || "Не указано"}</Text>
            <Text size="sm">Опыт: {resume.experience.map(e => e.organization || "").filter(Boolean).join(", ") || "Не указан"}</Text>
            <Text size="sm">Навыки: {Object.values(resume.skills).filter(Boolean).join("; ") || "Не указаны"}</Text>
            <Text size="sm">Согласие на возможную публикацию: {resume.consent_to_publish ? "Да" : "Нет"}</Text>
            {resume.review_note && <Text c="dimmed" size="sm">Комментарий: {resume.review_note}</Text>}
            {resume.status === "pending" && (
              <>
                <Textarea label="Комментарий модератора" maxLength={1500}
                  value={notes[resume.id] || ""}
                  onChange={event => setNotes(prev => ({ ...prev, [resume.id]: event.currentTarget.value }))}
                />
                <Group>
                  <Button color="teal" loading={working === resume.id}
                    onClick={() => { void decide(resume, "approve"); }}>Одобрить</Button>
                  <Button color="red" variant="outline" disabled={working !== null}
                    onClick={() => { void decide(resume, "reject"); }}>Отклонить</Button>
                </Group>
              </>
            )}
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}
