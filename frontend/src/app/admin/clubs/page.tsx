"use client";

import { StaffPicker } from "@/components/admin/StaffPicker";
import { ClubRoster } from "@/components/admin/ClubRoster";
import { editorChanged } from "@/components/admin/EditorGuard";
import { RecordSort } from "@/components/admin/RecordSort";
import { useAdminPagedList } from "@/hooks/useAdminPagedList";
import type { AdminSort } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Badge, Button, FileInput, Group, Paper, Select, Stack, Switch, Table, Text, Textarea, TextInput, Title } from "@mantine/core";
import { adminAPI, getImageUrl, uploadAPI, type ClubPayload, type ClubRecord } from "@/lib/api";

type EditorState = {
  name: string; slug: string; description: string; category: string;
  activities: string; benefits: string; quote: string;
  leader_teacher_id: number | null;
  image_url: string; leader_name: string; leader_role: string;
  leader_email: string; leader_image: string; is_active: boolean;
};

const emptyForm: EditorState = {
  name: "", slug: "", description: "", category: "",
  activities: "", benefits: "", quote: "", image_url: "",
  leader_name: "", leader_role: "", leader_email: "", leader_image: "",
  is_active: false, leader_teacher_id: null,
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
    is_active: club.is_active, leader_teacher_id: club.leader_teacher_id ?? null,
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
    is_active: form.is_active, leader_teacher_id: form.leader_teacher_id,
  };
}

