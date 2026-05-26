import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
    const token = request.cookies.get('auth_token')?.value;
    const { pathname } = request.nextUrl;

    // Protected routes that require authentication
    const isProfilePage = pathname.startsWith('/students/profile');
    const isAdminPage = pathname.startsWith('/admin');

    // Redirect to login if accessing protected pages without token
    if ((isProfilePage || isAdminPage) && !token) {
        return NextResponse.redirect(new URL('/login', request.url));
    }

    return NextResponse.next();
}

export const config = {
    // Only run middleware on protected routes
    matcher: ['/students/profile/:path*', '/admin/:path*'],
};