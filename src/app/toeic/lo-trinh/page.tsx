import type { Metadata } from 'next';
import { ToeicScrollRoadmapShowcase } from '@/components/toeic/roadmap/ToeicScrollRoadmapShowcase';

export const metadata: Metadata = {
  title: 'Lộ Trình Học TOEIC 0 → 990 (4 Chặng Rõ Ràng) | LingoPro',
  description:
    'Lộ trình TOEIC trực quan từ mất gốc 0 đến 990: lướt tới đâu hiểu rõ mục tiêu chặng đó, tiêu chí chuyển chặng, bảng quy đổi CEFR chuẩn ETS và Test đầu vào thích ứng 15 phút miễn phí.',
  alternates: { canonical: '/toeic/lo-trinh' },
  openGraph: {
    title: 'Lộ Trình Học TOEIC 0 → 990 | LingoPro',
    description:
      'Khám phá từng chặng từ 0 → 350 → 550 → 750 → 990 trong 1 lần cuộn. Kèm Test đầu vào thích ứng miễn phí và bảng CEFR chuẩn ETS.',
    url: 'https://lingopro.online/toeic/lo-trinh',
    siteName: 'LingoPro',
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function ToeicLoTrinhPage() {
  return <ToeicScrollRoadmapShowcase variant="full" theme="technical" />;
}
