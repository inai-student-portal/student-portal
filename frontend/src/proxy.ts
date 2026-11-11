import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Never trust the presence of a cookie: the backend is the authority for
// authentication, revoked sessions, active accounts and user roles.
const staffDestinations: Record<string, string> = {
    admin: '/admin/dashboard',
    superadmin: '/admin/dashboard',
    news_editor: '/admin/news',
    events_editor: '/admin/events',
    resume_moderator: '/admin/resumes',
};

function permittedAdminRoute(role: string, path: string): boolean {
    // Every authenticated CMS staff role can manage its own MFA.
    if (path === '/admin/security' && role in staffDestinations) return true;
    if (role === 'admin' || role === 'superadmin') return true;
    if (role === 'news_editor') return path === '/admin/news' || path.startsWith('/admin/news/');
    if (role === 'events_editor') return path === '/admin/events' || path.startsWith('/admin/events/');
    if (role === 'resume_moderator') return path === '/admin/resumes' || path.startsWith('/admin/resumes/');
    return false;
}

function redirectToLogin(request: NextRequest) {
    const response = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.delete('auth_token');
    response.headers.set('Cache-Control', 'no-store');
    return response;
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
    const isProfile = pathname === '/students/profile' || pathname.startsWith('/students/profile/');
    if (!isAdmin && !isProfile) return NextResponse.next();

    const token = request.cookies.get('auth_token')?.value;
    if (!token) return redirectToLogin(request);

    // In Docker, localhost belongs to the frontend container, not FastAPI.
    // INTERNAL_API_URL must be a server-reachable origin (never taken from
    // request headers or a query parameter).
    const apiOrigin = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    let identity: { role: string };
    try {
        const result = await fetch(`${apiOrigin}/api/auth/me`, {
            method: 'GET',
            headers: { Cookie: `auth_token=${token}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
        });
        if (result.status === 401 || result.status === 400) return redirectToLogin(request);
        if (!result.ok) {
            return new NextResponse('Authentication service unavailable', {
                status: 503, headers: { 'Cache-Control': 'no-store' },
            });
        }
        identity = await result.json();
    } catch {
        // Fail closed on transport errors; never render private content.
        return new NextResponse('Authentication service unavailable', {
            status: 503, headers: { 'Cache-Control': 'no-store' },
        });
    }

    if (isAdmin && !permittedAdminRoute(identity.role, pathname)) {
        const target = staffDestinations[identity.role] || '/students/profile';
        return NextResponse.redirect(new URL(target, request.url));
    }
    return NextResponse.next();
}

export const config = {
    matcher: ['/students/profile/:path*', '/admin/:path*'],
};
