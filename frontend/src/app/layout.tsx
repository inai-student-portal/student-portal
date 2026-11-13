import './globals.css';
import '@mantine/core/styles.css';

import { MantineProvider, ColorSchemeScript } from '@mantine/core';
import { cookies } from 'next/headers';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ConditionalLayout } from '@/components/layout/ConditionalLayout';
import { LocaleProvider } from '@/components/layout/LocaleProvider';
import { isLocale, localeCookie, translate } from '@/lib/i18n';

async function requestLocale() {
    const value = (await cookies()).get(localeCookie)?.value;
    return isLocale(value) ? value : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
    const locale = await requestLocale() ?? 'ru';
    return {
        title: 'INAI.KG — ' + translate(locale, 'institute'),
        description: translate(locale, 'heroDescription'),
    };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
    const locale = await requestLocale();
    const isDemo = process.env.PORTAL_DEMO === '1';
    return (
        <html lang={locale ?? 'ru'} suppressHydrationWarning>
            <head>
                <ColorSchemeScript forceColorScheme="light" />
            </head>
            <body className="font-montserrat antialiased m-0 bg-white" suppressHydrationWarning>
                <MantineProvider forceColorScheme="light">
                    <LocaleProvider initialLocale={locale}>
                        <ConditionalLayout isDemo={isDemo}>{children}</ConditionalLayout>
                    </LocaleProvider>
                </MantineProvider>
            </body>
        </html>
    );
}
