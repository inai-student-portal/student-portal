'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TextInput, Textarea, Button, FileInput, Switch } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconUpload, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { partnersAPI, uploadAPI, getImageUrl } from '@/lib/api';

export default function CreatePartnerPage() {
  const { msg } = useLocale();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [link, setLink] = useState('');
  const [logo, setLogo] = useState('');
  const [order, setOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [details, setDetails] = useState<string[]>(['']);

  async function handleLogoUpload(file: File | null) {
    if (!file) return;
    setUploadError("");
    if (file.size > 10 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 10)); return; }

    try {
      setUploading(true);
      const result = await uploadAPI.uploadPartnerLogo(file);
      setLogo(result.url);
    } catch (error: unknown) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
      setUploading(false);
    }
  }

  function addDetail() {
    editorChanged();
    setDetails([...details, '']);
  }

  function removeDetail(index: number) {
    editorChanged();
    setDetails(details.filter((_, i) => i !== index));
  }

  function updateDetail(index: number, value: string) {
    const newDetails = [...details];
    newDetails[index] = value;
    setDetails(newDetails);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    setFormError("");

    if (!title) {
      setFormError(msg("Заполните обязательное поле: Название"));
      return;
    }

    try {
      setLoading(true);

      const filteredDetails = details.filter(d => d.trim() !== '');

      const data = {
        title,
        short_desc: shortDesc || null,
        link: link || null,
        logo: logo || null,
        details: filteredDetails.length > 0 ? filteredDetails : null,
        order: parseInt(order) || 0,
        is_active: isActive
      };

      await partnersAPI.create(data);
      editorChanged(false);
      router.push('/admin/partners');
    } catch (error: unknown) {
      console.error('Failed to create partner:', error);
      setFormError(msg("Ошибка при создании:") + " " + (error instanceof Error ? msg(error.message) : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[900px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Добавить партнера")}</h1>
          <p className="text-xs text-gray-400">{msg("Создайте новую партнерскую организацию")}</p>
        </div>

        <Link
          href="/admin/partners"
          className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-[#00c5b5] transition-colors"
        >
          <IconArrowLeft size={16} />
          {msg("Назад")}
        </Link>
      </div>

      <form data-admin-editor onSubmit={handleSubmit} className="space-y-6">
        {formError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(formError)}</p>}

        {/* Basic Info */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Основная информация")}</h2>

          <TextInput
            label={msg("Название партнера")}
            placeholder={msg("Элдик Банк")}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            required
            size="sm"
          />

          <Textarea
            label={msg("Краткое описание")}
            placeholder={msg("Описание партнерства и сотрудничества")}
            value={shortDesc}
            onChange={(e) => setShortDesc(e.currentTarget.value)}
            size="sm"
            rows={3}
          />

          <TextInput
            label={msg("Ссылка на сайт")}
            type="url"
            placeholder="https://example.com"
            value={link}
            onChange={(e) => setLink(e.currentTarget.value)}
            size="sm"
          />

          <TextInput
            label={msg("Порядок сортировки")}
            placeholder="0"
            type="number"
            value={order}
            onChange={(e) => setOrder(e.currentTarget.value)}
            size="sm"
          />

          <Switch
            label={msg("Активен")}
            checked={isActive}
            onChange={(e) => setIsActive(e.currentTarget.checked)}
          />
        </div>

        {/* Logo Upload */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Логотип")}</h2>

          <div>
            <label className="block text-sm font-medium mb-2">
              {msg("Загрузить логотип")}
            </label>
            <FileInput
              placeholder={msg("Выберите изображение")}
              description={msg("Максимальный размер файла — {0} МиБ.", 10)}
              error={uploadError || undefined}
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={handleLogoUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploading}
              size="sm"
            />
            {uploading && (
              <p className="text-xs text-gray-500 mt-2">{msg("Загрузка изображения...")}</p>
            )}
            {logo && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium">{msg("✓ Логотип загружен")}</p>
                <img
                  src={getImageUrl(logo)}
                  alt={msg("Предпросмотр")}
                  className="mt-2 w-32 h-32 object-contain border border-gray-200 rounded-lg"
                />
              </div>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Преимущества сотрудничества")}</h2>
            <button
              type="button"
              onClick={addDetail}
              className="text-xs text-[#00c5b5] hover:text-[#00b0a2] font-semibold flex items-center gap-1"
            >
              <IconPlus size={14} />
              {msg("Добавить")}
            </button>
          </div>

          <div className="space-y-3">
            {details.map((detail, index) => (
              <div key={index} className="flex gap-2">
                <TextInput
                  placeholder={msg("Проходить стажировки и практику")}
                  value={detail}
                  onChange={(e) => updateDetail(index, e.currentTarget.value)}
                  size="sm"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => removeDetail(index)}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  title={msg("Удалить")}
                >
                  <IconTrash size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/partners"
            className="px-4 py-2.5 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            {msg("Отмена")}
          </Link>
          <Button
            type="submit"
            loading={loading}
            disabled={uploading}
            leftSection={<IconDeviceFloppy size={16} />}
            className="bg-[#00c5b5] hover:bg-[#00b0a2]"
          >
            {msg("Сохранить")}
          </Button>
        </div>
      </form>
    </div>
  );
}
