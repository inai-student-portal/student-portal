'use client';

import type { AdminEvent } from "@/lib/admin-records";

import { editorChanged } from "@/components/admin/EditorGuard";
import { TranslationsEditor } from "@/components/admin/TranslationsEditor";
import { localContent, type Translations } from "@/lib/cms-content";
import { StaffPicker } from "@/components/admin/StaffPicker";
import { CmsPreview } from "@/components/admin/CmsPreview";
import { getImageUrl } from "@/lib/api";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
    TextInput, Textarea, Select, FileInput,
    Switch, MultiSelect, Badge, Button
} from '@mantine/core';
import {
    IconDeviceFloppy, IconArrowLeft, IconPhoto,
    IconTag, IconCalendar, IconEye, IconFileText,
    IconSettings, IconTrash, IconMapPin, IconClock, IconUser
} from '@tabler/icons-react';
import Link from 'next/link';
import { eventsAPI, uploadAPI } from '@/lib/api';
import { slugFromTitle } from '@/lib/slugs';

const categories = ['Воркаут', 'Хакатоны', 'Гостевые лекции', 'Праздники', 'Конференции', 'Дни открытых дверей', 'Олимпиады', 'Спорт'];
const tags = ['IT', 'Программирование', 'DAAD', 'Студсовет', 'Карьера', 'Германия', 'Мастер-класс'];

