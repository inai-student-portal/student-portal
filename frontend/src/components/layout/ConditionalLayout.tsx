"use client";

import { usePathname } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export function ConditionalLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isAdmin = pathname === '/admin' || pathname?.startsWith('/admin/');
    const isLogin = pathname === '/login' || pathname?.startsWith('/login/');

    if (isAdmin || isLogin) return <>{children}</>;

    return (
        <div className="flex min-h-screen min-w-0 flex-col">
            <Header />
            <main className="min-w-0 flex-grow">{children}</main>
            <Footer />
        </div>
    );
}
