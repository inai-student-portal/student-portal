"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Alert, Badge, Button, Group, Paper, Stack, Switch, Table, Text, Textarea, TextInput, Title } from "@mantine/core";
import { adminAPI, type ClubPayload, type ClubRecord } from "@/lib/api";

type EditorState = {
  name: string; slug: string; description: string; category: string;
  activities: string; benefits: string; quote: string;
  image_url: string; leader_name: string; leader_role: string;
  leader_email: string; leader_image: string; is_active: boolean;
};

const emptyForm: EditorState = {
  name: "", slug: "", description: "", category: "",
  activities: "", benefits: "", quote: "", image_url: "",
  leader_name: "", leader_role: "", leader_email: "", leader_image: "",
  is_active: false,
};

function formFromClub(club: ClubRecord): EditorState {
  return {
    name: club.name, slug: club.slug || "",
    description: club.description || "", category: club.category || "",
    activities: (club.activities || []).join("\n"),
    benefits: (club.benefits || []).join("\n"),
    quote: club.quote || "", image_url: club.image_url || "",
    leader_name: club.leader_name || "", leader_role: club.leader_role || "",
    leader_email: club.leader_email || "", leader_image: club.leader_image || "",
    is_active: club.is_active,
  };
}

function toPayload(form: EditorState): ClubPayload {
  const optional = (value: string) => value.trim() || null;
  const lines = (value: string) => value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return {
    name: form.name.trim(),
    ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
    description: optional(form.description),
    category: optional(form.category),
    activities: lines(form.activities), benefits: lines(form.benefits),
    quote: optional(form.quote),
    image_url: optional(form.image_url),
    leader_name: optional(form.leader_name),
    leader_role: optional(form.leader_role),
    leader_email: optional(form.leader_email),
    leader_image: optional(form.leader_image),
    is_active: form.is_active,
  };
}

