'use client';

import { useLocale } from "@/components/layout/LocaleProvider";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Drawer } from '@mantine/core';
import { EditorGuard } from '@/components/admin/EditorGuard';
import Sidebar from './Sidebar';
import Header from './Header';
import { authAPI, APIRequestError } from '@/lib/api';

import { isStaffAuthPage, permittedStaffRoute, staffDestination, STAFF_LOGIN, STAFF_PASSWORD_CHANGE } from '@/lib/account-navigation';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    if (isStaffAuthPage(pathname)) return <>{children}</>;
    return <StaffLayout>{children}</StaffLayout>;
}

function StaffLayout({ children }: { children: React.ReactNode }) {
    const { msg } = useLocale();
    const pathname = usePathname();
    const [verification, setVerification] = useState<{
        pathname: string;
        attempt: number;
        identity: { role: string; fullName: string } | null;
        error: boolean;
    } | null>(null);
    // The drawer belongs to the route where it was opened. A route change
    // closes it without a synchronous state reset inside the auth effect.
    const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
    const [retry, setRetry] = useState(0);
    const identity = verification?.identity ?? null;
    const checked = verification?.pathname === pathname && verification?.attempt === retry;
    const authError = Boolean(checked && verification?.error);
    const mobileNavigationOpen = mobileMenuPath === pathname;

    useEffect(() => {
        let active = true;
        // Keep the last verified role for persistent navigation, but gate
        // private page content on a fresh response for this path and attempt.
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
            setVerification({
                pathname, attempt: retry,
                identity: { role: user.role, fullName: user.full_name || "" },
                error: false,
            });
        }).catch((error: unknown) => {
            if (!active) return;
            if (error instanceof APIRequestError && [401, 403].includes(error.status)) {
                window.location.assign(STAFF_LOGIN);
            } else {
                // A temporary backend outage is not a logout. Retain the
                // sidebar identity but never render unverified private content.
                setVerification(previous => ({
                    pathname, attempt: retry, identity: previous?.identity ?? null,
                    error: true,
                }));
            }
        });
        return () => { active = false; };
    }, [pathname, retry]);

    if (!identity) {
        return authError
            ? <div role="alert" className="p-8 text-red-700">
                {msg("Не удалось связаться с сервером. Попробуйте ещё раз.")}
                <button type="button" className="ml-3 underline" onClick={() => setRetry(v => v + 1)}>
                    {msg("Повторить")}
                </button>
              </div>
            : <div role="status" className="p-8 text-gray-600">{msg("Проверка доступа…")}</div>;
    }

    return (
        <div className="flex min-h-screen bg-[#f4f6fb]">
            <div className="hidden lg:block">
                <Sidebar role={identity.role} />
            </div>
            <EditorGuard key={pathname} />
            <Drawer opened={mobileNavigationOpen} onClose={() => setMobileMenuPath(null)}
                title={msg("Управление порталом")} closeButtonProps={{ 'aria-label': msg("Закрыть меню") }}
                size={280} padding={0} classNames={{ body: "relative min-h-0 flex-1 overflow-auto" }}>
                <Sidebar role={identity.role} mobile onNavigate={() => setMobileMenuPath(null)} />
            </Drawer>
            <div className="min-w-0 w-full flex flex-col min-h-screen lg:pl-[260px]">
                <Header
                    role={identity.role}
                    fullName={identity.fullName || msg("Сотрудник")}
                    onOpenNavigation={() => setMobileMenuPath(pathname)}
                />
                <main className="flex-1 min-w-0 px-3 py-4 sm:p-6 lg:p-7">
                    {authError ? (
                        <div role="alert">
                            <p className="mb-3 text-red-700">{msg("Не удалось связаться с сервером. Попробуйте ещё раз.")}</p>
                            <button type="button" className="underline text-[#141A51]"
                                onClick={() => setRetry(v => v + 1)}>{msg("Повторить")}</button>
                        </div>
                    ) : checked && permittedStaffRoute(identity.role, pathname) ? children
                    : <div role="status" className="text-gray-600">{msg("Проверка доступа…")}</div>}
                </main>
            </div>
        </div>
    );
}
