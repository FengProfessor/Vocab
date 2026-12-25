import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { ToeicEcosystemTopBar } from '@/components/toeic/ToeicEcosystemTopBar';

export const metadata: Metadata = {
  title: 'Hệ Thống Tự Học & Khảo Thí TOEIC 4 Kỹ Năng — LingoPro',
  description:
    'Hệ sinh thái TOEIC 4 kỹ năng khép kín: Đại Bách Khoa 47 chương đa phương tiện có âm thanh & ảnh thật, 1.294 thẻ FSRS Audio-Cloze, Studio Nói 30 ngày tự đo WPM và phòng thi 200 câu.',
  alternates: { canonical: '/toeic' },
  openGraph: {
    title: 'Tự Học & Khảo Thí TOEIC 4 Kỹ Năng — LingoPro',
    description:
      'Học 1 luồng từ nền tảng tới TOEIC L&R 990 + S&W 200: Sách tương tác có nút nghe từng câu, bản đồ 4 chặng và kho 23.437 câu hỏi thực chiến.',
    url: 'https://lingopro.online/toeic',
    siteName: 'LingoPro',
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function ToeicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100svh] bg-slate-50 dark:bg-slate-950">
      <Suspense fallback={null}>
        <ToeicEcosystemTopBar />
      </Suspense>
      {children}
    </div>
  );
}
