'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { clearDashboardSnapshotCache } from '@/lib/dashboard-snapshot-cache';

/**
 * Side-effect-only gate cho trang chủ.
 * Đã đăng nhập (phiên hợp lệ) → đẩy thẳng sang /student. Render null nên bot không-JS vẫn index markup marketing.
 */
export default function AuthRedirectGate() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    const retryDelays = [1200, 2500];

    void (async () => {
      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (cancelled) return;
        if (session) {
          router.replace('/student');
          return;
        }
        if (!error) {
          clearDashboardSnapshotCache();
          return;
        }
        if (attempt < retryDelays.length) {
          await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router]);

  return null;
}
