import type { NextConfig } from "next";
import path from "path";

/** Cố định root = thư mục web-app (tránh Turbopack nhảy lên D:\Vibe khi có nhiều lockfile) */
const configDir = path.resolve(process.cwd());

// Next bootstrap/inline styles cần unsafe-inline; nonce cần thiết kế lại static rendering.
// unsafe-eval chỉ dành cho development/HMR, không cho production.
const devEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${devEval} https://www.gstatic.com https://us-assets.i.posthog.com https://www.youtube.com https://s.ytimg.com https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://fcm.googleapis.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://www.googleapis.com https://dict.minhqnd.com https://api.dictionaryapi.dev https://us.i.posthog.com https://us-assets.i.posthog.com https://cloudflareinsights.com https://r2tadr.oucommunity.dev https://*.oucommunity.dev https://englishteststore.net https://*.englishteststore.net https://*.r2.dev",
  // Audio phát âm giọng thật & TOEIC / VSTEP Listening CDN
  "media-src 'self' https://api.dictionaryapi.dev https://ssl.gstatic.com https://dict.youdao.com https://s4-media1.study4.com https://*.study4.com https://storage.googleapis.com https://test.toeicbuilding.com.vn https://*.toeicbuilding.com.vn https://testtoeic.com https://*.testtoeic.com https://r2tadr.oucommunity.dev https://*.oucommunity.dev https://englishteststore.net https://*.englishteststore.net https://*.r2.dev",
  "worker-src 'self'",
  // 'self' = cho phép LingoTown nhúng app trong iframe (cùng origin)
  "frame-ancestors 'self'",
  "frame-src 'self' blob: https://www.youtube.com https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const nextConfig: NextConfig = {
  // Docker/Hetzner: image gọn, chỉ copy .next/standalone + static
  output: 'standalone',
  serverExternalPackages: [
    'adm-zip',
    'cheerio',
    'docx',
    'exceljs',
    '@vitalets/google-translate-api',
    '@mudbill/duckduckgo-images-api',
  ],
  outputFileTracingIncludes: {
    '/api/**': [
      './node_modules/google-auth-library/node_modules/gaxios/**/*',
      './node_modules/gcp-metadata/node_modules/gaxios/**/*',
    ],
    '/api/toeic/**': ['./src/data/toeic/datasets/**/*', './src/data/toeic/encyclopedia/**/*'],
    '/api/vstep/**': ['./src/data/vstep/*.json', './src/data/vstep/!(discovery)/**/*.json'],
    '/api/grammar': ['./scripts/grammar-gen/out/*.json'],
    '/api/grammar/**': ['./scripts/grammar-gen/out/*.json'],
  },
  // Chặn @vercel/nft quét và copy 2.5GB+ thư mục rác/video/scripts/crawlers vào .next/standalone
  outputFileTracingExcludes: {
    '*': [
      './out/**/*',
      './crawlers/**/*',
      './scripts/!(grammar-gen)/**/*',
      './scripts/grammar-gen/*.{js,mjs,ts,py,md}',
      './ios/**/*',
      './android/**/*',
      './scratch/**/*',
      './tmp/**/*',
      './tmp-*/**/*',
      './tests/**/*',
      './research/**/*',
      './agent/**/*',
      './.chrome-bot-profiles/**/*',
      './docs/vnu-bac-3/**/*',
      './src/data/vstep/discovery/**/*',
      './src/data/vocab/catalog-tree-exported.json',
      './*.mp4',
      './*.webm',
      './*.log',
    ],
  },
  // Tránh Turbopack nhầm root lên D:\Vibe (nhiều lockfile) → API 404
  turbopack: {
    root: configDir,
  },
  // Tree-shake icon/chart barrels → giảm JS initial
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      '@supabase/supabase-js',
    ],
  },
  images: {
    // SECURITY: KHÔNG dùng hostname:'**' — biến /_next/image thành open proxy + SSRF/transcode
    // abuse không auth (bỏ qua mọi hardening của /api/image-proxy). App KHÔNG dùng next/image
    // (mọi ảnh qua <img src={resolveImageSrc()}> → direct CDN hoặc /api/image-proxy same-origin),
    // nên allowlist này chỉ là defense-in-depth; mirror DIRECT_IMAGE_HOST_SUFFIXES trong media-url.ts.
    remotePatterns: [
      'supabase.co', 'supabase.in', 'pixabay.com', 'pexels.com', 'unsplash.com',
      'cloudinary.com', 'imgur.com', 'googleusercontent.com', 'gstatic.com',
      'wikimedia.org', 'cdn.jsdelivr.net', 'cloudfront.net', 'r2.dev',
      'amazonaws.com', 'google.com', 'study4.com', 'googleapis.com',
      'toeicbuilding.com.vn', 'testtoeic.com',
      'img.youtube.com', 'i.ytimg.com',
    ].flatMap((h) => [
      { protocol: 'https' as const, hostname: h },
      { protocol: 'https' as const, hostname: `**.${h}` },
    ]),
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30 ngày
    deviceSizes: [640, 750, 828, 1080, 1200],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
  compress: true,
  poweredByHeader: false, // security: ẩn header X-Powered-By
  // Redirects
  async redirects() {
    return [];
  },
  async headers() {
    // SW cần importScripts từ gstatic — CSP global worker-src 'self' sẽ chặn FCM.
    const fcmSwCsp =
      "default-src 'none'; script-src 'self' https://www.gstatic.com; connect-src 'self' https://*.googleapis.com https://fcm.googleapis.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com; img-src 'self' data: https:;";
    const fcmSwHeaders = [
      { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
      { key: 'Service-Worker-Allowed', value: '/' },
      { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate' },
      { key: 'Content-Security-Policy', value: fcmSwCsp },
    ];
    // Static immutable assets — browser + CDN giữ lâu
    const immutableYear = 'public, max-age=31536000, immutable';
    const longCache = 'public, max-age=604800, stale-while-revalidate=86400';
    return [
      { source: '/firebase-messaging-sw', headers: fcmSwHeaders },
      { source: '/firebase-messaging-sw.js', headers: fcmSwHeaders },
      {
        source: '/icons/:path*',
        headers: [{ key: 'Cache-Control', value: immutableYear }],
      },
      {
        source: '/:path*.(webp|png|jpg|jpeg|gif|svg|ico|woff2|woff|mp3)',
        headers: [{ key: 'Cache-Control', value: immutableYear }],
      },
      {
        // Video demo lớn — cache 7 ngày, không immutable (có thể thay file cùng tên)
        source: '/:path*.mp4',
        headers: [{ key: 'Cache-Control', value: longCache }],
      },
      {
        // Loại SW FCM khỏi CSP global (worker-src 'self' chặn importScripts gstatic)
        source: '/((?!firebase-messaging-sw).*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // SAMEORIGIN: hub iframe được; chặn site ngoài nhúng
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
        ],
      },
      { source: '/auth/recovery/:path*', headers: [
        { key: 'Cache-Control', value: 'private, no-store' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ] },
      { source: '/auth/forgot-password', headers: [
        { key: 'Cache-Control', value: 'private, no-store' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ] },
    ];
  },
};

export default nextConfig;
