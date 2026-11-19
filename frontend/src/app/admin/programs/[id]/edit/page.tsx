'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { ProgramIconPicker } from '@/components/admin/ProgramIconPicker';
import { CmsPreview } from "@/components/admin/CmsPreview";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { TextInput, Textarea, Select, Button, FileInput, Switch } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconUpload, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { programsAPI, uploadAPI, getImageUrl } from '@/lib/api';

const categories = [
  { value: 'bachelor', label: 'Бакалавриат' },
  { value: 'master', label: 'Магистратура' }
];

export default function EditProgramPage() {
  const { msg } = useLocale();
  const router = useRouter();
  const params = useParams();
  const programId = parseInt(params.id as string);

  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState("");

  // Form state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [category, setCategory] = useState<string>('bachelor');
  const [heroImage, setHeroImage] = useState('');
  const [introText, setIntroText] = useState('');
  const [careerText, setCareerText] = useState('');
  const [conclusionText, setConclusionText] = useState('');
  const [order, setOrder] = useState('0');
  const [isPublished, setIsPublished] = useState(false);

  const [features, setFeatures] = useState<Array<{ icon: string; title: string; desc: string }>>([
    { icon: '', title: '', desc: '' }
  ]);

  const [skills, setSkills] = useState<string[]>(['']);

  const [curriculum, setCurriculum] = useState<Array<{ year: string; subjects: string[] }>>([
    { year: '', subjects: [''] }
  ]);

  useEffect(() => {
    loadProgram();
  }, [programId]);

  async function loadProgram() {
    try {
      setInitialLoading(true);
      setLoadFailure("");
      const data = await programsAPI.getById(programId);

      setTitle(data.title || '');
      setSlug(data.slug || '');
      setDescription(data.description || '');
      setImage(data.image || '');
      setCategory(data.category || 'bachelor');
      setHeroImage(data.hero_image || '');
      setIntroText(data.intro_text || '');
      setCareerText(data.career_text || '');
      setConclusionText(data.conclusion_text || '');
      setOrder(data.order?.toString() || '0');
      setIsPublished(data.is_published || false);

      if (data.features && data.features.length > 0) {
        setFeatures(data.features);
      }

      if (data.skills && data.skills.length > 0) {
        setSkills(data.skills);
      }

      if (data.curriculum && data.curriculum.length > 0) {
        setCurriculum(data.curriculum);
      }
    } catch (error) {
      console.error('Failed to load program:', error);
      setLoadFailure(error instanceof Error ? error.message : "Не удалось загрузить запись.");
    } finally {
      setInitialLoading(false);
    }
  }

  async function handleImageUpload(file: File | null) {
    if (!file) return;
    setUploadError("");
    if (file.size > 5 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 5)); return; }

    try {
      setUploadingImage(true);
      const result = await uploadAPI.uploadProgramImage(file);
      setImage(result.url);
    } catch (error) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleHeroUpload(file: File | null) {
    if (!file) return;
    setUploadError("");
    if (file.size > 5 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 5)); return; }

    try {
      setUploadingHero(true);
      const result = await uploadAPI.uploadProgramImage(file);
      setHeroImage(result.url);
    } catch (error) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
      setUploadingHero(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploadingImage || uploadingHero) return;
    setFormError("");

    if (!title || !slug || !description || !category) {
      setFormError(msg("Заполните обязательные поля: Название, Slug, Описание и Категория"));
      return;
    }

    try {
      setLoading(true);

      const filteredFeatures = features.filter(f => f.icon || f.title || f.desc);
      const filteredSkills = skills.filter(s => s.trim() !== '');
      const filteredCurriculum = curriculum
        .filter(c => c.year || c.subjects.some(s => s.trim() !== ''))
        .map(c => ({
          year: c.year,
          subjects: c.subjects.filter(s => s.trim() !== '')
        }));

      const data = {
        title,
        slug,
        description,
        image: image || null,
        category,
        hero_image: heroImage || null,
        intro_text: introText || null,
        career_text: careerText || null,
        conclusion_text: conclusionText || null,
        features: filteredFeatures.length > 0 ? filteredFeatures : null,
        skills: filteredSkills.length > 0 ? filteredSkills : null,
        curriculum: filteredCurriculum.length > 0 ? filteredCurriculum : null,
        order: parseInt(order) || 0,
        is_published: isPublished
      };

      await programsAPI.update(programId, data);
      editorChanged(false);
      router.push('/admin/programs');
    } catch (error: unknown) {
      console.error('Failed to update program:', error);
      setFormError(msg("Ошибка при обновлении:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  if (loadFailure) return <div role="alert" className="space-y-3 p-5">
    <p>{msg(loadFailure)}</p>
    <Button type="button" onClick={() => void loadProgram()}>{msg("Повторить загрузку")}</Button>
    <Link className="ml-3 underline" href="/admin/programs">{msg("Назад")}</Link>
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
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Редактировать программу")}</h1>
          <p className="text-xs text-gray-400">{msg("Обновите информацию об образовательной программе")}</p>
        </div>

        <Link
          href="/admin/programs"
          className="inline-flex items-center gap-2 text-xs text-gray-500 hover:text-[#00c5b5] transition-colors"
        >
          <IconArrowLeft size={16} />
          {msg("Назад")}
        </Link>
      </div>

      <form data-admin-editor onSubmit={handleSubmit} className="space-y-6">
        {formError && <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-800">{msg(formError)}</p>}
        <CmsPreview program={{
          title, slug, category, description, hero_image: heroImage, intro_text: introText, career_text: careerText,
          conclusion_text: conclusionText, features: features.filter(f => f.icon || f.title || f.desc), skills: skills.filter(s => s.trim()),
          curriculum: curriculum.filter(c => c.year || c.subjects.some(s => s.trim())).map(c => ({ ...c, subjects: c.subjects.filter(s => s.trim()) })),
        }} />

        {/* Basic Info */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Основная информация")}</h2>

          <TextInput
            label={msg("Название программы")}
            placeholder={msg("Информационные системы")}
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
            required
            size="sm"
          />

          <TextInput
            label="Slug (URL)"
            placeholder="information-systems"
            value={slug}
            onChange={(e) => setSlug(e.currentTarget.value)}
            required
            size="sm"
            description={msg("Используется в URL. Только латинские буквы, цифры и дефисы")}
          />

          <Textarea
            label={msg("Описание")}
            placeholder={msg("Краткое описание программы")}
            value={description}
            onChange={(e) => setDescription(e.currentTarget.value)}
            required
            size="sm"
            rows={3}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label={msg("Категория")}
              placeholder={msg("Выберите категорию")}
              data={categories.map(item => ({ ...item, label: msg(item.label) }))}
              value={category}
              onChange={(val) => setCategory(val || 'bachelor')}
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

          <Switch
            label={msg("Опубликовать программу")}
            checked={isPublished}
            onChange={(e) => setIsPublished(e.currentTarget.checked)}
          />

          {/* Card Image Upload */}
          <div>
            <label className="block text-sm font-medium mb-2">{msg("Изображение карточки")}</label>
            {image && (
              <div className="mb-3">
                <img src={getImageUrl(image)} alt={msg("Текущее изображение")} className="w-32 h-32 rounded-lg object-cover border-2 border-gray-200" />
              </div>
            )}
            <FileInput
              placeholder={msg("Выберите новое изображение")}
              accept="image/jpeg,image/png,image/gif,image/webp"
              description={msg("Максимальный размер файла — {0} МиБ.", 5)}
              error={uploadError || undefined}
              onChange={handleImageUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploadingImage}
              size="sm"
            />
          </div>
        </div>

        {/* Page Content */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Контент страницы")}</h2>

          {/* Hero Image Upload */}
          <div>
            <label className="block text-sm font-medium mb-2">{msg("Hero изображение")}</label>
            {heroImage && (
              <div className="mb-3">
                <img src={getImageUrl(heroImage)} alt={msg("Обложка")} className="w-full h-40 rounded-lg object-cover border-2 border-gray-200" />
              </div>
            )}
            <FileInput
              placeholder={msg("Выберите новое hero изображение")}
              accept="image/jpeg,image/png,image/gif,image/webp"
              description={msg("Максимальный размер файла — {0} МиБ.", 5)}
              error={uploadError || undefined}
              onChange={handleHeroUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploadingHero}
              size="sm"
            />
          </div>

          <Textarea
            label={msg("Вступительный текст")}
            placeholder={msg("Текст в начале страницы программы")}
            value={introText}
            onChange={(e) => setIntroText(e.currentTarget.value)}
            size="sm"
            rows={4}
          />

          <Textarea
            label={msg("Карьерные перспективы")}
            placeholder={msg("Информация о карьере после окончания")}
            value={careerText}
            onChange={(e) => setCareerText(e.currentTarget.value)}
            size="sm"
            rows={4}
          />

          <Textarea
            label={msg("Заключительный текст")}
            placeholder={msg("Текст в конце страницы")}
            value={conclusionText}
            onChange={(e) => setConclusionText(e.currentTarget.value)}
            size="sm"
            rows={4}
          />
        </div>

        {/* Features */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Особенности программы")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setFeatures([...features, { icon: '', title: '', desc: '' }])}
            >
              {msg("Добавить")}
            </Button>
          </div>

          {features.map((feature, index) => (
            <div key={index} className="p-4 bg-gray-50 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">{msg("Особенность #")}{index + 1}</span>
                {features.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setFeatures(features.filter((_, i) => i !== index))}
                    className="text-red-500 hover:text-red-700"
                  >
                    <IconTrash size={16} />
                  </button>
                )}
              </div>

              <ProgramIconPicker value={feature.icon} onChange={value => {
                  editorChanged();
                  setFeatures(features.map((item, i) => i === index ? { ...item, icon: value } : item));
                }} />

              <TextInput
                label={msg("Заголовок")}
                placeholder={msg("Название особенности")}
                value={feature.title}
                onChange={(e) => {
                  const newFeatures = [...features];
                  newFeatures[index].title = e.currentTarget.value;
                  setFeatures(newFeatures);
                }}
                size="sm"
              />

              <Textarea
                label={msg("Описание")}
                placeholder={msg("Подробное описание")}
                value={feature.desc}
                onChange={(e) => {
                  const newFeatures = [...features];
                  newFeatures[index].desc = e.currentTarget.value;
                  setFeatures(newFeatures);
                }}
                size="sm"
                rows={2}
              />
            </div>
          ))}
        </div>

        {/* Skills */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Навыки")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setSkills([...skills, ''])}
            >
              {msg("Добавить")}
            </Button>
          </div>

          {skills.map((skill, index) => (
            <div key={index} className="flex gap-2">
              <TextInput
                placeholder={msg("Название навыка")}
                value={skill}
                onChange={(e) => {
                  const newSkills = [...skills];
                  newSkills[index] = e.currentTarget.value;
                  setSkills(newSkills);
                }}
                size="sm"
                className="flex-1"
              />
              {skills.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSkills(skills.filter((_, i) => i !== index))}
                  className="text-red-500 hover:text-red-700 p-2"
                >
                  <IconTrash size={16} />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Curriculum */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Учебный план")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setCurriculum([...curriculum, { year: '', subjects: [''] }])}
            >
              {msg("Добавить год")}
            </Button>
          </div>

          {curriculum.map((curr, yearIndex) => (
            <div key={yearIndex} className="p-4 bg-gray-50 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <TextInput
                  placeholder={msg("Год обучения (например: 1 курс)")}
                  value={curr.year}
                  onChange={(e) => {
                    const newCurr = [...curriculum];
                    newCurr[yearIndex].year = e.currentTarget.value;
                    setCurriculum(newCurr);
                  }}
                  size="sm"
                  className="flex-1 mr-2"
                />
                {curriculum.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCurriculum(curriculum.filter((_, i) => i !== yearIndex))}
                    className="text-red-500 hover:text-red-700"
                  >
                    <IconTrash size={16} />
                  </button>
                )}
              </div>

              <div className="space-y-2 pl-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-gray-600">{msg("Предметы")}</span>
                  <Button
                    size="xs"
                    variant="subtle"
                    onClick={() => {
                      const newCurr = [...curriculum];
                      newCurr[yearIndex].subjects.push('');
                      setCurriculum(newCurr);
                    }}
                  >
                    {msg("+ Предмет")}
                  </Button>
                </div>

                {curr.subjects.map((subject, subjectIndex) => (
                  <div key={subjectIndex} className="flex gap-2">
                    <TextInput
                      placeholder={msg("Название предмета")}
                      value={subject}
                      onChange={(e) => {
                        const newCurr = [...curriculum];
                        newCurr[yearIndex].subjects[subjectIndex] = e.currentTarget.value;
                        setCurriculum(newCurr);
                      }}
                      size="sm"
                      className="flex-1"
                    />
                    {curr.subjects.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const newCurr = [...curriculum];
                          newCurr[yearIndex].subjects = newCurr[yearIndex].subjects.filter((_, i) => i !== subjectIndex);
                          setCurriculum(newCurr);
                        }}
                        className="text-red-500 hover:text-red-700 p-2"
                      >
                        <IconTrash size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/programs"
            className="px-4 py-2.5 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            {msg("Отмена")}
          </Link>
          <Button
            type="submit"
            loading={loading}
            disabled={uploadingImage || uploadingHero}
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
