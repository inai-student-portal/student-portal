import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
    isStaffAuthPage, permittedStaffRoute, staffDestination,
    STAFF_LOGIN, STAFF_PASSWORD_CHANGE, STUDENT_LOGIN, STUDENT_PASSWORD_CHANGE, STUDENT_PROFILE,
} from '@/lib/account-navigation';

function redirectTo(request: NextRequest, path: string, clearCookie = false) {
    const response = NextResponse.redirect(new URL(path, request.url));
    if (clearCookie) response.cookies.delete('auth_token');
    response.headers.set('Cache-Control', 'no-store');
    return response;
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    if (isStaffAuthPage(pathname)) return NextResponse.next();
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
    const isProfile = pathname === STUDENT_PROFILE || pathname.startsWith(STUDENT_PROFILE + '/');
    if (!isAdmin && !isProfile) return NextResponse.next();
    const login = isAdmin ? STAFF_LOGIN : STUDENT_LOGIN;

    const token = request.cookies.get('auth_token')?.value;
    if (!token) return redirectTo(request, login);

    // The backend must verify the session before rendering a private page.
    const apiOrigin = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    let identity: { role: string; must_change_password: boolean };
    try {
        const result = await fetch(`${apiOrigin}/api/auth/me`, {
            method: 'GET',
            headers: { Cookie: `auth_token=${token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
        });
        if (result.status === 401 || result.status === 400) return redirectTo(request, login, true);
        if (!result.ok) {
            return new NextResponse('Authentication service unavailable', {
                status: 503, headers: { 'Cache-Control': 'no-store' },
            });
        }
        identity = await result.json();
    } catch {
        return new NextResponse('Authentication service unavailable', {
            status: 503, headers: { 'Cache-Control': 'no-store' },
        });
    }

    if (isProfile) {
        if (identity.role !== 'student') return redirectTo(request, STUDENT_LOGIN);
        if (identity.must_change_password) return redirectTo(request, STUDENT_PASSWORD_CHANGE);
    } else {
        const destination = staffDestination(identity.role);
        if (!destination) return redirectTo(request, identity.role === 'student' ? STUDENT_PROFILE : STAFF_LOGIN);
        if (identity.must_change_password) return redirectTo(request, STAFF_PASSWORD_CHANGE);
        if (!permittedStaffRoute(identity.role, pathname)) return redirectTo(request, destination);
    }
    return NextResponse.next();
}

export const config = {
    matcher: ['/students/profile/:path*', '/admin/:path*'],
};
