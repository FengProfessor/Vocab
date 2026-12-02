'use client';

/**
 * Cầu nối /practice -> mở thẳng pop-up Trung tâm Luyện tập trên Dashboard
 * (loại bỏ màn hình danh sách cuộn dọc).
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';

export default function PracticeHubRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const cls = params.get('class')?.trim();
    const target = cls
      ? `/student?openModal=practice&class=${encodeURIComponent(cls)}`
      : '/student?openModal=practice';
    router.replace(target);
  }, [router]);

  return (
    <StudentShell title="Luyện tập">
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="text-xs font-bold">Đang mở bảng chọn chế độ luyện tập...</p>
      </div>
    </StudentShell>
  );
}
