'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { TextInput, Textarea, Select, Button, FileInput, Switch } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconUpload } from '@tabler/icons-react';
import Link from 'next/link';
import { documentsAPI, uploadAPI } from '@/lib/api';

const categories = [
  { value: 'regulations', label: 'Положения' },
  { value: 'forms', label: 'Формы' },
  { value: 'schedules', label: 'Расписания (общее)' },
  { value: 'schedules-academic', label: 'График учебного процесса' },
  { value: 'schedules-exams', label: 'График сессии' },
  { value: 'schedules-defense', label: 'График защиты проектов' },
  { value: 'syllabi', label: 'Учебные планы' },
  { value: 'guidelines', label: 'Методические указания' },
  { value: 'other', label: 'Прочее' }
];

export default function CreateDocumentPage() {
  const { msg } = useLocale();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('forms');
  const [version, setVersion] = useState('');
  const [author, setAuthor] = useState('');
  const [order, setOrder] = useState('0');
  const [isPublished, setIsPublished] = useState(false);

  // File state
  const [filePath, setFilePath] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [fileType, setFileType] = useState('');

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setFormError(msg("Максимальный размер файла — {0} МиБ.", 50));
      return;
    }
    setFormError("");

    try {
      setUploading(true);
      const result = await uploadAPI.uploadDocument(file);
      setFilePath(result.url);
      setFileName(file.name);
      setFileSize(result.size);
      setFileType(result.content_type || file.type);
    } catch (error: unknown) {
      console.error('Failed to upload file:', error);
      setFormError(msg("Ошибка при загрузке файла:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    setFormError("");

    if (!title || !category || !filePath) {
      setFormError(msg("Заполните обязательные поля: Название, Категория и загрузите файл"));
      return;
    }

    try {
      setLoading(true);

      const data = {
        title,
        description: description || null,
        file_path: filePath,
        file_name: fileName,
        file_size: fileSize,
        file_type: fileType,
        category,
        version: version || null,
        author: author || null,
        order: parseInt(order) || 0,
        is_published: isPublished
      };

      await documentsAPI.create(data);
      editorChanged(false);
      router.push('/admin/documents');
    } catch (error: unknown) {
      console.error('Failed to create document:', error);
      setFormError(msg("Ошибка при создании:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-[900px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Добавить документ")}</h1>
          <p className="text-xs text-gray-400">{msg("Загрузите новый документ или файл")}</p>
        </div>

        <Link
          href="/admin/documents"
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
            label={msg("Название документа")}
            placeholder={msg("Положение о приеме студентов")}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            required
            size="sm"
          />

          <Textarea
            label={msg("Описание")}
            placeholder={msg("Краткое описание документа")}
            value={description}
            onChange={(e) => setDescription(e.currentTarget.value)}
            size="sm"
            rows={3}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label={msg("Категория")}
              placeholder={msg("Выберите категорию")}
              data={categories.map(item => ({ ...item, label: msg(item.label) }))}
              value={category}
              onChange={(val) => setCategory(val || 'forms')}
              required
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextInput
              label={msg("Версия (опционально)")}
              placeholder="1.0, 2023, v2"
              value={version}
              onChange={(e) => setVersion(e.currentTarget.value)}
              size="sm"
            />

            <TextInput
              label={msg("Автор (опционально)")}
              placeholder={msg("Имя автора")}
              value={author}
              onChange={(e) => setAuthor(e.currentTarget.value)}
              size="sm"
            />
          </div>

          <Switch
            label={msg("Опубликовать документ")}
            checked={isPublished}
            onChange={(e) => setIsPublished(e.currentTarget.checked)}
          />
        </div>

        {/* File Upload */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Файл документа")}</h2>

          <div>
            <label className="block text-sm font-medium mb-2">
              {msg("Загрузить файл") + " "}<span className="text-red-500">*</span>
            </label>
            <FileInput
              label={msg("Файл документа")}
              description={msg("Максимальный размер файла — {0} МиБ.", 50)}
              placeholder={msg("Выберите файл (PDF, DOCX, XLSX, PPTX, TXT, ZIP, до 50MB)")}
              accept=".pdf,.docx,.xlsx,.pptx,.txt,.zip"
              onChange={handleFileUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploading}
              size="sm"
            />
            {uploading && (
              <p className="text-xs text-gray-500 mt-2">{msg("Загрузка файла...")}</p>
            )}
            {filePath && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium">{msg("✓ Файл загружен:") + " "}{fileName}</p>
                <p className="text-xs text-green-600 mt-1">
                  {msg("Размер:") + " "}{(fileSize / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/documents"
            className="px-4 py-2.5 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            {msg("Отмена")}
          </Link>
          <Button
            type="submit"
            loading={loading}
            disabled={uploading || !filePath}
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
