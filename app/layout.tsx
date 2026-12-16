import type { Metadata } from 'next';
import { Cairo, IBM_Plex_Mono } from 'next/font/google';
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

export const metadata: Metadata = {
  title: 'مملكة الشطرنج - مغامرة الأبطال',
  description: 'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
  openGraph: {
    title: 'مملكة الشطرنج - مغامرة الأبطال',
    description: 'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'مملكة الشطرنج - مغامرة الأبطال',
    description: 'تطبيق تفاعلي ممتع لتعليم الشطرنج الحقيقي 8×8 للأطفال باللغة العربية مع تتبع التقدم ولوحة للأب.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${ibmPlexMono.variable}`}>
      <body className="font-sans antialiased bg-[#ECFDF5] text-slate-900 selection:bg-emerald-200" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
