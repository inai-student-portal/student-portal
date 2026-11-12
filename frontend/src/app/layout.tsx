import "./globals.css";
import '@mantine/core/styles.css';

import { MantineProvider, ColorSchemeScript } from '@mantine/core';
import { ReactNode } from "react";

import { ConditionalLayout } from "@/components/layout/ConditionalLayout";


export const metadata = {
    title: "INAI.KG - Кыргызско-Германский институт прикладной информатики",
    description: "Единственный вуз в образовательном секторе Кыргызстана, специализирующийся в области компьютерных наук.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="ru" suppressHydrationWarning>
        <head>
            <ColorSchemeScript forceColorScheme="light" />
        </head>
        <body
            className="font-montserrat antialiased m-0 bg-white"
            suppressHydrationWarning
        >
        <MantineProvider forceColorScheme="light">
            <ConditionalLayout>
                {children}
            </ConditionalLayout>
        </MantineProvider>
        </body>
        </html>
    );
}