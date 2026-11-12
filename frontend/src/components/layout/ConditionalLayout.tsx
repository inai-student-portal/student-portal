"use client";

import { usePathname } from 'next/navigation';
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { LocaleProvider } from "@/components/layout/LocaleProvider";

export function ConditionalLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isAdminRoute = pathname?.startsWith('/admin');
    const isLoginRoute = pathname === '/login' || pathname?.startsWith('/login/');

    if (isAdminRoute || isLoginRoute) {
        // Admin and Login pages: no header/footer, just render children
        return <>{children}</>;
    }

    // Public pages: show header and footer
    return (
        <LocaleProvider>
            <div className="flex flex-col min-h-screen min-w-0">
                <Header />
                <main className="flex-grow min-w-0">
                    {children}
                </main>
                <Footer />
            </div>
        </LocaleProvider>
    );
}
