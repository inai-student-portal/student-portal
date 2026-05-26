'use client';

import { useState, useEffect } from 'react';
import {
  IconFileText,
  IconSpeakerphone,
  IconCalendarEvent,
  IconMessage2,
  IconUsers,
  IconEye,
  IconArrowUpRight,
  IconClock,
} from '@tabler/icons-react';
import { Avatar } from '@mantine/core';
import { dashboardAPI } from '@/lib/api';

export default function DashboardPage() {
  const [stats, setStats] = useState([
    { label: 'Страниц', value: '0', icon: <IconFileText size={22} />, change: '+0', color: 'bg-blue-500', text: 'text-blue-500' },
    { label: 'Новостей', value: '0', icon: <IconSpeakerphone size={22} />, change: '+0', color: 'bg-[#00c5b5]', text: 'text-[#00c5b5]' },
    { label: 'Мероприятий', value: '0', icon: <IconCalendarEvent size={22} />, change: '+0', color: 'bg-amber-500', text: 'text-amber-500' },
    { label: 'Сообщений', value: '0', icon: <IconMessage2 size={22} />, change: '+0', color: 'bg-rose-500', text: 'text-rose-500' },
    { label: 'Пользователей', value: '0', icon: <IconUsers size={22} />, change: '0', color: 'bg-purple-500', text: 'text-purple-500' },
    { label: 'Просмотров', value: '0', icon: <IconEye size={22} />, change: '+0%', color: 'bg-emerald-500', text: 'text-emerald-500' },
  ]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [recentMessages, setRecentMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is authenticated
    const token = document.cookie.split(';').find(c => c.trim().startsWith('auth_token='));
    if (!token) {
      window.location.href = '/login';
      return;
    }
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    try {
      setLoading(true);
      const [statsData, activityData, messagesData] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getActivity(10),
        dashboardAPI.getMessages(5),
      ]);

      setStats([
        { label: 'Страниц', value: statsData.pages_count.toString(), icon: <IconFileText size={22} />, change: statsData.pages_change, color: 'bg-blue-500', text: 'text-blue-500' },
        { label: 'Новостей', value: statsData.news_count.toString(), icon: <IconSpeakerphone size={22} />, change: statsData.news_change, color: 'bg-[#00c5b5]', text: 'text-[#00c5b5]' },
        { label: 'Мероприятий', value: statsData.events_count.toString(), icon: <IconCalendarEvent size={22} />, change: statsData.events_change, color: 'bg-amber-500', text: 'text-amber-500' },
        { label: 'Сообщений', value: statsData.messages_count.toString(), icon: <IconMessage2 size={22} />, change: statsData.messages_change, color: 'bg-rose-500', text: 'text-rose-500' },
        { label: 'Пользователей', value: statsData.users_count.toString(), icon: <IconUsers size={22} />, change: statsData.users_change, color: 'bg-purple-500', text: 'text-purple-500' },
        { label: 'Просмотров', value: statsData.views_count.toLocaleString('ru'), icon: <IconEye size={22} />, change: statsData.views_change, color: 'bg-emerald-500', text: 'text-emerald-500' },
      ]);

      setRecentActivity(activityData);
      setRecentMessages(messagesData);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }
  if (loading) {
    return (
      <div className="w-full space-y-6 text-left">
        <div className="text-center py-10">
          <p className="text-gray-400">Загрузка данных...</p>
        </div>
      </div>
    );
  }

  return (
      <div className="w-full space-y-6 text-left">

        {/* Сетка карточек статистики (6 штук в один ряд на больших экранах) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {stats.map((stat, idx) => (
              <div key={idx} className="bg-white p-4 rounded-xl border border-[#e4e8f0] shadow-sm flex flex-col justify-between min-h-[110px]">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-semibold text-[#6b7a99]">{stat.label}</span>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 ${stat.text}`}>
                    {stat.icon}
                  </div>
                </div>
                <div className="flex justify-between items-end mt-2">
                  <span className="text-xl font-bold text-[#1a2744]">{stat.value}</span>
                  <span className="text-[11px] font-bold text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                <IconArrowUpRight size={12} />
                    {stat.change}
              </span>
                </div>
              </div>
          ))}
        </div>

        {/* Двухколоночная сетка: Активность и Сообщения */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Блок активности */}
          <div className="bg-white p-5 rounded-xl border border-[#e4e8f0] shadow-sm flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1a2744] mb-4 flex items-center gap-2">
                <IconClock size={18} className="text-[#00c5b5]" />
                Последняя активность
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
                  <p className="text-xs text-gray-400 text-center py-4">Нет активности</p>
                )}
              </div>
            </div>
          </div>

          {/* Блок сообщений */}
          <div className="bg-white p-5 rounded-xl border border-[#e4e8f0] shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-sm font-bold text-[#1a2744]">Недавние сообщения</h2>
                {recentMessages.filter(m => m.unread).length > 0 && (
                  <span className="text-[11px] font-bold text-white bg-rose-500 px-2 py-0.5 rounded-full">
                    {recentMessages.filter(m => m.unread).length} новые
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {recentMessages.length > 0 ? (
                  recentMessages.map((msg) => (
                    <div
                        key={msg.id}
                        className={`flex items-center justify-between p-3 rounded-lg transition-colors border border-transparent hover:bg-[#f8faff] ${
                            msg.unread ? 'bg-teal-50/30 border-teal-100/50' : ''
                        }`}
                    >
                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#1a2744]">{msg.name}</span>
                          <span className="text-[11px] text-gray-400 truncate">({msg.email})</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 truncate">{msg.subject}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        <span className="text-[10px] text-gray-400">{msg.time}</span>
                        {msg.unread && <div className="w-2 h-2 rounded-full bg-[#00c5b5]" />}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400 text-center py-4">Нет сообщений</p>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
  );
}