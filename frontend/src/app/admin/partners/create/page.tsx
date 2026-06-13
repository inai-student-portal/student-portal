'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TextInput, Textarea, Button, FileInput, Switch } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconUpload, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { partnersAPI, uploadAPI, getImageUrl } from '@/lib/api';

export default function CreatePartnerPage() {
  const router = useRouter();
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

    try {
      setUploading(true);
      const result = await uploadAPI.uploadPartnerLogo(file);
      setLogo(result.url);
    } catch (error: any) {
      console.error('Failed to upload logo:', error);
      alert('Ошибка при загрузке логотипа: ' + (error.message || 'Неизвестная ошибка'));
    } finally {
      setUploading(false);
    }
  }

  function addDetail() {
    setDetails([...details, '']);
  }

  function removeDetail(index: number) {
    setDetails(details.filter((_, i) => i !== index));
  }

  function updateDetail(index: number, value: string) {
    const newDetails = [...details];
    newDetails[index] = value;
    setDetails(newDetails);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!title) {
      alert('Заполните обязательное поле: Название');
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
      router.push('/admin/partners');
    } catch (error: any) {
      console.error('Failed to create partner:', error);
      alert('Ошибка при создании: ' + (error.message || 'Неизвестная ошибка'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[900px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">Добавить партнера</h1>
          <p className="text-xs text-gray-400">Создайте новую партнерскую организацию</p>
        </div>

        <Link
          href="/admin/partners"
          className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-[#00c5b5] transition-colors"
        >
          <IconArrowLeft size={16} />
          Назад
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Basic Info */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">Основная информация</h2>

          <TextInput
            label="Название партнера"
            placeholder="Элдик Банк"
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            required
            size="sm"
          />

          <Textarea
            label="Краткое описание"
            placeholder="Описание партнерства и сотрудничества"
            value={shortDesc}
            onChange={(e) => setShortDesc(e.currentTarget.value)}
            size="sm"
            rows={3}
          />

          <TextInput
            label="Ссылка на сайт"
            placeholder="https://example.com"
            value={link}
            onChange={(e) => setLink(e.currentTarget.value)}
            size="sm"
          />

          <TextInput
            label="Порядок сортировки"
            placeholder="0"
            type="number"
            value={order}
            onChange={(e) => setOrder(e.currentTarget.value)}
            size="sm"
          />

          <Switch
            label="Активен"
            checked={isActive}
            onChange={(e) => setIsActive(e.currentTarget.checked)}
          />
        </div>

        {/* Logo Upload */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">Логотип</h2>

          <div>
            <label className="block text-sm font-medium mb-2">
              Загрузить логотип
            </label>
            <FileInput
              placeholder="Выберите изображение (JPG, PNG, до 5MB)"
              accept="image/*"
              onChange={handleLogoUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploading}
              size="sm"
            />
            {uploading && (
              <p className="text-xs text-gray-500 mt-2">Загрузка изображения...</p>
            )}
            {logo && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium">✓ Логотип загружен</p>
                <img
                  src={getImageUrl(logo)}
                  alt="Preview"
                  className="mt-2 w-32 h-32 object-contain border border-gray-200 rounded-lg"
                />
              </div>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">Преимущества сотрудничества</h2>
            <button
              type="button"
              onClick={addDetail}
              className="text-xs text-[#00c5b5] hover:text-[#00b0a2] font-semibold flex items-center gap-1"
            >
              <IconPlus size={14} />
              Добавить
            </button>
          </div>

          <div className="space-y-3">
            {details.map((detail, index) => (
              <div key={index} className="flex gap-2">
                <TextInput
                  placeholder="Проходить стажировки и практику"
                  value={detail}
                  onChange={(e) => updateDetail(index, e.currentTarget.value)}
                  size="sm"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() => removeDetail(index)}
                  className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                  title="Удалить"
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
            Отмена
          </Link>
          <Button
            type="submit"
            loading={loading}
            leftSection={<IconDeviceFloppy size={16} />}
            className="bg-[#00c5b5] hover:bg-[#00b0a2]"
          >
            Сохранить
          </Button>
        </div>
      </form>
    </div>
  );
}
