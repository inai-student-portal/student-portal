'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { CmsPreview } from "@/components/admin/CmsPreview";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { TextInput, Textarea, Select, Button, Switch, FileInput } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconEye, IconPlus, IconTrash, IconUpload } from '@tabler/icons-react';
import Link from 'next/link';
import { pagesAPI, uploadAPI, getImageUrl } from '@/lib/api';

const menuLocations = [
  { value: 'none', label: 'Не показывать в меню' },
  { value: 'about', label: 'О нас' },
  { value: 'applicants', label: 'Абитуриентам' },
  { value: 'students', label: 'Студентам' },
  { value: 'alumni', label: 'Выпускникам' },
];

const blockTypes = [
  { value: 'text', label: 'Текст' },
  { value: 'image', label: 'Изображение' },
  { value: 'text-image', label: 'Текст + Изображение' },
];

interface ContentBlock {
  id: string;
  type: 'text' | 'image' | 'text-image';
  content: string;
  format?: "text" | "html";
  image_url: string;
  image_alt?: string;
  layout: 'left' | 'right';
}

export default function EditPagePage() {
  const { msg } = useLocale();
  const router = useRouter();
  const params = useParams();
  const pageId = parseInt(params.id as string);

  const [uploadError, setUploadError] = useState<Record<string, string>>({});
  const [uploadCount, setUploadCount] = useState(0);
  const uploading = uploadCount > 0;
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState("");

  // Form state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [showInMenu, setShowInMenu] = useState(false);
  const [menuLocation, setMenuLocation] = useState<string>('none');
  const [menuOrder, setMenuOrder] = useState('0');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');
  const [isPublished, setIsPublished] = useState(false);

  // Content blocks
  const [blocks, setBlocks] = useState<ContentBlock[]>([
    { id: '1', type: 'text', content: '', image_url: '', layout: 'left' }
  ]);

  useEffect(() => {
    loadPage();
  }, [pageId]);

  async function loadPage() {
    try {
      setInitialLoading(true);
      setLoadFailure("");
      const data = await pagesAPI.getById(pageId);

      setTitle(data.title || '');
      setSlug(data.slug || '');
      setShowInMenu(data.show_in_menu || false);
      setMenuLocation(data.menu_location || 'none');
      setMenuOrder(data.menu_order?.toString() || '0');
      setMetaTitle(data.meta_title || '');
      setMetaDescription(data.meta_description || '');
      setMetaKeywords(data.meta_keywords || '');
      setIsPublished(data.is_published || false);

      // Load content blocks or create default block
      if (data.content_blocks && data.content_blocks.length > 0) {
        setBlocks(data.content_blocks.map((block: Omit<ContentBlock, "id">, index: number) => ({
          ...block,
          id: `${Date.now()}-${index}`
        })));
      } else if (data.content) {
        // Convert legacy content to a text block
        setBlocks([{
          id: '1',
          type: 'text',
          content: data.content,
          format: "html",
          image_url: '',
          layout: 'left'
        }]);
      }
    } catch (error) {
      console.error('Failed to load page:', error);
      setLoadFailure(error instanceof Error ? error.message : "Не удалось загрузить запись.");
    } finally {
      setInitialLoading(false);
    }
  }

  function addBlock() {
    const newBlock: ContentBlock = {
      id: crypto.randomUUID(),
      type: 'text',
      content: '',
      image_url: '',
      layout: 'left'
    };
    setBlocks(current => [...current, newBlock]);
    editorChanged();
  }

  function removeBlock(id: string) {
    setBlocks(current => current.filter(b => b.id !== id));
    editorChanged();
  }

  function moveBlock(index: number, step: number) {
    setBlocks(current => {
      const target = index + step;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    editorChanged();
  }

  function updateBlock<K extends keyof ContentBlock>(id: string, field: K, value: ContentBlock[K]) {
    setBlocks(current => current.map(b => b.id === id ? { ...b, [field]: value } : b));
  }

  async function handleImageUpload(blockId: string, file: File | null) {
    if (!file) return;
    setUploadError(current => ({ ...current, [blockId]: "" }));
    if (file.size > 10 * 1024 * 1024) { setUploadError(current => ({ ...current, [blockId]: msg("Максимальный размер файла — {0} МиБ.", 10) })); return; }

    setUploadCount(count => count + 1);
    try {
      const result = await uploadAPI.uploadPageImage(file);
      updateBlock(blockId, 'image_url', result.url);
      editorChanged();
    } catch (error: unknown) {
      setUploadError(current => ({ ...current, [blockId]: error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл") }));
    } finally {
      setUploadCount(count => count - 1);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    setFormError("");

    if (!title || !slug) {
      setFormError(msg("Заполните обязательные поля: Название и Slug"));
      return;
    }

    // Validate blocks
    const hasContent = blocks.some(b => (b.type !== "image" && b.content.trim()) ||
      (b.type !== "text" && b.image_url));
    if (showInMenu && menuLocation === "none") {
      setFormError(msg("Выберите раздел меню."));
      return;
    }
    if (!hasContent) {
      setFormError(msg("Добавьте хотя бы один блок с содержимым"));
      return;
    }

    try {
      setLoading(true);

      const data = {
        title,
        slug,
        content_blocks: blocks.map(({type, content, format, image_url, image_alt, layout}) => ({type, content, format, image_url, image_alt, layout})), // Remove temporary id
        show_in_menu: showInMenu,
        menu_location: menuLocation,
        menu_order: parseInt(menuOrder) || 0,
        meta_title: metaTitle || null,
        meta_description: metaDescription || null,
        meta_keywords: metaKeywords || null,
        is_published: isPublished
      };

      await pagesAPI.update(pageId, data);
      editorChanged(false);
      router.push('/admin/pages');
    } catch (error: unknown) {
      console.error('Failed to update page:', error);
      setFormError(msg("Ошибка при обновлении:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  if (loadFailure) return <div role="alert" className="space-y-3 p-5">
    <p>{msg(loadFailure)}</p>
    <Button type="button" onClick={() => void loadPage()}>{msg("Повторить загрузку")}</Button>
    <Link className="ml-3 underline" href="/admin/pages">{msg("Назад")}</Link>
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
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Редактировать страницу")}</h1>
          <p className="text-xs text-gray-400">{msg("Обновите информацию о странице")}</p>
        </div>

        <div className="flex items-center gap-3">
          {isPublished && slug && (
            <a
              href={`/pages/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs text-blue-600 hover:text-blue-700 transition-colors"
            >
              <IconEye size={16} />
              {msg("Просмотр")}
            </a>
          )}
          <Link
            href="/admin/pages"
            className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-[#00c5b5] transition-colors"
          >
            <IconArrowLeft size={16} />
            {msg("Назад")}
          </Link>
        </div>
      </div>

      <form data-admin-editor onSubmit={handleSubmit} className="space-y-6">
        {formError && <p role="alert" className="text-red-700">{formError}</p>}
        <CmsPreview page title={title} blocks={blocks} />

        {/* Basic Info */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Основная информация")}</h2>

          <TextInput
            label={msg("Название страницы")}
            placeholder={msg("О нас")}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            required
            size="sm"
          />

          <TextInput
            label="Slug (URL)"
            placeholder="about-us"
            value={slug}
            onChange={(e) => setSlug(e.currentTarget.value)}
            required
            size="sm"
            description={msg("Используется в URL: /pages/slug")}
          />



          <Switch
            label={msg("Опубликовать страницу")}
            checked={isPublished}
            onChange={(e) => setIsPublished(e.currentTarget.checked)}
          />
        </div>

        {/* Menu Settings */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Настройки меню")}</h2>

          <Switch
            label={msg("Показывать в меню навигации")}
            description={msg("Страница будет отображаться в выбранном разделе меню")}
            checked={showInMenu}
            onChange={(e) => setShowInMenu(e.currentTarget.checked)}
          />

          {showInMenu && (
            <>
              <Select
                label={msg("Расположение в меню")}
                placeholder={msg("Выберите раздел")}
                data={menuLocations.map(item => ({ ...item, label: msg(item.label) }))}
                value={menuLocation}
                onChange={(val) => setMenuLocation(val || 'none')}
                size="sm"
              />

              <TextInput
                label={msg("Порядок в меню")}
                placeholder="0"
                type="number"
                min="0"
                value={menuOrder}
                onChange={(e) => setMenuOrder(e.currentTarget.value)}
                size="sm"
                description={msg("Меньшее число = выше в списке")}
              />
            </>
          )}
        </div>

        {/* Content Blocks */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Блоки контента")}</h2>
            <button
              type="button"
              onClick={addBlock}
              className="inline-flex items-center gap-2 text-xs text-[#00c5b5] hover:text-[#00b0a2] font-semibold"
            >
              <IconPlus size={14} />
              {msg("Добавить блок")}
            </button>
          </div>

          <div className="space-y-4">
            {blocks.map((block, index) => (
              <div key={block.id} className="border border-gray-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">

                    <span className="text-xs font-semibold text-gray-600">{msg("Блок") + " "}{index + 1}</span>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button type="button" size="compact-xs" variant="subtle" disabled={index === 0}
                      onClick={() => moveBlock(index, -1)} aria-label={msg("Переместить блок выше")}>↑</Button>
                    <Button type="button" size="compact-xs" variant="subtle" disabled={index === blocks.length - 1}
                      onClick={() => moveBlock(index, 1)} aria-label={msg("Переместить блок ниже")}>↓</Button>
                    <Select aria-label={msg("Тип блока")}
                      data={blockTypes.map(item => ({ ...item, label: msg(item.label) }))}
                      value={block.type}
                      onChange={(val) => updateBlock(block.id, 'type', val === 'image' || val === 'text-image' ? val : 'text')}
                      size="xs"
                      className="w-48"
                    />
                    {blocks.length > 1 && (
                      <button
                        type="button"
                        aria-label={msg("Удалить блок")}
                        onClick={() => removeBlock(block.id)}
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <IconTrash size={16} />
                      </button>
                    )}
                  </div>
                </div>

                {(block.type === 'text' || block.type === 'text-image') && (
                  <div className="space-y-2">
                    <Select label={msg("Формат блока")} value={block.format || "text"}
                      data={[{value:"text",label:msg("Обычный текст")},{value:"html",label:"HTML"}]}
                      onChange={value => updateBlock(block.id, "format", value === "html" ? "html" : "text")} />
                    <Textarea
                    placeholder={msg("Введите текст блока...")}
                    value={block.content}
                    onChange={(e) => updateBlock(block.id, 'content', e.currentTarget.value)}
                    size="sm"
                    rows={4}
                  />
                  </div>
                )}

                {(block.type === 'image' || block.type === 'text-image') && (
                  <div className="space-y-2">
                    <FileInput
                      label={msg("Изображение")}
                      placeholder={msg("Выберите изображение")}
                      accept="image/jpeg,image/png,image/gif,image/webp"
                      description={msg("Максимальный размер файла — {0} МиБ.", 10)}
                      error={uploadError[block.id] || undefined}
                      disabled={uploading}
                      onChange={(file) => handleImageUpload(block.id, file)}
                      leftSection={<IconUpload size={16} />}
                      size="sm"
                    />
                    {block.image_url && <TextInput label={msg("Описание изображения для экранного диктора")}
                      value={block.image_alt || ""} onChange={event => updateBlock(block.id, "image_alt", event.currentTarget.value)} />}
                    {block.image_url && (
                      <div className="mt-2">
                        <img
                          src={getImageUrl(block.image_url)}
                          alt={msg("Предпросмотр")}
                          className="w-full max-w-md h-48 object-cover rounded-lg border border-gray-200"
                        />
                      </div>
                    )}
                  </div>
                )}

                {block.type === 'text-image' && (
                  <Select
                    label={msg("Расположение изображения")}
                    data={[
                      { value: 'left', label: msg("Слева") },
                      { value: 'right', label: msg("Справа") },
                    ]}
                    value={block.layout}
                    onChange={(val) => updateBlock(block.id, 'layout', val === 'right' ? 'right' : 'left')}
                    size="sm"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* SEO */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("SEO настройки")}</h2>

          <TextInput
            label="Meta Title"
            placeholder={msg("Заголовок для поисковых систем")}
            value={metaTitle}
            onChange={(e) => setMetaTitle(e.currentTarget.value)}
            size="sm"
          />

          <Textarea
            label="Meta Description"
            placeholder={msg("Описание для поисковых систем")}
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.currentTarget.value)}
            size="sm"
            rows={3}
          />

          <TextInput
            label="Meta Keywords"
            placeholder={msg("ключевые, слова, через, запятую")}
            value={metaKeywords}
            onChange={(e) => setMetaKeywords(e.currentTarget.value)}
            size="sm"
          />
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/pages"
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
