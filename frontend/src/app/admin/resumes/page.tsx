"use client";

import { useLocale } from "@/components/layout/LocaleProvider";
import { useCallback, useEffect, useRef, useState } from "react";
import { Badge, Button, Card, Group, Modal, Select, Stack, Text, Textarea, Title } from "@mantine/core";
import { ResumePreview } from "@/components/profile/ResumePreview";
import { moderationAPI, type ResumeRecord } from "@/lib/api";

type ResumeFilter = "pending" | "approved" | "rejected" | "withdrawn";
const PAGE_SIZE = 50;

export default function ResumeModerationPage() {
  const { msg } = useLocale();
  const [filter, setFilter] = useState<ResumeFilter>("pending");
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [working, setWorking] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [preview, setPreview] = useState<ResumeRecord | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    setError("");
    setMoreError("");
    setLoadingMore(false);
    try {
      const records = await moderationAPI.resumes(filter, { skip: 0, limit: PAGE_SIZE });
      if (request !== requestId.current) return;
      setResumes(records);
      setHasMore(records.length === PAGE_SIZE);
    } catch (cause: unknown) {
      if (request !== requestId.current) return;
      setResumes([]);
      setHasMore(false);
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить резюме");
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [filter]);

  const loadMore = async () => {
    if (loading || loadingMore || working !== null || !hasMore) return;
    const request = ++requestId.current;
    setLoadingMore(true);
    setMoreError("");
    try {
      const next = await moderationAPI.resumes(filter, { skip: resumes.length, limit: PAGE_SIZE });
      if (request !== requestId.current) return;
      setResumes(previous => [...previous, ...next]);
      setHasMore(next.length === PAGE_SIZE);
    } catch (cause: unknown) {
      if (request !== requestId.current) return;
      setMoreError(cause instanceof Error ? cause.message : "Не удалось загрузить резюме");
    } finally {
      if (request === requestId.current) setLoadingMore(false);
    }
  };

  useEffect(() => {
    let live = true;
    void Promise.resolve().then(() => { if (live) return reload(); });
    return () => { live = false; requestId.current += 1; };
  }, [reload]);

  const decide = async (resume: ResumeRecord, decision: "approve" | "reject") => {
    if (working !== null || loading || error) return;
    setWorking(resume.id);
    setActionError("");
    setError("");
    setNotice("");
    try {
      await moderationAPI.reviewResume(resume.id, decision, notes[resume.id] || "");
      setNotice(decision === "approve" ? "Резюме одобрено" : msg("Резюме отклонено"));
      await reload();
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "Не удалось обработать резюме");
    } finally {
      setWorking(null);
    }
  };

  return (
    <Stack gap="lg" p={{ base: 0, sm: "xl" }}>
      <Modal opened={!!preview} onClose={() => setPreview(null)} size="xl" title={msg("Полное резюме")}>
        {preview && <ResumePreview resume={preview} onBack={() => setPreview(null)} />}
      </Modal>
      <Title order={2}>{msg("Проверка резюме студентов")}</Title>
      <Text c="dimmed">{msg("Резюме доступны только автору и администраторам. Одобрение не публикует данные автоматически.")}</Text>
      <Group justify="space-between">
        <Select
          label={msg("Статус")} value={filter} w={220}
          data={[
            { value: "pending", label: msg("На проверке") },
            { value: "approved", label: msg("Одобрены") },
            { value: "rejected", label: msg("Отклонены") },
            { value: "withdrawn", label: msg("Отозваны") },
          ]}
          onChange={value => {
            const next = (value as ResumeFilter) || "pending";
            if (next === filter) return;
            setLoading(true);
            setResumes([]);
            setHasMore(false);
            setMoreError("");
            setFilter(next);
          }}
        />
        <Button variant="light" disabled={working !== null || loading} onClick={() => { void reload(); }}>{msg("Обновить")}</Button>
      </Group>
      {(error || actionError) && <Text c="red" role="alert">{msg(error || actionError)}</Text>}
      {notice && <Text c="teal" role="status">{msg(notice)}</Text>}
      {loading ? <Text>{msg("Загрузка резюме…")}</Text> : error ? (
        <Card withBorder><Text c="red">{msg("Не удалось проверить актуальное состояние резюме.")}</Text></Card>
      ) : resumes.length === 0 ? (
        <Card withBorder><Text c="dimmed">{msg("Резюме с таким статусом не найдены.")}</Text></Card>
      ) : resumes.map(resume => (
        <Card withBorder radius="md" key={resume.id}>
          <Stack gap="sm">
            <Group justify="space-between">
              <Title order={4}>{resume.full_name}</Title>
              <Button size="compact-sm" variant="subtle" onClick={() => setPreview(resume)}>{msg("Полное резюме")}</Button>
              <Badge color={resume.status === "pending" ? "yellow" : resume.status === "approved" ? "teal" : "gray"}>
                {msg(({ pending: "На проверке", approved: "Одобрено", rejected: "Отклонено", withdrawn: "Отозвано" })[resume.status] ?? resume.status)}
              </Badge>
            </Group>
            <Text size="sm">{msg("Город:") + " "}{resume.city}{" " + msg("· Студент #")}{resume.user_id}</Text>
            {resume.linkedin && <Text size="sm">LinkedIn: {resume.linkedin}</Text>}
            {resume.github && <Text size="sm">GitHub: {resume.github}</Text>}
            <Text size="sm">{msg("Образование:") + " "}{resume.education.map(e => e.institution || "").filter(Boolean).join(", ") || msg("Не указано")}</Text>
            <Text size="sm">{msg("Проекты:") + " "}{resume.projects.map(p => p.title || "").filter(Boolean).join(", ") || msg("Не указано")}</Text>
            <Text size="sm">{msg("Опыт:") + " "}{resume.experience.map(e => e.organization || "").filter(Boolean).join(", ") || msg("Не указан")}</Text>
            <Text size="sm">{msg("Навыки:") + " "}{Object.values(resume.skills).filter(Boolean).join("; ") || msg("Не указаны")}</Text>
            <Text size="sm">{msg("Согласие на возможную публикацию:") + " "}{resume.consent_to_publish ? msg("Да") : msg("Нет")}</Text>
            {resume.review_note && <Text c="dimmed" size="sm">{msg("Комментарий:") + " "}{resume.review_note}</Text>}
            {resume.status === "pending" && (
              <>
                <Textarea label={msg("Комментарий модератора")} maxLength={1500}
                  value={notes[resume.id] || ""}
                  onChange={event => setNotes(prev => ({ ...prev, [resume.id]: event.currentTarget.value }))}
                />
                <Group>
                  <Button color="teal" disabled={working !== null || loading || !!error} loading={working === resume.id}
                    onClick={() => { void decide(resume, "approve"); }}>{msg("Одобрить")}</Button>
                  <Button color="red" variant="outline" disabled={working !== null || loading || !!error}
                    onClick={() => { void decide(resume, "reject"); }}>{msg("Отклонить")}</Button>
                </Group>
              </>
            )}
          </Stack>
        </Card>
      ))}
      {!loading && !error && hasMore && (
        <Button variant="light" loading={loadingMore} disabled={working !== null}
          onClick={() => void loadMore()}>
          {msg("Загрузить ещё")}
        </Button>
      )}
      {moreError && (
        <Text c="red" role="alert">
          {msg(moreError)}{" "}
          <button className="underline" type="button" onClick={() => void loadMore()}>
            {msg("Повторить")}
          </button>
        </Text>
      )}
    </Stack>
  );
}
