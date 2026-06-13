'use client';

import Sidebar from './Sidebar';
import Header from './Header';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="flex min-h-screen bg-[#f4f6fb]">
            {/* Фиксированный сайдбар слева */}
            <Sidebar />

            {/* Основная контентная область справа */}
            <div className="flex-1 flex flex-col min-h-screen pl-[260px]">
                <Header />
                <main className="flex-1 p-7 overflow-y-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}