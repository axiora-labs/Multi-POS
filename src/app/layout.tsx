import type { Metadata, Viewport } from 'next';
import { SITE } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: 'Axiora SMART POS · Run your shop calmly', template: '%s · Axiora' },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ['POS Sri Lanka', 'shop software Sri Lanka', 'credit book', 'inventory', 'SMB software', 'Axiora'],
  authors: [{ name: 'Axiora' }],
  creator: 'Axiora',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Axiora' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' },
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website', locale: 'en_LK', url: '/', siteName: SITE.name,
    title: 'Axiora SMART POS · Run your shop calmly',
    description: SITE.description,
    images: [{ url: '/og.png', width: 1440, height: 1000, alt: 'Axiora shop dashboard' }],
  },
  twitter: { card: 'summary_large_image', title: 'Axiora SMART POS', description: SITE.description, images: ['/og.png'] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true } },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#FFFFFF',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
