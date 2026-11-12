'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import Header from './Header';
import { authAPI } from '@/lib/api';

type StaffRole = 'admin' | 'superadmin' | 'news_editor' | 'events_editor' | 'resume_moderator';
const privileged = new Set(['admin', 'superadmin']);
const landing: Record<StaffRole, string> = {
    admin: '/admin/dashboard',
    superadmin: '/admin/dashboard',
    news_editor: '/admin/news',
    events_editor: '/admin/events',
    resume_moderator: '/admin/resumes',
};

function canOpen(role: string, path: string) {
    if (path === '/admin/security' && role in landing) return true;
    if (privileged.has(role)) return true;
    if (role === 'news_editor') return path === '/admin/news' || path.startsWith('/admin/news/');
    if (role === 'events_editor') return path === '/admin/events' || path.startsWith('/admin/events/');
    if (role === 'resume_moderator') return path === '/admin/resumes' || path.startsWith('/admin/resumes/');
    return false;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const [role, setRole] = useState<StaffRole | null>(null);

    useEffect(() => {
        let active = true;
        setRole(null);
        void authAPI.getMe().then((user: { role: string; must_change_password?: boolean }) => {
            if (!active) return;
            if (user.must_change_password) {
                window.location.assign('/change-password');
                return;
            }
            if (!(user.role in landing)) {
                window.location.assign('/login');
                return;
            }
            if (!canOpen(user.role, pathname)) {
                window.location.assign(landing[user.role as StaffRole]);
                return;
            }
            setRole(user.role as StaffRole);
        }).catch(() => {
            if (active) window.location.assign('/login');
        });
        return () => { active = false; };
    }, [pathname]);

    if (!role) {
        return <div role="status" className="p-8 text-gray-600">Проверка доступа…</div>;
    }

    return (
        <div className="flex min-h-screen bg-[#f4f6fb]">
            <Sidebar role={role} />
            <div className="flex-1 flex flex-col min-h-screen pl-[260px]">
                <Header />
                <main className="flex-1 p-7 overflow-y-auto">{children}</main>
            </div>
        </div>
    );
}
