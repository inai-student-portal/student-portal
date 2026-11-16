'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';
import Header from './Header';
import { authAPI } from '@/lib/api';

import { isStaffAuthPage, permittedStaffRoute, staffDestination, STAFF_LOGIN, STAFF_PASSWORD_CHANGE } from '@/lib/account-navigation';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    if (isStaffAuthPage(pathname)) return <>{children}</>;
    return <StaffLayout>{children}</StaffLayout>;
}

function StaffLayout({ children }: { children: React.ReactNode }) {
    const { msg } = useLocale();
    const pathname = usePathname();
    const [identity, setIdentity] = useState<{ role: string; fullName: string } | null>(null);
    const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

    useEffect(() => {
        let active = true;
        setIdentity(null);
        setMobileNavigationOpen(false);
        void authAPI.getMe().then((user: { role: string; full_name?: string; must_change_password?: boolean }) => {
            if (!active) return;
            if (user.must_change_password) {
                window.location.assign(STAFF_PASSWORD_CHANGE);
                return;
            }
            const destination = staffDestination(user.role);
            if (!destination) {
                window.location.assign(STAFF_LOGIN);
                return;
            }
            if (!permittedStaffRoute(user.role, pathname)) {
                window.location.assign(destination);
                return;
            }
            setIdentity({ role: user.role, fullName: user.full_name || msg("Сотрудник") });
        }).catch(() => {
            if (active) window.location.assign(STAFF_LOGIN);
        });
        return () => { active = false; };
    }, [pathname]);

    if (!identity) {
        return <div role="status" className="p-8 text-gray-600">{msg("Проверка доступа…")}</div>;
    }

    return (
        <div className="flex min-h-screen bg-[#f4f6fb]">
            <div className="hidden lg:block">
                <Sidebar role={identity.role} />
            </div>
            {mobileNavigationOpen && (
                <div className="fixed inset-0 z-[100] lg:hidden">
                    <button
                        type="button"
                        aria-label={msg("Закрыть меню")}
                        className="absolute inset-0 w-full bg-black/50"
                        onClick={() => setMobileNavigationOpen(false)}
                    />
                    <Sidebar role={identity.role} onNavigate={() => setMobileNavigationOpen(false)} />
                </div>
            )}
            <div className="min-w-0 w-full flex flex-col min-h-screen lg:pl-[260px]">
                <Header
                    role={identity.role}
                    fullName={identity.fullName}
                    onOpenNavigation={() => setMobileNavigationOpen(true)}
                />
                <main className="flex-1 min-w-0 px-3 py-4 sm:p-6 lg:p-7">
                    {children}
                </main>
            </div>
        </div>
    );
}
