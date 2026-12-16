import type { Metadata, Viewport } from 'next';
import { Cairo, IBM_Plex_Mono } from 'next/font/google';
import { PwaProvider } from '@/components/PwaProvider';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['500', '700', '800'],
  variable: '--font-cairo',
  display: 'swap',
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-mono-tabular',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#4E8A3B',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'مملكة الشطرنج - مغامرة الأبطال',
  description:
    'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'شطرنج أنس',
  },
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'مملكة الشطرنج - مغامرة الأبطال',
    description:
      'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'مملكة الشطرنج - مغامرة الأبطال',
    description:
      'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${ibmPlexMono.variable}`}>
      <body
        className="font-sans antialiased bg-[#ECFDF5] text-slate-900 selection:bg-emerald-200"
        suppressHydrationWarning
      >
        <PwaProvider />
        {children}
      </body>
    </html>
  );
}
