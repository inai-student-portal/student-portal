'use client';

import { useState, useEffect } from 'react';
import { TextInput, Textarea, Button, Select } from '@mantine/core';
import { IconDeviceFloppy, IconPlus } from '@tabler/icons-react';
import { settingsAPI } from '@/lib/api';

export default function SettingsPage() {
  const [settings, setSettings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [category, setCategory] = useState<string | null>('all');

  useEffect(() => {
    loadSettings();
  }, [category]);

  async function loadSettings() {
    try {
      setLoading(true);
      const data = await settingsAPI.getAll(category === 'all' ? undefined : category || undefined);
      setSettings(data);
    } catch (error) {
      console.error('Failed to load settings:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    try {
      setSaving(true);
      const settingsObj: Record<string, string> = {};
      settings.forEach((s) => {
        settingsObj[s.key] = s.value || '';
      });
      await settingsAPI.bulkUpdate(settingsObj);
      alert('Настройки сохранены');
    } catch (error) {
      console.error('Failed to save settings:', error);
      alert('Ошибка при сохранении настроек');
    } finally {
      setSaving(false);
    }
  }

  function updateSetting(key: string, value: string) {
    setSettings((prev) =>
      prev.map((s) => (s.key === key ? { ...s, value } : s))
    );
  }

  const categories = ['all', 'general', 'contacts', 'social', 'seo'];

  return (
    <div className="max-w-[1000px] mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">Настройки сайта</h1>
          <p className="text-xs text-gray-400">Управление глобальными настройками портала</p>
        </div>

        <Button
          onClick={handleSave}
          loading={saving}
          leftSection={<IconDeviceFloppy size={16} />}
          className="bg-[#00c5b5] hover:bg-[#00b0a2]"
          radius="xl"
          size="sm"
        >
          Сохранить изменения
        </Button>
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">
        <Select
          label="Категория"
          data={[
            { value: 'all', label: 'Все настройки' },
            { value: 'general', label: 'Общие' },
            { value: 'contacts', label: 'Контакты' },
            { value: 'social', label: 'Социальные сети' },
            { value: 'seo', label: 'SEO' },
          ]}
          value={category}
          onChange={setCategory}
          radius="md"
          size="sm"
        />
      </div>

      <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
        {loading ? (
          <div className="text-center py-10 text-xs text-gray-400">Загрузка...</div>
        ) : settings.length > 0 ? (
          settings.map((setting) => (
            <div key={setting.id} className="space-y-2">
              <label className="text-sm font-semibold text-[#1a2744]">
                {setting.key}
              </label>
              {setting.description && (
                <p className="text-xs text-gray-400">{setting.description}</p>
              )}
              <TextInput
                value={setting.value || ''}
                onChange={(e) => updateSetting(setting.key, e.currentTarget.value)}
                placeholder={`Введите ${setting.key}`}
                radius="md"
                size="sm"
              />
            </div>
          ))
        ) : (
          <div className="text-center py-10 text-xs text-gray-400">
            Настройки не найдены. Создайте первую настройку через API.
          </div>
        )}
      </div>
    </div>
  );
}
