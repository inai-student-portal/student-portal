'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import { useState, useEffect } from 'react';
import {
  IconFileText,
  IconSpeakerphone,
  IconCalendarEvent,
  IconUsers,
  IconEye,
  IconClock,
} from '@tabler/icons-react';
import { Avatar, Button } from '@mantine/core';
import { authAPI, dashboardAPI } from '@/lib/api';

export default function DashboardPage() {
  const { msg, formatLocale } = useLocale();
  const [stats, setStats] = useState([
    { label: 'Страниц', value: '0', icon: <IconFileText size={22} />, change: '+0', color: 'bg-blue-500', text: 'text-blue-500' },
    { label: 'Новостей', value: '0', icon: <IconSpeakerphone size={22} />, change: '+0', color: 'bg-[#00c5b5]', text: 'text-[#00c5b5]' },
    { label: 'Мероприятий', value: '0', icon: <IconCalendarEvent size={22} />, change: '+0', color: 'bg-amber-500', text: 'text-amber-500' },
    { label: 'Пользователей', value: '0', icon: <IconUsers size={22} />, change: '0', color: 'bg-purple-500', text: 'text-purple-500' },
    { label: 'Просмотров', value: '0', icon: <IconEye size={22} />, change: '+0%', color: 'bg-emerald-500', text: 'text-emerald-500' },
  ]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    // JWT is HttpOnly: never inspect document.cookie.
    // Verify session and admin role through the actual backend API.
    void authAPI.getMe()
      .then((user: { role: string }) => {
        if (user.role !== 'admin' && user.role !== 'superadmin') {
          window.location.assign('/admin/login');
          return;
        }
        void loadDashboardData();
      })
      .catch(() => { window.location.assign('/admin/login'); });
  }, []);

  async function loadDashboardData() {
    try {
      setLoading(true);
      setLoadError(false);
      const [statsData, activityData] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getActivity(10),
      ]);

      setStats([
        { label: 'Страниц', value: statsData.pages_count.toString(), icon: <IconFileText size={22} />, change: statsData.pages_change, color: 'bg-blue-500', text: 'text-blue-500' },
        { label: 'Новостей', value: statsData.news_count.toString(), icon: <IconSpeakerphone size={22} />, change: statsData.news_change, color: 'bg-[#00c5b5]', text: 'text-[#00c5b5]' },
        { label: 'Мероприятий', value: statsData.events_count.toString(), icon: <IconCalendarEvent size={22} />, change: statsData.events_change, color: 'bg-amber-500', text: 'text-amber-500' },
        { label: 'Пользователей', value: statsData.users_count.toString(), icon: <IconUsers size={22} />, change: statsData.users_change, color: 'bg-purple-500', text: 'text-purple-500' },
        { label: 'Просмотров', value: statsData.views_count.toString(), icon: <IconEye size={22} />, change: statsData.views_change, color: 'bg-emerald-500', text: 'text-emerald-500' },
      ]);

      setRecentActivity(activityData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }
  if (loading) {
    return (
      <div className="w-full space-y-6 text-left">
        <div className="text-center py-10">
          <p className="text-gray-400">{msg("Загрузка данных...")}</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="w-full py-10 text-center space-y-4">
        <p role="alert" className="text-red-700">
          {msg("Не удалось загрузить статистику. Данные временно недоступны.")}
        </p>
        <Button onClick={() => void loadDashboardData()} color="dark">
          {msg("Повторить загрузку")}
        </Button>
      </div>
    );
  }

  return (
      <div className="w-full space-y-6 text-left">

        {/* Сетка карточек статистики (5 штук) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {stats.map((stat, idx) => (
              <div key={idx} className="bg-white p-4 rounded-xl border border-[#e4e8f0] shadow-sm flex flex-col justify-between min-h-[110px]">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-semibold text-[#6b7a99]">{msg(stat.label)}</span>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 ${stat.text}`}>
                    {stat.icon}
                  </div>
                </div>
                <div className="flex justify-between items-end mt-2">
                  <span className="text-xl font-bold text-[#1a2744]">{Number(stat.value).toLocaleString(formatLocale)}</span>
                  <span className="text-[11px] font-bold text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                    {stat.change === '—' ? msg("Всего") : msg("{0} за 7 дней", stat.change)}
              </span>
                </div>
              </div>
          ))}
        </div>

        {/* Блок активности (полная ширина) */}
        <div className="bg-white p-5 rounded-xl border border-[#e4e8f0] shadow-sm">
          <div>
            <h2 className="text-sm font-bold text-[#1a2744] mb-4 flex items-center gap-2">
              <IconClock size={18} className="text-[#00c5b5]" />
              {msg("Последняя активность")}
            </h2>
            <div className="space-y-1.5">
              {recentActivity.length > 0 ? (
                recentActivity.map((act) => (
                  <div
                      key={act.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-transparent hover:bg-[#f8faff] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <Avatar radius="xl" size={32} color="teal" className="flex-shrink-0">
                        {act.user[0]}
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-gray-600 truncate">
                          <strong className="text-[#1a2744] font-semibold">{act.user}</strong> {act.action}{' '}
                          <span className="text-[#00c5b5] font-medium">{act.target}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex-shrink-0 pl-3">
                      <span className="text-[11px] text-gray-400 whitespace-nowrap">{act.time}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-gray-400 text-center py-4">{msg("Нет активности")}</p>
              )}
            </div>
          </div>
        </div>
      </div>
  );
}