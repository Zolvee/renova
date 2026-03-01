import '@renova/ui/globals.css';
import { Providers } from '@/components/providers';
import { Metadata, Viewport } from 'next';
import {
    IBM_Plex_Mono,
    Inter,
} from 'next/font/google';

// ---- SITE METADATA ----
export const metadata: Metadata = {
    title: 'Renova',
    description: 'Workouts mad simple',
    manifest: '/manifest.json',
    icons: {
        icon: '/favicon.svg',
        apple: '/appicon-1024.png',
    },
};

// ---- VIEWPORT SETTINGS ----
export const viewport: Viewport = {
    themeColor: '#191b1e',
    width: 'device-width',
    initialScale: 1.0,
    viewportFit: 'cover',
};

// ---- FONTS ----
const fontSans = Inter({
    subsets: ['latin'],
    variable: '--font-sans',
});

const fontMono = IBM_Plex_Mono({
    subsets: ['latin'],
    variable: '--font-mono',
    weight: ['300', '400', '500', '600'],
});

// ---- ROOT LAYOUT ----
export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body
                className={`${fontSans.variable} ${fontMono.variable} font-sans antialiased bg-background`}
            >
                <Providers>
                    {children}
                </Providers>
            </body>
        </html>
    );
}
