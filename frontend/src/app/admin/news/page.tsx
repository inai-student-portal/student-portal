'use client';

import { useState, useEffect } from 'react';
import { TextInput, Select, Badge, Pagination } from '@mantine/core';
import {
  IconSearch, IconPlus, IconCalendar, IconEye,
  IconEdit, IconTrash, IconFilter, IconTag
} from '@tabler/icons-react';
import Link from 'next/link';
import { newsAPI } from '@/lib/api';

const categories = ['Все категории', 'События', 'Конференции', 'Мероприятия', 'Партнёрство', 'Достижения', 'Учебный процесс', 'Стажировки'];

export default function NewsListPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string | null>('Все категории');
  const [activeStatus, setActiveStatus] = useState<'all' | 'published' | 'draft' | 'archived'>('all');
  const [news, setNews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadNews();
  }, [activeStatus, category, search]);

  async function loadNews() {
    try {
      setLoading(true);
      const params: any = {};

      if (activeStatus !== 'all') {
        params.status = activeStatus;
      }

      if (category && category !== 'Все категории') {
        params.category = category;
      }

      if (search) {
        params.search = search;
      }

      const data = await newsAPI.getAll(params);
      setNews(data);
    } catch (error) {
      console.error('Failed to load news:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Удалить новость?')) return;

    try {
      await newsAPI.delete(id);
      loadNews();
    } catch (error) {
      console.error('Failed to delete news:', error);
      alert('Ошибка при удалении новости');
    }
  }

  const filteredNews = news;
  const allNews = news;
  const publishedCount = news.filter(n => n.status === 'published').length;
  const draftCount = news.filter(n => n.status === 'draft').length;
  const archivedCount = news.filter(n => n.status === 'archived').length;

  return (
      <div className="max-w-[1400px] mx-auto space-y-6">

        {/* ── Шапка страницы ── */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e4e8f0] pb-5">
          <div className="space-y-0.5">
            <h1 className="text-2xl font-bold text-[#1a2744]">Новости</h1>
            <p className="text-xs text-gray-400">Управление публикациями, академическими анонсами и статьями института</p>
          </div>

          <Link
              href="/admin/news/create"
              className="inline-flex items-center justify-center gap-2 bg-[#00c5b5] hover:bg-[#00b0a2] text-white px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm"
          >
            <IconPlus size={16} />
            Добавить новость
          </Link>
        </div>

        {/* ── Панель фильтров и Текстовый тумблер статусов ── */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl p-5 shadow-sm space-y-5">

          {/* Текстовые вкладки статусов */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#e4e8f0] pb-3.5">
            <button
                type="button"
                onClick={() => setActiveStatus('all')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'all' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              Все ({allNews.length})
            </button>
            <button
                type="button"
                onClick={() => setActiveStatus('published')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'published' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              Опубликованные ({publishedCount})
            </button>
            <button
                type="button"
                onClick={() => setActiveStatus('draft')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'draft' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              Черновики ({draftCount})
            </button>
            <button
                type="button"
                onClick={() => setActiveStatus('archived')}
                className={`text-xs font-bold uppercase tracking-wider transition-colors duration-200 ${
                    activeStatus === 'archived' ? 'text-[#00c5b5]' : 'text-gray-400 hover:text-gray-600'
                }`}
            >
              В архиве ({archivedCount})
            </button>
          </div>

          {/* Поля поиска и фильтрации */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <TextInput
                  placeholder="Поиск по заголовку новости..."
                  leftSection={<IconSearch size={16} className="text-gray-400" />}
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  radius="md"
                  size="sm"
              />
            </div>
            <div>
              <Select
                  data={categories}
                  value={category}
                  onChange={setCategory}
                  leftSection={<IconFilter size={15} className="text-gray-400" />}
                  radius="md"
                  size="sm"
              />
            </div>
          </div>
        </div>

        {/* ── Табличный список новостей ── */}
        <div className="bg-white border border-[#e4e8f0] rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
              <tr className="bg-[#f8faff] border-b border-[#e4e8f0]">
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider w-[45%]">Заголовок новости</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Категория</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Дата публикации</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Просмотры</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">Статус</th>
                <th className="p-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider text-right">Действия</th>
              </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e8f0]/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                    Загрузка...
                  </td>
                </tr>
              ) : filteredNews.length > 0 ? (
                  filteredNews.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50/60 transition-colors">
                        {/* Название */}
                        <td className="p-4">
                          <div className="font-semibold text-sm text-[#1a2744] hover:text-[#00c5b5] transition-colors">
                            <Link href={`/admin/news/${item.id}/edit`}>{item.title}</Link>
                          </div>
                        </td>

                        {/* Категория */}
                        <td className="p-4 text-xs text-gray-500 font-medium">
                      <span className="bg-[#f0f3f9] text-[#4a5568] px-2.5 py-1 rounded-md inline-flex items-center gap-1.5">
                        <IconTag size={12} className="text-gray-400" />
                        {item.category || 'Без категории'}
                      </span>
                        </td>

                        {/* Дата */}
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                            <IconCalendar size={14} className="text-gray-400" />
                            {item.publish_date ? new Date(item.publish_date).toLocaleDateString('ru') : 'Не указана'}
                          </div>
                        </td>

                        {/* Просмотры */}
                        <td className="p-4">
                          <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                            <IconEye size={14} className="text-gray-400" />
                            {item.views?.toLocaleString('ru') || 0}
                          </div>
                        </td>

                        {/* Статус */}
                        <td className="p-4">
                          {item.status === 'published' && (
                              <Badge size="sm" variant="light" color="teal" radius="sm" className="font-bold">Опубликовано</Badge>
                          )}
                          {item.status === 'draft' && (
                              <Badge size="sm" variant="light" color="gray" radius="sm" className="font-bold">Черновик</Badge>
                          )}
                          {item.status === 'archived' && (
                              <Badge size="sm" variant="light" color="red" radius="sm" className="font-bold">В архиве</Badge>
                          )}
                        </td>

                        {/* Действия */}
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                                href={`/admin/news/${item.id}/edit`}
                                className="p-1.5 text-gray-400 hover:text-[#00c5b5] hover:bg-gray-100 rounded-lg transition-all"
                                title="Редактировать"
                            >
                              <IconEdit size={16} />
                            </Link>
                            <button
                                onClick={() => handleDelete(item.id)}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                title="Удалить"
                            >
                              <IconTrash size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                  ))
              ) : (
                  <tr>
                    <td colSpan={6} className="text-center p-10 text-xs text-gray-400 font-medium">
                      Новости, удовлетворяющие фильтрам, не найдены.
                    </td>
                  </tr>
              )}
              </tbody>
            </table>
          </div>

          {/* Пагинация */}
          {filteredNews.length > 0 && (
              <div className="p-4 bg-gray-50/50 border-t border-[#e4e8f0] flex items-center justify-between">
            <span className="text-xs text-gray-400 font-medium">
              Показано {filteredNews.length} из {filteredNews.length} записей
            </span>
                <Pagination total={1} size="sm" color="teal" radius="md" />
              </div>
          )}
        </div>

      </div>
  );
}
