'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from 'react';
import { Button, Select, Textarea, TextInput } from '@mantine/core';
import { IconDeviceFloppy, IconPlus, IconTrash } from '@tabler/icons-react';
import { settingsAPI } from '@/lib/api';

type SettingRecord = {
  id: number;
  key: string;
  value: string | null;
  category: string | null;
  description: string | null;
};

const categories = [
  { value: 'all', label: 'Все настройки' },
  { value: 'general', label: 'Общие' },
  { value: 'contacts', label: 'Контакты' },
  { value: 'social', label: 'Социальные сети' },
  { value: 'seo', label: 'SEO' },
];
const editableCategories = categories.filter(item => item.value !== 'all');

export default function SettingsPage() {
  const { msg } = useLocale();
  const [settings, setSettings] = useState<SettingRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [changed, setChanged] = useState<Record<string, string>>({});
  const dirty = Object.keys(changed).length > 0;
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newCategory, setNewCategory] = useState('general');
  const [newDescription, setNewDescription] = useState('');

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return [];
      setLoading(true);
      setLoadError('');
      return settingsAPI.getAll(category === 'all' ? undefined : category);
    })
      .then((data: SettingRecord[]) => {
        if (!active) return;
        setSettings(data);
        setChanged({});
        editorChanged(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setSettings([]);
        setLoadError(cause instanceof Error ? cause.message : "Не удалось загрузить настройки.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [category, reloadKey]);

  const refresh = () => setReloadKey(current => current + 1);

  const changeCategory = (next: string | null) => {
    if (!next || next === category) return;
    if (dirty && !window.confirm(msg("Несохранённые изменения будут потеряны. Продолжить?"))) return;
    setCategory(next);
    if (next !== 'all') setNewCategory(next);
    setError('');
    setNotice('');
  };

  const updateSetting = (id: number, value: string) => {
    setSettings(previous => previous.map(setting => setting.id === id ? { ...setting, value } : setting));
    const item = settings.find(setting => setting.id === id);
    if (item) setChanged(previous => ({ ...previous, [item.key]: value }));
    editorChanged();
    setNotice('');
  };

  const handleSave = async () => {
    if (!dirty || loading || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await settingsAPI.bulkUpdate(changed);
      setChanged({});
        editorChanged(false);
      setNotice('Изменения сохранены на сервере.');
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось сохранить настройки.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async () => {
    const key = newKey.trim();
    setError('');
    setNotice('');
    if (!/^[a-z][a-z0-9_]*$/.test(key) || key.length > 200) {
      setError('Ключ должен начинаться с латинской буквы и содержать только строчные буквы, цифры и _.');
      return;
    }
    if (dirty) {
      setError('Сначала сохраните изменения существующих настроек.');
      return;
    }
    setCreating(true);
    try {
      await settingsAPI.create({
        key,
        value: newValue,
        category: key.startsWith("contact_") ? "contacts" : key.endsWith("_url") && ["instagram_url","facebook_url","telegram_url","youtube_url"].includes(key) ? "social" : newCategory,
        description: newDescription.trim(),
      });
      setNewKey('');
      setNewValue('');
      setNewDescription('');
      setNotice('Настройка создана на сервере.');
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать настройку.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (setting: SettingRecord) => {
    if (!window.confirm(msg("Удалить настройку «{0}»? Это может повлиять на публичный сайт.", setting.key))) return;
    setDeletingId(setting.id);
    setError('');
    setNotice('');
    try {
      await settingsAPI.delete(setting.id);
      setNotice('Настройка удалена на сервере.');
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось удалить настройку.");
    } finally {
      setDeletingId(null);
    }
  };

  const busy = saving || creating || deletingId !== null;

  return (
    <div data-admin-editor className="max-w-[1000px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Настройки сайта")}</h1>
          <p className="text-sm text-gray-500">{msg("Управление сохранёнными настройками портала.")}</p>
        </div>
        <Button onClick={() => void handleSave()} loading={saving}
          disabled={!dirty || loading || !!loadError || busy}
          leftSection={<IconDeviceFloppy size={16} />} radius="xl" size="sm">
          {msg("Сохранить изменения")}
        </Button>
      </div>

      <p className="text-sm text-gray-600">
        {msg("Изменения сохраняются в базе данных. Публичные страницы обновляются только там, где контент подключён к API настроек; статические разделы пока требуют отдельного обновления.")}
      </p>
      {error && <p role="alert" className="text-sm text-red-700">{msg(error)}</p>}
      {notice && <p role="status" className="text-sm text-teal-700">{msg(notice)}</p>}

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">
        <Select label={msg("Категория")} data={categories.map(item => ({ ...item, label: msg(item.label) }))} value={category}
          onChange={next => { changeCategory(next); }} disabled={busy} allowDeselect={false}
          radius="md" size="sm" />
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
        {loading ? (
          <p role="status" className="text-center py-10 text-sm text-gray-500">{msg("Загрузка настроек…")}</p>
        ) : loadError ? (
          <div role="alert" className="text-center py-10 text-red-700">
            <p>{msg("Не удалось загрузить настройки.") + " "}{msg(loadError)}</p>
            <Button variant="light" onClick={refresh} mt="md">{msg("Повторить загрузку")}</Button>
          </div>
        ) : settings.length === 0 ? (
          <p className="text-center py-10 text-sm text-gray-500">{msg("В этой категории настроек пока нет.")}</p>
        ) : settings.map(setting => (
          <div key={setting.id} className="flex items-end gap-3">
            <TextInput className="flex-1" label={setting.key}
              description={setting.description || undefined} value={setting.value || ''}
              onChange={event => updateSetting(setting.id, event.currentTarget.value)}
              disabled={busy} radius="md" size="sm" />
            <Button aria-label={'Удалить ' + setting.key} title={'Удалить ' + setting.key}
              variant="subtle" color="red" loading={deletingId === setting.id}
              disabled={busy || dirty}
              onClick={() => void handleDelete(setting)}>
              <IconTrash size={16} />
            </Button>
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-semibold text-[#1a2744]">{msg("Добавить настройку")}</h2>
        <TextInput label={msg("Ключ")} placeholder="contact_email" value={newKey}
          onChange={event => setNewKey(event.currentTarget.value)} disabled={busy} required />
        <TextInput label={msg("Значение")} value={newValue}
          onChange={event => setNewValue(event.currentTarget.value)} disabled={busy} />
        <Select label={msg("Категория новой настройки")} data={editableCategories.map(item => ({ ...item, label: msg(item.label) }))}
          value={newCategory} onChange={value => { if (value) setNewCategory(value); }}
          disabled={busy} allowDeselect={false} />
        <Textarea label={msg("Описание")} value={newDescription}
          onChange={event => setNewDescription(event.currentTarget.value)} disabled={busy} />
        <Button leftSection={<IconPlus size={16} />} loading={creating}
          disabled={busy || loading || !!loadError || dirty}
          onClick={() => void handleCreate()}>
          {msg("Создать настройку")}
        </Button>
      </div>
    </div>
  );
}
