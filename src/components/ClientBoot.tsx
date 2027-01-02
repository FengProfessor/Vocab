'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { captureReferralCode } from '@/lib/referral-tracker';

const FirebaseInitializer = dynamic(
  () => import('@/components/FirebaseInitializer'),
  { ssr: false },
);
const InstallPrompt = dynamic(
  () => import('@/components/InstallPrompt'),
  { ssr: false },
);
const UpsellProvider = dynamic(
  () => import('@/components/upsell/UpsellProvider').then((m) => m.UpsellProvider),
  { ssr: false },
);





/** Path không cần boot nặng (auth, marketing, legal). */
function isLightPath(pathname: string): boolean {
  if (!pathname || pathname === '/') return true;
  const light = [
    '/auth',
    '/landing',
    '/invite',
    '/for-teachers',
    '/privacy',
    '/terms',
    '/offline',
  ];
  return light.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Tour chỉ khi đã vào app học (đã login thường vào các path này). */
function isTourPath(pathname: string): boolean {
  const tour = [
    '/student',
    '/library',
    '/journey',
    '/dictionary',
    '/grammar',
    '/download',
    '/review',
    '/flashcard',
    '/import',
    '/group',
    '/upgrade',
    '/writing',
    '/quiz',
  ];
  return tour.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Phòng thi tập trung — ẩn banner cài app để không che footer / nút Mục lục / modal. */
function isExamRoomPath(pathname: string): boolean {
  const examRooms = [
    '/vnu-bac-3/exam',
    '/vnu-bac-3/practice',
    '/toeic/exam',
    '/toeic/placement',
    '/vstep/exam',
    '/journey/exam',
  ];
  return examRooms.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function ClientBoot() {
  const pathname = usePathname() ?? '';

  useEffect(() => {
    captureReferralCode();
  }, [pathname]);

  const light = isLightPath(pathname);

  if (light) {
    return null;
  }

  return (
    <>
      <FirebaseInitializer />
      {!isExamRoomPath(pathname) ? <InstallPrompt /> : null}
      {/* Soft: hết hạn / 150+ từ · Hard: FREE_WORD_LIMIT qua event */}
      {isTourPath(pathname) ? <UpsellProvider /> : null}
    </>
  );
}


