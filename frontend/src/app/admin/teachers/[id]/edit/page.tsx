'use client';

import { editorChanged } from "@/components/admin/EditorGuard";
import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { TextInput, Textarea, Select, Button, FileInput } from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconUpload, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { teachersAPI, uploadAPI, getImageUrl } from '@/lib/api';

const categories = [
  { value: 'leadership', label: 'Руководство' },
  { value: 'teacher', label: 'Преподаватель' },
  { value: 'project_bureau', label: 'Проектное бюро' },
  { value: 'staff', label: 'Сотрудник' }
];

export default function EditTeacherPage() {
  const { msg } = useLocale();
  const router = useRouter();
  const params = useParams();
  const teacherId = parseInt(params.id as string);

  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadFailure, setLoadFailure] = useState("");

  // Form state
  const [fullName, setFullName] = useState('');
  const [shortName, setShortName] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [photo, setPhoto] = useState('');
  const [academicTitle, setAcademicTitle] = useState('');
  const [degree, setDegree] = useState('');
  const [category, setCategory] = useState<string>('teacher');
  const [order, setOrder] = useState('0');

  const [education, setEducation] = useState<Array<{ year: string; institution: string; degree: string }>>([
    { year: '', institution: '', degree: '' }
  ]);

  const [qualifications, setQualifications] = useState<Array<{ year: string; place: string; topic: string }>>([
    { year: '', place: '', topic: '' }
  ]);

  const [achievements, setAchievements] = useState<string[]>(['']);

  useEffect(() => {
    loadTeacher();
  }, [teacherId]);

  async function loadTeacher() {
    try {
      setInitialLoading(true);
      setLoadFailure("");
      const data = await teachersAPI.getById(teacherId);

      setFullName(data.full_name || '');
      setShortName(data.short_name || '');
      setRole(data.role || '');
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setPhoto(data.photo || '');
      setAcademicTitle(data.academic_title || '');
      setDegree(data.degree || '');
      setCategory(data.category || 'teacher');
      setOrder(data.order?.toString() || '0');

      if (data.education && data.education.length > 0) {
        setEducation(data.education);
      }

      if (data.qualifications && data.qualifications.length > 0) {
        setQualifications(data.qualifications);
      }

      if (data.achievements && data.achievements.length > 0) {
        setAchievements(data.achievements);
      }
    } catch (error) {
      console.error('Failed to load teacher:', error);
      setLoadFailure(error instanceof Error ? error.message : "Не удалось загрузить запись.");
    } finally {
      setInitialLoading(false);
    }
  }

  async function handlePhotoUpload(file: File | null) {
    if (!file) return;
    setUploadError("");
    if (file.size > 10 * 1024 * 1024) { setUploadError(msg("Максимальный размер файла — {0} МиБ.", 10)); return; }

    try {
      setUploading(true);
      const result = await uploadAPI.uploadTeacherPhoto(file);
      setPhoto(result.file_url);
    } catch (error) {
      setUploadError(error instanceof Error ? msg(error.message) : msg("Не удалось загрузить файл"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    setFormError("");

    if (!fullName || !category) {
      setFormError(msg("Заполните обязательные поля: ФИО и Категория"));
      return;
    }

    try {
      setLoading(true);

      const filteredEducation = education.filter(e => e.year || e.institution || e.degree);
      const filteredQualifications = qualifications.filter(q => q.year || q.place || q.topic);
      const filteredAchievements = achievements.filter(a => a.trim() !== '');

      const data = {
        full_name: fullName,
        short_name: shortName || null,
        role: role || null,
        email: email || null,
        phone: phone || null,
        photo: photo || null,
        academic_title: academicTitle || null,
        degree: degree || null,
        education: filteredEducation.length > 0 ? filteredEducation : null,
        qualifications: filteredQualifications.length > 0 ? filteredQualifications : null,
        achievements: filteredAchievements.length > 0 ? filteredAchievements : null,
        category,
        order: parseInt(order) || 0
      };

      await teachersAPI.update(teacherId, data);
      editorChanged(false);
      router.push('/admin/teachers');
    } catch (error: unknown) {
      console.error('Failed to update teacher:', error);
      setFormError(msg("Ошибка при обновлении:") + " " + (error instanceof Error ? error.message : msg("Неизвестная ошибка")));
    } finally {
      setLoading(false);
    }
  }

  if (loadFailure) return <div role="alert" className="space-y-3 p-5">
    <p>{msg(loadFailure)}</p>
    <Button type="button" onClick={() => void loadTeacher()}>{msg("Повторить загрузку")}</Button>
    <Link className="ml-3 underline" href="/admin/teachers">{msg("Назад")}</Link>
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
          <h1 className="text-2xl font-bold text-[#1a2744]">{msg("Редактировать")}</h1>
          <p className="text-xs text-gray-400">{msg("Обновите информацию о сотруднике")}</p>
        </div>

        <Link
          href="/admin/teachers"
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
            label={msg("ФИО")}
            placeholder={msg("Иванов Иван Иванович")}
            value={fullName}
            onChange={(e) => setFullName(e.currentTarget.value)}
            required
            size="sm"
          />

          <TextInput
            label={msg("Краткое имя (опционально)")}
            placeholder={msg("И. Иванов")}
            value={shortName}
            onChange={(e) => setShortName(e.currentTarget.value)}
            size="sm"
          />

          <TextInput
            label={msg("Должность")}
            placeholder={msg("Преподаватель, Ректор, Секретарь...")}
            value={role}
            onChange={(e) => setRole(e.currentTarget.value)}
            size="sm"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextInput
              label="Email"
              placeholder="email@inai.kg"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.currentTarget.value)}
              size="sm"
            />

            <TextInput
              label={msg("Телефон")}
              placeholder="+996 555 123 456"
              value={phone}
              onChange={(e) => setPhone(e.currentTarget.value)}
              size="sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label={msg("Категория")}
              placeholder={msg("Выберите категорию")}
              data={categories.map(item => ({ ...item, label: msg(item.label) }))}
              value={category}
              onChange={(val) => setCategory(val || 'teacher')}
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

          {/* Photo Upload */}
          <div>
            <label className="block text-sm font-medium mb-2">{msg("Фото")}</label>
            {photo && (
              <div className="mb-3">
                <img src={getImageUrl(photo)} alt={msg("Текущее изображение")} className="w-24 h-24 rounded-lg object-cover border-2 border-gray-200" />
              </div>
            )}
            <FileInput
              placeholder={msg("Выберите новое фото")}
              accept="image/jpeg,image/png,image/gif,image/webp"
              description={msg("Максимальный размер файла — {0} МиБ.", 10)}
              error={uploadError || undefined}
              onChange={handlePhotoUpload}
              leftSection={<IconUpload size={16} />}
              disabled={uploading}
              size="sm"
            />
          </div>
        </div>

        {/* Academic Info */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Академическая информация")}</h2>

          <TextInput
            label={msg("Ученое звание")}
            placeholder={msg("Доцент, Профессор...")}
            value={academicTitle}
            onChange={(e) => setAcademicTitle(e.currentTarget.value)}
            size="sm"
          />

          <TextInput
            label={msg("Ученая степень")}
            placeholder={msg("Кандидат наук, Доктор наук...")}
            value={degree}
            onChange={(e) => setDegree(e.currentTarget.value)}
            size="sm"
          />
        </div>

        {/* Education */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Образование")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setEducation([...education, { year: '', institution: '', degree: '' }])}
            >
              {msg("Добавить")}
            </Button>
          </div>

          {education.map((edu, index) => (
            <div key={index} className="p-4 bg-gray-50 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">{msg("Запись #")}{index + 1}</span>
                {education.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setEducation(education.filter((_, i) => i !== index))}
                    className="text-red-500 hover:text-red-700"
                  >
                    <IconTrash size={16} />
                  </button>
                )}
              </div>

              <TextInput
                label={msg("Год")}
                placeholder="2020"
                value={edu.year}
                onChange={(e) => {
                  const newEdu = [...education];
                  newEdu[index].year = e.currentTarget.value;
                  setEducation(newEdu);
                }}
                size="sm"
              />

              <TextInput
                label={msg("Учебное заведение")}
                placeholder={msg("Название университета")}
                value={edu.institution}
                onChange={(e) => {
                  const newEdu = [...education];
                  newEdu[index].institution = e.currentTarget.value;
                  setEducation(newEdu);
                }}
                size="sm"
              />

              <TextInput
                label={msg("Специальность/Степень")}
                placeholder={msg("Информатика")}
                value={edu.degree}
                onChange={(e) => {
                  const newEdu = [...education];
                  newEdu[index].degree = e.currentTarget.value;
                  setEducation(newEdu);
                }}
                size="sm"
              />
            </div>
          ))}
        </div>

        {/* Qualifications */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Повышение квалификации")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setQualifications([...qualifications, { year: '', place: '', topic: '' }])}
            >
              {msg("Добавить")}
            </Button>
          </div>

          {qualifications.map((qual, index) => (
            <div key={index} className="p-4 bg-gray-50 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-500">{msg("Запись #")}{index + 1}</span>
                {qualifications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setQualifications(qualifications.filter((_, i) => i !== index))}
                    className="text-red-500 hover:text-red-700"
                  >
                    <IconTrash size={16} />
                  </button>
                )}
              </div>

              <TextInput
                label={msg("Год")}
                placeholder="2022"
                value={qual.year}
                onChange={(e) => {
                  const newQual = [...qualifications];
                  newQual[index].year = e.currentTarget.value;
                  setQualifications(newQual);
                }}
                size="sm"
              />

              <TextInput
                label={msg("Место")}
                placeholder={msg("Название организации")}
                value={qual.place}
                onChange={(e) => {
                  const newQual = [...qualifications];
                  newQual[index].place = e.currentTarget.value;
                  setQualifications(newQual);
                }}
                size="sm"
              />

              <Textarea
                label={msg("Тема")}
                placeholder={msg("Описание курса повышения квалификации")}
                value={qual.topic}
                onChange={(e) => {
                  const newQual = [...qualifications];
                  newQual[index].topic = e.currentTarget.value;
                  setQualifications(newQual);
                }}
                size="sm"
                rows={2}
              />
            </div>
          ))}
        </div>

        {/* Achievements */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#1a2744] uppercase tracking-wider">{msg("Достижения и награды")}</h2>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() => setAchievements([...achievements, ''])}
            >
              {msg("Добавить")}
            </Button>
          </div>

          {achievements.map((achievement, index) => (
            <div key={index} className="flex gap-2">
              <Textarea
                placeholder={msg("Описание достижения или награды")}
                value={achievement}
                onChange={(e) => {
                  const newAch = [...achievements];
                  newAch[index] = e.currentTarget.value;
                  setAchievements(newAch);
                }}
                size="sm"
                rows={2}
                className="flex-1"
              />
              {achievements.length > 1 && (
                <button
                  type="button"
                  onClick={() => setAchievements(achievements.filter((_, i) => i !== index))}
                  className="text-red-500 hover:text-red-700 p-2"
                >
                  <IconTrash size={16} />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <Link
            href="/admin/teachers"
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
