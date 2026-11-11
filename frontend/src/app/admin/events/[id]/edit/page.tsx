'use client';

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

const categories = ['Воркаут', 'Хакатоны', 'Гостевые лекции', 'Праздники', 'Конференции', 'Олимпиады', 'Спорт'];
const tags = ['IT', 'Программирование', 'DAAD', 'Студсовет', 'Карьера', 'Германия', 'Мастер-класс'];

export default function EditEventPage() {
    const router = useRouter();
  // Next.js 16 route params are async in page props; useParams resolves them in client components.
  const params = useParams<{ id: string }>();
  const eventId = Number(params.id);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);

    const [eventData, setEventData] = useState<any>(null);
    const [title, setTitle] = useState('');
    const [slug, setSlug] = useState('');
    const [excerpt, setExcerpt] = useState('');
    const [content, setContent] = useState('');
    const [category, setCategory] = useState<string | null>(null);
    const [selTags, setSelTags] = useState<string[]>([]);
    const [status, setStatus] = useState<string | null>('draft');
    const [eventDate, setEventDate] = useState('');
    const [eventTime, setEventTime] = useState('');
    const [location, setLocation] = useState('');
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
            const data = await eventsAPI.getById(eventId);
            setEventData(data);

            // Populate form fields
            setTitle(data.title || '');
            setSlug(data.slug || '');
            setExcerpt(data.excerpt || '');
            setContent(data.content || '');
            setCategory(data.category || null);
            setSelTags(data.tags || []);
            setStatus(data.status || 'draft');
            setEventDate(data.event_date || '');
            setEventTime(data.event_time || '');
            setLocation(data.location || '');
            setOrganizer(data.organizer || '');
            setCoverImage(data.cover_image || '');
            setIsFeatured(data.is_featured || false);
            setSeoTitle(data.seo_title || '');
            setSeoDescription(data.seo_description || '');
            setSeoKeywords(data.seo_keywords || '');
        } catch (error) {
            console.error('Failed to load event:', error);
            alert('Ошибка загрузки мероприятия');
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

        try {
            setUploading(true);
            const result = await uploadAPI.uploadEventImage(file);
            setCoverImage(result.url);
        } catch (error) {
            console.error('Failed to upload image:', error);
            alert('Ошибка загрузки изображения');
        } finally {
            setUploading(false);
        }
    };

    const handleSave = async () => {
        if (!title || !content) {
            alert('Заполните обязательные поля: название и описание мероприятия');
            return;
        }

        try {
            setSaving(true);

            const updateData = {
                title,
                slug,
                excerpt: excerpt || null,
                content,
                category: category || null,
                tags: selTags.length > 0 ? selTags : null,
                status: status || 'draft',
                event_date: eventDate || null,
                event_time: eventTime || null,
                location: location || null,
                organizer: organizer || null,
                cover_image: coverImage || null,
                is_featured: isFeatured,
                seo_title: seoTitle || null,
                seo_description: seoDescription || null,
                seo_keywords: seoKeywords || null,
            };

            await eventsAPI.update(eventId, updateData);
            alert('Изменения сохранены!');
            router.push('/admin/events');
        } catch (error: any) {
            console.error('Failed to update event:', error);
            alert(error.message || 'Ошибка при сохранении изменений');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Вы уверены, что хотите удалить это мероприятие?')) return;

        try {
            await eventsAPI.delete(eventId);
            alert('Мероприятие удалено');
            router.push('/admin/events');
        } catch (error) {
            console.error('Failed to delete event:', error);
            alert('Ошибка при удалении мероприятия');
        }
    };

    if (loading) {
        return (
            <div className="max-w-[1400px] mx-auto space-y-6">
                <div className="text-center py-20">
                    <p className="text-gray-400">Загрузка...</p>
                </div>
            </div>
        );
    }

    if (!eventData) {
        return (
            <div className="max-w-[1400px] mx-auto space-y-6">
                <div className="text-center py-20">
                    <p className="text-gray-400">Мероприятие не найдено</p>
                    <Link href="/admin/events" className="text-[#00c5b5] hover:underline mt-4 inline-block">
                        Вернуться к списку
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-[1400px] mx-auto space-y-6">

            {/* ── Шапка страницы ── */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
                <div className="space-y-1">
                    <Link href="/admin/events" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#00c5b5] transition-colors mb-1">
                        <IconArrowLeft size={14} />
                        Назад к мероприятиям
                    </Link>
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-2xl font-bold text-[#1a2744]">Редактировать мероприятие</h1>
                        <Badge
                            size="sm"
                            variant="light"
                            color={status === 'published' ? 'teal' : status === 'archived' ? 'red' : 'gray'}
                            radius="sm"
                            className="font-bold"
                        >
                            {status === 'published' ? 'Активно' : status === 'archived' ? 'Завершено' : 'Черновик'}
                        </Badge>
                    </div>
                    <p className="text-xs text-gray-400">
                        ID: <span className="font-mono text-gray-600">{eventId}</span> · Просмотры: <span className="font-semibold text-gray-600">{eventData.views?.toLocaleString('ru') || 0}</span> · Создано: <span className="text-gray-600">{new Date(eventData.created_at).toLocaleDateString('ru')}</span>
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
                        Удалить
                    </Button>
                    <Button
                        onClick={handleSave}
                        loading={saving}
                        leftSection={<IconDeviceFloppy size={16} />}
                        className="bg-[#00c5b5] hover:bg-[#00b0a2]"
                        radius="xl"
                    >
                        Сохранить изменения
                    </Button>
                </div>
            </div>

            {/* ── Сетка ── */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">

                {/* Левая сторона */}
                <div className="xl:col-span-2 space-y-5">

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
                        <TextInput
                            label="Название мероприятия"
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
                                Контент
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
                                    label="Краткий анонс"
                                    value={excerpt}
                                    onChange={(e) => setExcerpt(e.currentTarget.value)}
                                    minRows={3}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />

                                <Textarea
                                    label="Детальное описание программы"
                                    value={content}
                                    onChange={(e) => setContent(e.currentTarget.value)}
                                    minRows={12}
                                    required
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />
                            </div>
                        )}

                        {activeTab === 'seo' && (
                            <div className="space-y-4">
                                <TextInput
                                    label="SEO заголовок"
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
                                    label="Ключевые слова"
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
                            Когда и где
                        </h3>
                        <div className="space-y-3">
                            <TextInput
                                label="Дата проведения"
                                type="date"
                                value={eventDate}
                                onChange={(e) => setEventDate(e.currentTarget.value)}
                                leftSection={<IconCalendar size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label="Время начала"
                                type="time"
                                value={eventTime}
                                onChange={(e) => setEventTime(e.currentTarget.value)}
                                leftSection={<IconClock size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label="Место проведения"
                                value={location}
                                onChange={(e) => setLocation(e.currentTarget.value)}
                                leftSection={<IconMapPin size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label="Организатор"
                                value={organizer}
                                onChange={(e) => setOrganizer(e.currentTarget.value)}
                                leftSection={<IconUser size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                        </div>
                    </div>

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconTag size={16} className="text-blue-500" />
                            Параметры
                        </h3>
                        <div className="space-y-3">
                            <Select
                                label="Статус записи"
                                data={[
                                    { value: 'draft',     label: 'Черновик' },
                                    { value: 'published', label: 'Опубликовано' },
                                    { value: 'archived',  label: 'Завершено' },
                                ]}
                                value={status}
                                onChange={setStatus}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <Select
                                label="Категория"
                                placeholder="Выберите категорию"
                                data={categories}
                                value={category}
                                onChange={setCategory}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <MultiSelect
                                label="Теги"
                                placeholder="Выберите теги"
                                data={tags}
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
                            Обложка мероприятия
                        </h3>
                        <div className="space-y-3">
                            <FileInput
                                placeholder={uploading ? "Загрузка..." : "Загрузить изображение"}
                                accept="image/*"
                                onChange={handleImageUpload}
                                disabled={uploading}
                                radius="md"
                                size="sm"
                                leftSection={<IconPhoto size={15} />}
                            />
                            {coverImage && (
                                <div className="mt-2">
                                    <img
                                        src={`http://localhost:8000${coverImage}`}
                                        alt="Preview"
                                        className="w-full rounded-lg"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconSettings size={16} className="text-purple-500" />
                            Опции
                        </h3>
                        <div className="space-y-3.5 pt-1">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <span className="block text-xs font-semibold text-[#1a2744]">Главное событие</span>
                                    <span className="block text-[11px] text-gray-400">Закрепить в слайдере на главной</span>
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