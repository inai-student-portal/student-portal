'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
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

export default function EditDocumentPage() {
  const { msg } = useLocale();
  const router = useRouter();
  const params = useParams();
  const documentId = parseInt(params.id as string);

  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState("");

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

  useEffect(() => {
    loadDocument();
  }, [documentId]);

  async function loadDocument() {
    try {
      setInitialLoading(true);
      setLoadFailure("");
      const data = await documentsAPI.getById(documentId);

      setTitle(data.title || '');
      setDescription(data.description || '');
      setCategory(data.category || 'forms');
      setVersion(data.version || '');
      setAuthor(data.author || '');
      setOrder(data.order?.toString() || '0');
      setIsPublished(data.is_published || false);
      setFilePath(data.file_path || '');
      setFileName(data.file_name || '');
      setFileSize(data.file_size || 0);
      setFileType(data.file_type || '');
    } catch (error) {
      console.error('Failed to load document:', error);
      setLoadFailure(error instanceof Error ? error.message : "Не удалось загрузить запись.");
    } finally {
      setInitialLoading(false);
    }
  }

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
      setFormError(msg("Заполните обязательные поля: Название, Категория и файл"));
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

      await documentsAPI.update(documentId, data);
      editorChanged(false);
      router.push('/admin/documents');
    } catch (error: unknown) {
      console.error('Failed to update document:', error);
      setFormError(msg("Ошибка при обновлении:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  if (loadFailure) return <div role="alert" className="space-y-3 p-5">
    <p>{msg(loadFailure)}</p>
    <Button type="button" onClick={() => void loadDocument()}>{msg("Повторить загрузку")}</Button>
    <Link className="ml-3 underline" href="/admin/documents">{msg("Назад")}</Link>
  </div>;

  if (initialLoading) {
    return (
      <div className="max-w-[900px] mx-auto py-20 text-center">
        <p className="text-gray-500">{msg("Загрузка...")}</p>
      </div>
    );
  }

  return (
    <div className="max-w-[900px] mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#e4e8f0] pb-5">
        <div className="space-y-0.5">
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Редактировать документ")}</h1>
          <p className="text-xs text-gray-400">{msg("Обновите информацию о документе")}</p>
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

          {filePath && (
            <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800 font-medium">{msg("Текущий файл:") + " "}{fileName}</p>
              <p className="text-xs text-blue-600 mt-1">
                {msg("Размер:") + " "}{(fileSize / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-2">
              {msg("Загрузить новый файл (опционально)")}
            </label>
            <FileInput
              placeholder={msg("Выберите файл для замены (PDF, DOCX, XLSX, PPTX, TXT, ZIP, до 50MB)")}
              accept=".pdf,.docx,.xlsx,.pptx,.txt,.zip"
              onChange={handleFileUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploading}
              size="sm"
            />
            {uploading && (
              <p className="text-xs text-gray-500 mt-2">{msg("Загрузка файла...")}</p>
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
            disabled={uploading}
            leftSection={<IconDeviceFloppy size={16} />}
            className="bg-[#00c5b5] hover:bg-[#00b0a2]"
          >
            {msg("Сохранить изменения")}
          </Button>
        </div>
      </form>
    </div>
  );
}
