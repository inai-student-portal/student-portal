"use client";

import { usePathname } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLocale } from '@/components/layout/LocaleProvider';

export function ConditionalLayout({ children, isDemo }: { children: React.ReactNode; isDemo: boolean }) {
    const pathname = usePathname();
    const { msg } = useLocale();
    const isAdmin = pathname === '/admin' || pathname?.startsWith('/admin/');
    const isLogin = pathname === '/login' || pathname?.startsWith('/login/');

    if (isAdmin || isLogin) return <>{children}</>;

    return (
        <div className="flex min-h-screen min-w-0 flex-col">
            {isDemo && <p className="m-0 bg-slate-100 px-4 py-2 text-center text-xs font-medium text-slate-700">
                {msg('Учебная версия портала')}{' · '}
                <a className="underline" href="https://inai.kg/">{msg('Официальный сайт INAI')}</a>
            </p>}
            <Header />
            <main className="min-w-0 flex-grow">{children}</main>
            <Footer />
        </div>
    );
}