export default function EditEventPage() {
    const { locale, msg, formatLocale } = useLocale();
    const router = useRouter();
  // Next.js 16 route params are async in page props; useParams resolves them in client components.
  const params = useParams<{ id: string }>();
  const eventId = Number(params.id);
    const [formError, setFormError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [loadFailure, setLoadFailure] = useState("");
  const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    const [eventData, setEventData] = useState<AdminEvent | null>(null);
    const [title, setTitle] = useState('');
    const [slug, setSlug] = useState('');
    const [excerpt, setExcerpt] = useState('');
    const [translations, setTranslations] = useState<Translations>({});
  const [content, setContent] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [selTags, setSelTags] = useState<string[]>([]);
    const [status, setStatus] = useState<string | null>('draft');
    const [eventDate, setEventDate] = useState('');
    const [eventTime, setEventTime] = useState('');
    const [location, setLocation] = useState('');
    const [staffId, setStaffId] = useState<number | null>(null);
    const [organizer, setOrganizer] = useState('');
    const [coverImage, setCoverImage] = useState('');
    const [isFeatured, setIsFeatured] = useState(false);

    // SEO fields
    const [seoTitle, setSeoTitle] = useState('');
    const [seoDescription, setSeoDescription] = useState('');
    const [seoKeywords, setSeoKeywords] = useState('');

    const [activeTab, setActiveTab] = useState<'content' | 'seo'>('content');

    useEffect(() => {
        loadEvent();
    }, [eventId]);

    async function loadEvent() {
        try {
            setLoading(true);
      setLoadFailure("");
            const data = await eventsAPI.getById(eventId);
            setEventData(data);

            // Populate form fields
            setTitle(data.title || '');
            setSlug(data.slug || '');
            setExcerpt(data.excerpt || '');
            setContent(data.content || '');
      setTranslations(data.translations || {});
            setCategory(data.category || null);
            setSelTags(data.tags || []);
            setStatus(data.status || 'draft');
            setEventDate(data.event_date || '');
            setEventTime(data.event_time || '');
            setLocation(data.location || '');
            setOrganizer(data.organizer || '');
      setStaffId(data.organizer_teacher_id || null);
            setCoverImage(data.cover_image || '');
            setIsFeatured(data.is_featured || false);
            setSeoTitle(data.seo_title || '');
            setSeoDescription(data.seo_description || '');
            setSeoKeywords(data.seo_keywords || '');
        } catch (error) {
            console.error('Failed to load event:', error);
            setLoadFailure(error instanceof Error ? error.message : "Не удалось загрузить запись.");
        } finally {
            setLoading(false);
        }
    }

    const handleTitleChange = (val: string) => {
        setTitle(val);
        // Preserve existing article URL when changing its headline.
    };

    const handleImageUpload = async (file: File | null) => {
        if (!file) return;
    setUploadError("");
    if (file.size > 5 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 5)); return; }

        try {
            setUploading(true);
            const result = await uploadAPI.uploadEventImage(file);
            setCoverImage(result.url);
        } catch (error: unknown) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
            setUploading(false);
        }
    };

    const handleSave = async () => {
    if (saving || uploading) return;
    setFormError("");
        if (!title.trim() || !content.trim()) {
            setFormError(msg("Заполните обязательные поля: название и описание мероприятия"));
            return;
        }

        try {
            setSaving(true);

            const updateData = {
                title,
                slug,
                excerpt: excerpt || null,
                content, translations,
                category: category || null,
                tags: selTags.length > 0 ? selTags : null,
                status: status || 'draft',
                event_date: eventDate || null,
                event_time: eventTime || null,
                location: location || null,
                organizer: organizer || null, organizer_teacher_id: staffId,
                cover_image: coverImage || null,
                is_featured: isFeatured,
                seo_title: seoTitle || null,
                seo_description: seoDescription || null,
                seo_keywords: seoKeywords || null,
            };

            await eventsAPI.update(eventId, updateData);
      editorChanged(false);

            router.push('/admin/events');
        } catch (error: unknown) {
            console.error('Failed to update event:', error);
            setFormError(error instanceof Error ? error.message : msg("Ошибка при сохранении изменений"));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm(msg("Вы уверены, что хотите удалить это мероприятие?"))) return;

        try {
            await eventsAPI.delete(eventId);

            router.push('/admin/events');
        } catch (error) {
            console.error('Failed to delete event:', error);
            setFormError(msg("Ошибка при удалении мероприятия"));
        }
    };

    if (loading) {
        return (
            <div className="max-w-[1400px] mx-auto space-y-6">
                <div className="text-center py-20">
                    <p className="text-gray-400">{msg("Загрузка...")}</p>
                </div>
            </div>
        );
    }

    if (loadFailure || !eventData) {
        return (
            <div className="max-w-[1400px] mx-auto space-y-6">
                <div className="text-center py-20">
                    <p className="text-gray-400">{msg(loadFailure || "Мероприятие не найдено")}</p>
                    <Button type="button" onClick={() => void loadEvent()}>{msg("Повторить загрузку")}</Button>
        <Link href="/admin/events" className="text-[#00c5b5] hover:underline mt-4 inline-block">
                        {msg("Вернуться к списку")}
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div data-admin-editor className="max-w-[1400px] mx-auto space-y-6">
        {formError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(formError)}</p>}

            {/* ── Шапка страницы ── */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
                <div className="space-y-1">
                    <Link href="/admin/events" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#00c5b5] transition-colors mb-1">
                        <IconArrowLeft size={14} />
                        {msg("Назад к мероприятиям")}
                    </Link>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Редактировать мероприятие")}</h1>
                        <Badge
                            size="sm"
                            variant="light"
                            color={status === 'published' ? 'teal' : status === 'archived' ? 'red' : 'gray'}
                            radius="sm"
                            className="font-bold"
                        >
                            {msg(status === "published" ? "Опубликовано" : status === "archived" ? "Снято с публикации" : "Черновик")}
                        </Badge>
                    </div>
                    <p className="text-xs text-gray-400">
                        ID: <span className="font-mono text-gray-600">{eventId}</span>{" " + msg("· Просмотры:") + " "}<span className="font-semibold text-gray-600">{eventData.views?.toLocaleString(formatLocale) || 0}</span>{" " + msg("· Создано:") + " "}<span className="text-gray-600">{new Date(eventData.created_at).toLocaleDateString(formatLocale)}</span>
                    </p>
                </div>

                {/* Действия */}
                <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                        onClick={handleDelete}
                        variant="light"
                        color="red"
                        leftSection={<IconTrash size={16} />}
                        radius="xl"
                        size="sm"
                    >
                        {msg("Удалить")}
                    </Button>
                    <CmsPreview kind="event" article={{
              ...localContent({ title, excerpt, content, translations }, locale), cover_image: coverImage,
              event_date: eventDate, event_time: eventTime, location, organizer, organizer_teacher_id: staffId,
            }} />
            <Button
                        onClick={handleSave}
                        loading={saving}
            disabled={uploading}
                        leftSection={<IconDeviceFloppy size={16} />}
                        className="bg-[#00c5b5] hover:bg-[#00b0a2]"
                        radius="xl"
                    >
                        {msg("Сохранить изменения")}
                    </Button>
                </div>
            </div>

            {/* ── Сетка ── */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

                {/* Левая сторона */}
                <div className="xl:col-span-2 space-y-5">

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
                        <TextInput
                            label={msg("Название мероприятия")}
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
                                <span className="text-xs font-mono text-gray-600 truncate">/{slug}</span>
                            </div>
                        </div>
                    </div>

                    {/* Текстовые тумблеры */}
                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm">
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

                        {activeTab === 'content' && (
                            <div className="space-y-5">
                                <Textarea
                                    label={msg("Краткий анонс")}
                                    value={excerpt}
                                    onChange={(e) => setExcerpt(e.currentTarget.value)}
                                    minRows={3}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />

                                <Textarea
                                    label={msg("Детальное описание программы")}
                                    value={content}
                                    onChange={(e) => setContent(e.currentTarget.value)}
                                    minRows={12}
                                    required
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />
                    <TranslationsEditor value={translations} onChange={next => { setTranslations(next); editorChanged(); }} />
                            </div>
                        )}

                        {activeTab === 'seo' && (
                            <div className="space-y-4">
                                <TextInput
                                    label={msg("SEO заголовок")}
                                    value={seoTitle}
                                    onChange={(e) => setSeoTitle(e.currentTarget.value)}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                                />
                                <Textarea
                                    label="Meta description"
                                    value={seoDescription}
                                    onChange={(e) => setSeoDescription(e.currentTarget.value)}
                                    minRows={3}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                                />
                                <TextInput
                                    label={msg("Ключевые слова")}
                                    value={seoKeywords}
                                    onChange={(e) => setSeoKeywords(e.currentTarget.value)}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Правая колонка — параметры события */}
                <div className="space-y-5">

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconCalendar size={16} className="text-[#00c5b5]" />
                            {msg("Когда и где")}
                        </h3>
                        <div className="space-y-3">
                            <TextInput
                                label={msg("Дата проведения")}
                                type="date"
                                value={eventDate}
                                onChange={(e) => setEventDate(e.currentTarget.value)}
                                leftSection={<IconCalendar size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label={msg("Время начала")}
                                type="time"
                                value={eventTime}
                                onChange={(e) => setEventTime(e.currentTarget.value)}
                                leftSection={<IconClock size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label={msg("Место проведения")}
                                value={location}
                                onChange={(e) => setLocation(e.currentTarget.value)}
                                leftSection={<IconMapPin size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label={msg("Организатор")}
                                value={organizer}
                                onChange={(e) => setOrganizer(e.currentTarget.value)}
                                leftSection={<IconUser size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <StaffPicker value={staffId} onChange={value => { setStaffId(value); editorChanged(); }} />
                        </div>
                    </div>

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconTag size={16} className="text-blue-500" />
                            {msg("Параметры")}
                        </h3>
                        <div className="space-y-3">
                            <Select
                                label={msg("Статус записи")}
                                data={[
                                    { value: 'draft',     label: msg("Черновик") },
                                    { value: 'published', label: msg("Опубликовано") },
                                    { value: 'archived',  label: msg("Снято с публикации") },
                                ]}
                                value={status}
                                onChange={setStatus}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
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

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconPhoto size={16} className="text-amber-500" />
                            {msg("Обложка мероприятия")}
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

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconSettings size={16} className="text-purple-500" />
                            {msg("Опции")}
                        </h3>
                        <div className="space-y-3.5 pt-1">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <span className="block text-xs font-semibold text-[#1a2744]">{msg("Главное событие")}</span>
                                    <span className="block text-[11px] text-gray-400">{msg("Закрепить в слайдере на главной")}</span>
                                </div>
                                <Switch
                                    checked={isFeatured}
                                    onChange={(e) => setIsFeatured(e.currentTarget.checked)}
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
