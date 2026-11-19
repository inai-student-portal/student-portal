'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { TranslationsEditor } from "@/components/admin/TranslationsEditor";
import { localContent, type Translations } from "@/lib/cms-content";
import { RelatedNewsPicker } from "@/components/admin/RelatedNewsPicker";
import { CmsPreview } from "@/components/admin/CmsPreview";
import { getImageUrl } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  TextInput, Textarea, Select, FileInput,
  Switch, MultiSelect, Badge, Button
} from '@mantine/core';
import {
  IconDeviceFloppy, IconArrowLeft, IconPhoto,
  IconTag, IconCalendar, IconFileText, IconSettings,
} from '@tabler/icons-react';
import Link from 'next/link';
import { newsAPI, uploadAPI } from '@/lib/api';
import { slugFromTitle } from '@/lib/slugs';
import { newsPublicationLabel, previewPublicationDate, localInputToUtc } from '@/lib/datetime-local';

const categories = ['События', 'Конференции', 'Мероприятия', 'Партнёрство', 'Достижения', 'Учебный процесс', 'Стажировки'];
const tags = ['IT', 'Образование', 'Германия', 'Студенты', 'Наука', 'Карьера', 'Конкурс', 'Международный'];

export default function CreateNewsPage() {
  const { locale, msg } = useLocale();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [translations, setTranslations] = useState<Translations>({});
  const [relatedIds, setRelatedIds] = useState<number[] | null>(null);
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [selTags, setSelTags] = useState<string[]>([]);
  const [status, setStatus] = useState<string | null>('draft');
  const [publishDate, setPublishDate] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  // SEO fields
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoKeywords, setSeoKeywords] = useState('');

  const [activeTab, setActiveTab] = useState<'content' | 'seo'>('content');

  const handleTitleChange = (val: string) => {
    setTitle(val);
    // Auto-generate slug
    setSlug(slugFromTitle(val));
  };

  const handleImageUpload = async (file: File | null) => {
    if (!file) return;
    setUploadError("");
    if (file.size > 5 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 5)); return; }

    try {
      setUploading(true);
      const result = await uploadAPI.uploadNewsImage(file);
      setCoverImage(result.url);
    } catch (error: unknown) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (loading || uploading) return;
    setFormError("");
    if (!title.trim() || !content.trim()) {
      setFormError(msg("Заполните обязательные поля: заголовок и текст новости"));
      return;
    }

    try {
      setLoading(true);

      const newsData = {
        title,
        slug: slug || slugFromTitle(title),
        excerpt: excerpt || null,
        content, translations, related_ids: relatedIds,
        category: category || null,
        tags: selTags.length > 0 ? selTags : null,
        status: status || 'draft',
        publish_date: localInputToUtc(publishDate),
        cover_image: coverImage || null,
        is_pinned: isPinned,
        seo_title: seoTitle || null,
        seo_description: seoDescription || null,
        seo_keywords: seoKeywords || null,
      };

      await newsAPI.create(newsData);
      editorChanged(false);

      router.push('/admin/news');
    } catch (error: unknown) {
      console.error('Failed to create news:', error);
      setFormError(error instanceof Error ? error.message : msg("Ошибка при создании новости"));
    } finally {
      setLoading(false);
    }
  };

  return (
      <div data-admin-editor className="max-w-[1400px] mx-auto space-y-6">
        {formError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(formError)}</p>}

        {/* ── Шапка страницы ── */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
          <div className="space-y-1">
            <Link href="/admin/news" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#00c5b5] transition-colors mb-1">
              <IconArrowLeft size={14} />
              {msg("Назад к новостям")}
            </Link>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Добавление новости")}</h1>
              <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">
                {msg(newsPublicationLabel(status, publishDate))}
              </Badge>
            </div>
            <p className="text-xs text-gray-400">{msg("Создание новой публикации для КГИИПИ")}</p>
          </div>

          {/* Кнопки действий */}
          <div className="flex flex-wrap items-center gap-2.5">
            <CmsPreview kind="news" article={{
              ...localContent({ title, excerpt, content, translations }, locale), cover_image: coverImage,
              publish_date: previewPublicationDate(publishDate),
            }} />
            <Button
              onClick={handleSubmit}
              loading={loading}
            disabled={uploading}
              leftSection={<IconDeviceFloppy size={16} />}
              className="bg-[#00c5b5] hover:bg-[#00b0a2]"
              radius="xl"
            >
              {msg("Сохранить новость")}
            </Button>
          </div>
        </div>

        {/* ── Двухколоночный макет ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

          {/* ── Левая колонка: Основной контент ── */}
          <div className="xl:col-span-2 space-y-5">

            {/* Блок ввода заголовка */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
              <TextInput
                  label={msg("Заголовок новости")}
                  placeholder={msg("Введите информативный заголовок...")}
                  value={title}
                  onChange={(e) => handleTitleChange(e.currentTarget.value)}
                  required
                  radius="md"
                  classNames={{
                    label: 'text-xs font-bold text-[#1a2744] mb-1.5',
                    input: 'text-base font-medium text-[#1a2744]'
                  }}
              />
              <div className="flex items-center justify-between bg-[#f4f6fb] px-3 py-2 rounded-xl border border-[#e4e8f0]/40">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Slug:</span>
                  <span className="text-xs font-mono text-gray-600 truncate">/{slug || msg("авто-генерация")}</span>
                </div>
              </div>
            </div>

            {/* Переключение разделов */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">

              {/* Текстовые вкладки */}
              <div className="flex items-center gap-6 border-b border-[#e4e8f0] pb-3 mb-5">
                <button
                    type="button"
                    onClick={() => setActiveTab('content')}
                    className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                        activeTab === 'content' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                    }`}
                >
                  {msg("Контент")}
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('seo')}
                    className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                        activeTab === 'seo' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                    }`}
                >
                  SEO
                </button>
              </div>

              {/* Вкладка Контента */}
              {activeTab === 'content' && (
                  <div className="space-y-5">
                    <Textarea
                        label={msg("Краткое описание (Аннотация)")}
                        placeholder={msg("Пара предложений для превью ленты...")}
                        value={excerpt}
                        onChange={(e) => setExcerpt(e.currentTarget.value)}
                        minRows={3}
                        radius="md"
                        classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                    />

                    <Textarea
                        label={msg("Текст новости")}
                        placeholder={msg("Подробный текст публикации...")}
                        value={content}
                        onChange={(e) => setContent(e.currentTarget.value)}
                        minRows={12}
                        required
                        radius="md"
                        classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                    />
                    <TranslationsEditor value={translations} onChange={next => { setTranslations(next); editorChanged(); }} />
                      <RelatedNewsPicker value={relatedIds} onChange={next => { setRelatedIds(next); editorChanged(); }} />
                  </div>
              )}

              {/* Вкладка SEO */}
              {activeTab === 'seo' && (
                  <div className="space-y-4">
                    <TextInput
                      label={msg("SEO заголовок")}
                      placeholder={msg("Заголовок для поисковых систем...")}
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.currentTarget.value)}
                      radius="md"
                      description={msg("Рекомендуется 50–60 символов")}
                      classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                    />
                    <Textarea
                      label="Meta description"
                      placeholder={msg("Описание для выдачи в поисковиках...")}
                      value={seoDescription}
                      onChange={(e) => setSeoDescription(e.currentTarget.value)}
                      minRows={3}
                      radius="md"
                      description={msg("Рекомендуется 120–160 символов")}
                      classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                    />
                    <TextInput
                      label={msg("Ключевые слова")}
                      placeholder={msg("Через запятую...")}
                      value={seoKeywords}
                      onChange={(e) => setSeoKeywords(e.currentTarget.value)}
                      radius="md"
                      classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                    />
                  </div>
              )}

            </div>
          </div>

          {/* ── Правая колонка: Сайдбар настроек ── */}
          <div className="space-y-5">

            {/* Параметры публикации */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                <IconSettings size={16} className="text-[#00c5b5]" />
                {msg("Публикация")}
              </h3>
              <div className="space-y-3">
                <Select
                    label={msg("Статус")}
                    data={[
                      { value: 'draft',     label: msg("Черновик") },
                      { value: 'published', label: msg("Опубликовано") },
                      { value: 'archived',  label: msg("В архив") },
                    ]}
                    value={status}
                    onChange={setStatus}
                    radius="md"
                    size="sm"
                    classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                />
                <TextInput
                    label={`${msg("Дата публикации")} · ${msg("Бишкек (UTC+6)")}`}
                    type="datetime-local"
                    value={publishDate}
                    onChange={(e) => setPublishDate(e.currentTarget.value)}
                    leftSection={<IconCalendar size={15} />}
                    radius="md"
                    size="sm"
                    classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                />
              </div>
            </div>

            {/* Классификация */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                <IconTag size={16} className="text-blue-500" />
                {msg("Классификация")}
              </h3>
              <div className="space-y-3">
                <Select
                    label={msg("Категория")}
                    placeholder={msg("Выберите категорию")}
                    data={categories.map(value => ({ value, label: msg(value) }))}
                    value={category}
                    onChange={setCategory}
                    radius="md"
                    size="sm"
                    classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                />
                <MultiSelect
                    label={msg("Теги")}
                    placeholder={msg("Выберите теги")}
                    data={tags.map(value => ({ value, label: msg(value) }))}
                    value={selTags}
                    onChange={setSelTags}
                    radius="md"
                    size="sm"
                    clearable
                    searchable
                    classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                />
              </div>
            </div>

            {/* Обложка */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                <IconPhoto size={16} className="text-amber-500" />
                {msg("Обложка новости")}
              </h3>
              <div className="space-y-3">
                <FileInput
                  placeholder={uploading ? msg("Загрузка...") : msg("Загрузить изображение")}
                  accept="image/jpeg,image/png,image/gif,image/webp"
                      description={msg("Максимальный размер файла — {0} МиБ.", 5)}
                      error={uploadError || undefined}
                  onChange={handleImageUpload}
                  disabled={uploading}
                  radius="md"
                  size="sm"
                  leftSection={<IconPhoto size={15} />}
                />
                {coverImage && (
                  <div className="mt-2">
                    <img
                      src={getImageUrl(coverImage)}
                      alt={msg("Предпросмотр")}
                      className="w-full rounded-lg"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Дополнительно */}
            <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                <IconFileText size={16} className="text-purple-500" />
                {msg("Дополнительно")}
              </h3>

              <div className="space-y-3.5 pt-1">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <span className="block text-xs font-semibold text-[#1a2744]">{msg("Закрепить наверху")}</span>
                    <span className="block text-[11px] text-gray-400">{msg("Показывать первой в списке")}</span>
                  </div>
                  <Switch
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.currentTarget.checked)}
                    color="teal"
                    size="md"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
  );
}