export default function AdminClubsPage() {
  const [clubs, setClubs] = useState<ClubRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<EditorState>(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const result = await adminAPI.listClubs({ include_inactive: true, limit: 200 });
      setClubs(result);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить список клубов");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const update = (key: keyof EditorState, value: string | boolean) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  const startNew = () => {
    setForm({ ...emptyForm });
    setEditingId("new");
    setError(""); setNotice("");
  };

  const startEdit = (club: ClubRecord) => {
    setForm(formFromClub(club));
    setEditingId(club.id);
    setError(""); setNotice("");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || editingId === null) return;
    setError(""); setNotice("");
    const data = toPayload(form);
    if (!data.name) {
      setError("Введите название клуба");
      return;
    }
    setSaving(true);
    try {
      if (editingId === "new") {
        await adminAPI.createClub(data);
      } else {
        await adminAPI.updateClub(editingId, data);
      }
      setEditingId(null);
      await reload();
      setNotice("Клуб сохранён в базе данных");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить клуб");
    } finally {
      setSaving(false);
    }
  }

  async function archive(club: ClubRecord) {
    if (!window.confirm("Скрыть клуб с сайта и сохранить его данные в архиве?")) return;
    setError(""); setNotice("");
    try {
      await adminAPI.deactivateClub(club.id);
      await reload();
      setNotice("Клуб перенесён в архив");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось архивировать клуб");
    }
  }

  return (
    <Stack gap="lg" className="max-w-[1100px] mx-auto">
      <Group justify="space-between" align="center">
        <div>
          <Title order={1} size="h2">Студенческие клубы</Title>
          <Text c="dimmed" size="sm">Управление карточками клубов, публикацией и контактами кураторов.</Text>
        </div>
        <Button color="#141A51" onClick={startNew}>Добавить клуб</Button>
      </Group>
      {error && <Alert role="alert" color="red">{error}</Alert>}
      {notice && <Text role="status" c="teal">{notice}</Text>}
      {editingId !== null && (
        <Paper withBorder p="lg" radius="md">
          <form onSubmit={submit}>
            <Stack gap="md">
              <Title order={2} size="h3">{editingId === "new" ? "Новый клуб" : "Редактирование клуба"}</Title>
              <TextInput label="Название клуба" required value={form.name}
                onChange={event => update("name", event.currentTarget.value)} />
              <TextInput label="URL (slug)" description="Оставьте пустым для автоматического создания из названия. Изменение URL существующего клуба сломает старые ссылки."
                value={form.slug} onChange={event => update("slug", event.currentTarget.value)} />
              <TextInput label="Категория" value={form.category}
                onChange={event => update("category", event.currentTarget.value)} />
              <Textarea label="Описание" value={form.description} autosize minRows={2}
                onChange={event => update("description", event.currentTarget.value)} />
              <Textarea label="Направления деятельности" description="По одному пункту на строку"
                value={form.activities} autosize minRows={2}
                onChange={event => update("activities", event.currentTarget.value)} />
              <Textarea label="Преимущества" description="По одному пункту на строку"
                value={form.benefits} autosize minRows={2}
                onChange={event => update("benefits", event.currentTarget.value)} />
              <Textarea label="Цитата или мотивация" value={form.quote}
                onChange={event => update("quote", event.currentTarget.value)} />
              <TextInput label="Путь к изображению клуба" value={form.image_url}
                onChange={event => update("image_url", event.currentTarget.value)} />
              <TextInput label="Имя руководителя" value={form.leader_name}
                onChange={event => update("leader_name", event.currentTarget.value)} />
              <TextInput label="Должность руководителя" value={form.leader_role}
                onChange={event => update("leader_role", event.currentTarget.value)} />
              <TextInput label="Email руководителя" value={form.leader_email} type="email"
                onChange={event => update("leader_email", event.currentTarget.value)} />
              <TextInput label="Путь к фото руководителя" value={form.leader_image}
                onChange={event => update("leader_image", event.currentTarget.value)} />
              <Switch label="Показывать клуб на сайте" checked={form.is_active}
                onChange={event => update("is_active", event.currentTarget.checked)} />
              <Text c="dimmed" size="xs">Новые клубы по умолчанию скрыты до проверки информации. В архиве сохраняются записи и заявки.</Text>
              <Group justify="flex-end">
                <Button variant="default" disabled={saving} onClick={() => { setEditingId(null); setError(""); }}>Отмена</Button>
                <Button type="submit" loading={saving} color="#141A51">Сохранить клуб</Button>
              </Group>
            </Stack>
          </form>
        </Paper>
      )}
      <Paper withBorder radius="md" p="md">
        <Group justify="space-between" mb="md">
          <Title order={2} size="h3">Все клубы</Title>
          <Button variant="light" onClick={() => { void reload(); }} disabled={loading}>Обновить список</Button>
        </Group>
        {loading ? <Text role="status">Загрузка клубов…</Text> : clubs.length === 0 ? (
          <Text c="dimmed">Клубы пока не созданы.</Text>
        ) : (
          <div className="overflow-x-auto">
            <Table striped highlightOnHover>
              <Table.Thead><Table.Tr>
                <Table.Th>Название</Table.Th><Table.Th>URL</Table.Th>
                <Table.Th>Публикация</Table.Th><Table.Th>Действия</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>{clubs.map(club => (
                <Table.Tr key={club.id}>
                  <Table.Td>{club.name}</Table.Td>
                  <Table.Td>{club.slug || "Не задан"}</Table.Td>
                  <Table.Td><Badge color={club.is_active ? "teal" : "gray"}>
                    {club.is_active ? "На сайте" : "Скрыт"}
                  </Badge></Table.Td>
                  <Table.Td><Group gap="xs">
                    <Button size="xs" variant="light" onClick={() => startEdit(club)}
                      aria-label={"Редактировать " + club.name}>Редактировать</Button>
                    {club.is_active && <Button size="xs" color="red" variant="light"
                      onClick={() => { void archive(club); }}
                      aria-label={"В архив " + club.name}>В архив</Button>}
                  </Group></Table.Td>
                </Table.Tr>
              ))}</Table.Tbody>
            </Table>
          </div>
        )}
      </Paper>
    </Stack>
  );
}
