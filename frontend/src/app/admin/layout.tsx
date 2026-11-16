import type { Metadata } from 'next';
import AdminLayout from '@/components/admin/layout/AdminLayout';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminRouteLayout({ children }: { children: React.ReactNode }) {
    return <AdminLayout>{children}</AdminLayout>;
}