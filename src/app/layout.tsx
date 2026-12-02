import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Inter } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/sonner';
import { ThemeProvider } from 'next-themes';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { PostHogProvider } from '@/components/PostHogProvider';
import { ClientBoot } from '@/components/ClientBoot';
import { DevFcmButton } from '@/components/DevFcmButton';
import { StudentProvider } from '@/components/student/StudentProvider';
import { GlobalReviewModal } from '@/components/student/GlobalReviewModal';
import { FeatureUsageTracker } from '@/components/student/FeatureUsageTracker';
import { VocabLookupProvider } from '@/components/vocab/VocabLookupProvider';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-be-vietnam-pro',
  preload: true,
  adjustFontFallback: true,
});

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  variable: '--font-inter',
  preload: true,
  adjustFontFallback: true,
});

export const viewport: Viewport = {
  themeColor: '#6366f1',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5, // cho phép phóng to (accessibility) — không khoá zoom
  viewportFit: 'cover', // bật env(safe-area-inset-*) trên iOS notch + Android cutout
  userScalable: true,
};

export const metadata: Metadata = {
  // metadataBase: cần thiết để Next resolve URL tuyệt đối cho OG image & canonical
  metadataBase: new URL('https://lingopro.online'),
  title: 'LingoPro — AI English Vocabulary & Grammar',
  description: 'Nền tảng học tiếng Anh thông minh với AI, SRS, và quản lý lớp học cho gia sư & học sinh.',
  keywords: ['học tiếng anh', 'vocabulary', 'spaced repetition', 'grammar', 'edtech', 'AI'],
  alternates: { canonical: '/' },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'LingoPro',
    // ?v= bust cache immutable 1 năm trên /icons/*
    startupImage: '/icons/icon-512.webp?v=parrot1',
  },
  icons: {
    // Ưu tiên public/favicon.ico + PNG (không phụ thuộc hash Next cũ)
    icon: [
      { url: '/favicon.ico?v=parrot1', sizes: 'any' },
      // 192px palette PNG (~14KB) — trước đây trỏ icon-512.png (~200KB) nên trình duyệt tải trên mọi trang.
      // Icon 512 vẫn có trong manifest.json cho cài đặt PWA.
      { url: '/icon-192.png?v=parrot1', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: '/favicon.ico?v=parrot1',
    apple: [
      { url: '/apple-touch-icon.png?v=parrot1', sizes: '180x180', type: 'image/png' },
      { url: '/icons/icon-512.webp?v=parrot1', sizes: '512x512', type: 'image/webp' },
    ],
  },
  openGraph: {
    title: 'LingoPro',
    description: 'Nền tảng học tiếng Anh thông minh với AI, SRS, và quản lý lớp học cho gia sư & học sinh.',
    type: 'website',
    images: ['/opengraph-image'],
  },
};

const supabaseOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
})();

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        {/* Không auto-register sw-custom ở scope / — xung đột FCM SW, gây getToken fail */}
        {/* Capture beforeinstallprompt sớm — event chỉ bắn 1 lần, trước khi InstallPrompt (dynamic) mount */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{window.__lingoproBip=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__lingoproBip=e;});}catch(_){}})();`,
          }}
        />
        {/* Preconnect Supabase — giảm RTT auth + REST (next/font tự host, không cần fonts.gstatic) */}
        {supabaseOrigin && (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        )}
        <link rel="dns-prefetch" href="https://fcm.googleapis.com" />
        <link rel="dns-prefetch" href="https://www.gstatic.com" />
      </head>
      <body className="font-sans antialiased">
        <PostHogProvider>
        {/*
          KHÔNG bật disableTransitionOnChange: next-themes chạy nó ngay lúc mount (không chỉ khi đổi theme) —
          chèn style `*{transition:none}` + getComputedStyle + gỡ style → 2 lần recalc style toàn trang
          (~200–600ms mỗi lần trên mobile, đo được là long task sau load). App không gọi setTheme ở đâu cả.
        */}
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
        >
          <ClientBoot />
          <ErrorBoundary>
            <StudentProvider>
              <VocabLookupProvider>
                {children}
              </VocabLookupProvider>
              <GlobalReviewModal />
              <FeatureUsageTracker />
            </StudentProvider>
          </ErrorBoundary>
          {/* Nút Test Firebase — CHỈ hiện ở môi trường dev trên /test-fcm hoặc ?debugFcm=1 */}
          {process.env.NODE_ENV !== 'production' && <DevFcmButton />}
          <Toaster position="bottom-right" richColors />
        </ThemeProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}
