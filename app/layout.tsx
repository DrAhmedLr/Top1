import type { Metadata } from 'next';
import { Figtree, IBM_Plex_Mono, Noto_Sans_Arabic } from 'next/font/google';
import './globals.css';
import LocaleProvider from '@/components/providers/LocaleProvider';
import { getTranslations } from '@/lib/localeServer';
import { localeDirection } from '@/lib/i18n';

const figtree = Figtree({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const notoArabic = Noto_Sans_Arabic({
  subsets: ['arabic'],
  variable: '--font-arabic',
  display: 'swap',
});

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'TOP1 Challenge · Ain Diab, Casablanca · Jan 3, 2027',
  description:
    'Fifty men. Five calisthenics park stations, 400m sprint heats, and a Top 3 finale. Free Edition 01 filmed live in Ain Diab, Casablanca on Sunday, Jan 3, 2027 at 08:00.',
  metadataBase: new URL('https://top1.fit'),
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'TOP1',
  },
  icons: {
    apple: '/icons/apple-touch-icon.png',
  },
  alternates: { canonical: '/' },
  openGraph: {
    title: 'TOP1 Challenge · Ain Diab, Casablanca · Jan 3, 2027',
    description:
      'Fifty men. Five calisthenics park stations, 400m sprint heats, and a Top 3 finale. Free Edition 01 filmed live in Ain Diab, Casablanca on Sunday, Jan 3, 2027 at 08:00.',
    url: '/',
    images: [{ url: '/api/og', width: 1200, height: 630 }],
  },
  twitter: { card: 'summary_large_image', images: ['/api/og'] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, preference } = await getTranslations();
  const fontVars = `${figtree.variable} ${plexMono.variable} ${notoArabic.variable}`;
  return (
    <html lang={locale} dir={localeDirection(locale)} className={fontVars}>
      <body>
        <LocaleProvider initialLocale={locale} initialPreference={preference}>
          {children}
        </LocaleProvider>
      </body>
    </html>
  );
}
