'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    TextInput, Textarea, Select, FileInput,
    Switch, MultiSelect, Badge, Button
} from '@mantine/core';
import {
    IconDeviceFloppy, IconArrowLeft, IconPhoto,
    IconTag, IconCalendar, IconFileText, IconSettings,
    IconMapPin, IconClock, IconUser
} from '@tabler/icons-react';
import Link from 'next/link';
import { eventsAPI, uploadAPI } from '@/lib/api';

const categories = ['Воркаут', 'Хакатоны', 'Гостевые лекции', 'Праздники', 'Конференции', 'Олимпиады', 'Спорт'];
const tags = ['IT', 'Программирование', 'DAAD', 'Студсовет', 'Карьера', 'Германия', 'Мастер-класс'];

export default function CreateEventPage() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);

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

    const handleTitleChange = (val: string) => {
        setTitle(val);
        setSlug(val.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''));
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

    const handleSubmit = async () => {
        if (!title || !content) {
            alert('Заполните обязательные поля: название и описание мероприятия');
            return;
        }

        try {
            setLoading(true);

            const eventData = {
                title,
                slug: slug || title.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, ''),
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

            await eventsAPI.create(eventData);
            alert('Мероприятие успешно создано!');
            router.push('/admin/events');
        } catch (error: any) {
            console.error('Failed to create event:', error);
            alert(error.message || 'Ошибка при создании мероприятия');
        } finally {
            setLoading(false);
        }
    };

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
                        <h1 className="text-2xl font-bold text-[#1a2744]">Добавление мероприятия</h1>
                        <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">
                            Черновик
                        </Badge>
                    </div>
                    <p className="text-xs text-gray-400">Создание нового события или лекции в календаре КГИИПИ</p>
                </div>

                {/* Кнопки действий */}
                <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                        onClick={handleSubmit}
                        loading={loading}
                        leftSection={<IconDeviceFloppy size={16} />}
                        className="bg-[#00c5b5] hover:bg-[#00b0a2]"
                        radius="xl"
                    >
                        Сохранить мероприятие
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
                            label="Название мероприятия"
                            placeholder="Например: Осенний Хакатон КГИИПИ 2026..."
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
                                <span className="text-xs font-mono text-gray-600 truncate">/{slug || 'авто-генерация'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Контент и переключение разделов */}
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

                        {/* Вкладка Контента */}
                        {activeTab === 'content' && (
                            <div className="space-y-5">
                                <Textarea
                                    label="Краткое описание"
                                    placeholder="Краткая информация о мероприятии..."
                                    value={excerpt}
                                    onChange={(e) => setExcerpt(e.currentTarget.value)}
                                    minRows={3}
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />

                                <Textarea
                                    label="Описание программы"
                                    placeholder="Подробное описание мероприятия, программа, условия участия..."
                                    value={content}
                                    onChange={(e) => setContent(e.currentTarget.value)}
                                    minRows={12}
                                    required
                                    radius="md"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1.5' }}
                                />
                            </div>
                        )}

                        {/* Вкладка SEO */}
                        {activeTab === 'seo' && (
                            <div className="space-y-4">
                                <TextInput
                                    label="SEO заголовок"
                                    placeholder="Заголовок для поисковых систем..."
                                    value={seoTitle}
                                    onChange={(e) => setSeoTitle(e.currentTarget.value)}
                                    radius="md"
                                    description="Рекомендуется 50–60 символов"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                                />
                                <Textarea
                                    label="Meta description"
                                    placeholder="Описание для выдачи в поисковиках..."
                                    value={seoDescription}
                                    onChange={(e) => setSeoDescription(e.currentTarget.value)}
                                    minRows={3}
                                    radius="md"
                                    description="Рекомендуется 120–160 символов"
                                    classNames={{ label: 'text-xs font-bold text-[#1a2744] mb-1' }}
                                />
                                <TextInput
                                    label="Ключевые слова"
                                    placeholder="Через запятую..."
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
                            Публикация
                        </h3>
                        <div className="space-y-3">
                            <Select
                                label="Статус"
                                data={[
                                    { value: 'draft', label: 'Черновик' },
                                    { value: 'published', label: 'Опубликовано' },
                                    { value: 'archived', label: 'Завершено' },
                                ]}
                                value={status}
                                onChange={setStatus}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                        </div>
                    </div>

                    {/* Детали мероприятия */}
                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconCalendar size={16} className="text-blue-500" />
                            Детали мероприятия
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
                                placeholder="Например: Конференц-зал (3 этаж)"
                                value={location}
                                onChange={(e) => setLocation(e.currentTarget.value)}
                                leftSection={<IconMapPin size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                            <TextInput
                                label="Организатор"
                                placeholder="Например: Студсовет"
                                value={organizer}
                                onChange={(e) => setOrganizer(e.currentTarget.value)}
                                leftSection={<IconUser size={15} />}
                                radius="md"
                                size="sm"
                                classNames={{ label: 'text-xs font-semibold text-gray-600 mb-1' }}
                            />
                        </div>
                    </div>

                    {/* Классификация */}
                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-4">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconTag size={16} className="text-purple-500" />
                            Классификация
                        </h3>
                        <div className="space-y-3">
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

                    {/* Обложка */}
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

                    {/* Дополнительно */}
                    <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-3">
                        <h3 className="text-xs font-bold text-[#1a2744] uppercase tracking-wider border-b border-gray-100 pb-3 flex items-center gap-2">
                            <IconFileText size={16} className="text-rose-500" />
                            Дополнительно
                        </h3>

                        <div className="space-y-3.5 pt-1">
                            <div className="flex items-center justify-between gap-4">
                                <div>
                                    <span className="block text-xs font-semibold text-[#1a2744]">Рекомендуемое</span>
                                    <span className="block text-[11px] text-gray-400">Показывать в топе</span>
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