export default function AdminClubsPage() {
  const { msg } = useLocale();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<AdminSort>("default");
  const [dirty, setDirty] = useState(false);
  const canLeave = () => !dirty || window.confirm(msg("Несохранённые изменения будут потеряны. Продолжить?"));
  const { records: clubs, loading, error: listError, reload, hasMore, loadMore, loadingMore, moreError } =
    useAdminPagedList<ClubRecord>(JSON.stringify([query, sort]), (skip, limit) =>
      adminAPI.listClubs({ include_inactive: true, skip, limit, search: query, sort }));
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<EditorState>(emptyForm);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const categories = { academic: "Учебные и научные", sports: "Спортивные", social: "Волонтёрские и социальные",
    creative: "Творческие", technology: "Технологические", other: "Другие" };
  const categoryOptions = Object.entries(categories).map(([value, label]) => ({ value, label: msg(label) }));
  if (form.category && !categoryOptions.some(option => option.value === form.category))
    categoryOptions.push({ value: form.category, label: form.category });
  async function upload(file: File | null) {
    if (!file) return;
    setImageError("");
    if (file.size > 5 * 1024 * 1024) { setImageError(msg("Максимальный размер файла — {0} МиБ.", 5)); return; }
    setUploading(true);
    try {
      const result = await uploadAPI.uploadClubImage(file);
      update("image_url", result.url);
    } catch (e) { setImageError(e instanceof Error ? msg(e.message) : msg("Не удалось загрузить файл")); }
    finally { setUploading(false); }
  }

  const update = (key: keyof EditorState, value: string | boolean | number | null) => {
    editorChanged();
    setDirty(true);
    setForm(previous => ({ ...previous, [key]: value }));
  };

  const startNew = () => {
    if (!canLeave() || uploading || saving) return;
    editorChanged(false); setDirty(false);
    setForm({ ...emptyForm });
    setEditingId("new");
    setError(""); setNotice(""); setImageError("");
  };

  const startEdit = (club: ClubRecord) => {
    if (!canLeave() || uploading || saving) return;
    editorChanged(false); setDirty(false);
    setForm(formFromClub(club));
    setEditingId(club.id);
    setError(""); setNotice(""); setImageError("");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading || editingId === null) return;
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
      editorChanged(false); setDirty(false);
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
    if (!canLeave() || !window.confirm(msg("Скрыть клуб с сайта и сохранить его данные в архиве?"))) return;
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
          <Title order={1} size="h2">{msg("Студенческие клубы")}</Title>
          <Text c="dimmed" size="sm">{msg("Управление карточками клубов, публикацией и контактами кураторов.")}</Text>
        </div>
        <Button color="#141A51" onClick={startNew}>{msg("Добавить клуб")}</Button>
      </Group>
      {error && <Alert role="alert" color="red">{msg(error)}</Alert>}
      {notice && <Text role="status" c="teal">{msg(notice)}</Text>}
      {editingId !== null && (
        <Paper withBorder p="lg" radius="md">
          <form data-admin-editor onSubmit={submit}>
            <Stack gap="md">
              <Title order={2} size="h3">{editingId === "new" ? msg("Новый клуб") : msg("Редактирование клуба")}</Title>
              <TextInput label={msg("Название клуба")} required value={form.name}
                onChange={event => update("name", event.currentTarget.value)} />
              <TextInput label="URL (slug)" description={msg("Оставьте пустым для автоматического создания из названия. Изменение URL существующего клуба сломает старые ссылки.")}
                value={form.slug} onChange={event => update("slug", event.currentTarget.value)} />
              <Select label={msg("Категория")} data={categoryOptions} value={form.category || null}
                onChange={value => update("category", value || "")} clearable />
              <Textarea label={msg("Описание")} value={form.description} autosize minRows={2}
                onChange={event => update("description", event.currentTarget.value)} />
              <Textarea label={msg("Направления деятельности")} description={msg("По одному пункту на строку")}
                value={form.activities} autosize minRows={2}
                onChange={event => update("activities", event.currentTarget.value)} />
              <Textarea label={msg("Преимущества")} description={msg("По одному пункту на строку")}
                value={form.benefits} autosize minRows={2}
                onChange={event => update("benefits", event.currentTarget.value)} />
              <Textarea label={msg("Цитата или мотивация")} value={form.quote}
                onChange={event => update("quote", event.currentTarget.value)} />
              <FileInput label={msg("Изображение клуба")} description={msg("Максимальный размер файла — {0} МиБ.", 5)}
                accept="image/jpeg,image/png,image/gif,image/webp" disabled={uploading} error={imageError || undefined}
                onChange={file => void upload(file)} />
              {form.image_url && <Group><img src={getImageUrl(form.image_url)} alt={msg("Изображение клуба")}
                className="h-20 w-32 object-contain" /><Button type="button" variant="light" onClick={() => update("image_url", "")}>{msg("Убрать изображение")}</Button></Group>}
              <StaffPicker value={form.leader_teacher_id} onChange={id => update("leader_teacher_id", id)} />
              <TextInput label={msg("Имя руководителя")} value={form.leader_name}
                onChange={event => update("leader_name", event.currentTarget.value)} />
              <TextInput label={msg("Должность руководителя")} value={form.leader_role}
                onChange={event => update("leader_role", event.currentTarget.value)} />
              <TextInput label={msg("Email руководителя")} value={form.leader_email} type="email"
                onChange={event => update("leader_email", event.currentTarget.value)} />
              <TextInput label={msg("Путь к фото руководителя")} value={form.leader_image}
                onChange={event => update("leader_image", event.currentTarget.value)} />
              <Switch label={msg("Показывать клуб на сайте")} checked={form.is_active}
                onChange={event => update("is_active", event.currentTarget.checked)} />
              <Text c="dimmed" size="xs">{msg("Новые клубы по умолчанию скрыты до проверки информации. В архиве сохраняются записи и заявки.")}</Text>
              <Group justify="flex-end">
                <Button variant="default" disabled={saving || uploading} onClick={() => { if (!canLeave()) return; editorChanged(false); setDirty(false); setEditingId(null); setError(""); }}>{msg("Отмена")}</Button>
                <Button type="submit" disabled={uploading} loading={saving} color="#141A51">{msg("Сохранить клуб")}</Button>
              </Group>
            </Stack>
          </form>
        </Paper>
      )}
      {typeof editingId === "number" && <ClubRoster key={editingId} clubId={editingId} allowAssignments />}
      <Paper withBorder radius="md" p="md">
        <Group justify="space-between" mb="md">
          <Title order={2} size="h3">{msg("Все клубы")}</Title>
          <Button variant="light" onClick={() => { void reload(); }} disabled={loading}>{msg("Обновить список")}</Button>
        </Group>
        <Group mb="sm">
          <TextInput label={msg("Поиск по клубам")} value={search} onChange={event => setSearch(event.currentTarget.value)} />
          <RecordSort value={sort} onChange={setSort} />
        </Group>
        {(listError || moreError) && <Alert color="red" role="alert">{msg(listError || moreError)}</Alert>}
        {loading ? <Text role="status">{msg("Загрузка клубов…")}</Text> : clubs.length === 0 ? (
          <Text c="dimmed">{msg("Клубы пока не созданы.")}</Text>
        ) : (
          <div className="overflow-x-auto">
            <Table striped highlightOnHover>
              <Table.Thead><Table.Tr>
                <Table.Th>{msg("Название")}</Table.Th><Table.Th>URL</Table.Th>
                <Table.Th>{msg("Публикация")}</Table.Th><Table.Th>{msg("Действия")}</Table.Th>
              </Table.Tr></Table.Thead>
              <Table.Tbody>{clubs.map(club => (
                <Table.Tr key={club.id}>
                  <Table.Td>{club.name}</Table.Td>
                  <Table.Td>{club.slug || msg("Не задан")}</Table.Td>
                  <Table.Td><Badge color={club.is_active ? "teal" : "gray"}>
                    {club.is_active ? msg("На сайте") : msg("Скрыт")}
                  </Badge></Table.Td>
                  <Table.Td><Group gap="xs">
                    <Button size="xs" variant="light" onClick={() => startEdit(club)}
                      aria-label={"Редактировать " + club.name}>{msg("Редактировать")}</Button>
                    {club.is_active && <Button size="xs" color="red" variant="light"
                      onClick={() => { void archive(club); }}
                      aria-label={"В архив " + club.name}>{msg("В архив")}</Button>}
                  </Group></Table.Td>
                </Table.Tr>
              ))}</Table.Tbody>
            </Table>
          </div>
        )}
        {hasMore && <Button mt="sm" variant="light" loading={loadingMore} onClick={() => void loadMore()}>{msg("Загрузить ещё")}</Button>}
      </Paper>
    </Stack>
  );
}
