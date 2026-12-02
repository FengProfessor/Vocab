'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useStudentContext } from '@/components/student/StudentProvider';
import { resolveFeatureFromPath, trackFeatureEvent } from '@/lib/feature-analytics';
import { identifyUser } from '@/lib/analytics';

/**
 * Passive telemetry component mounted inside <StudentProvider>.
 * Tracks canonical route views + identifies authenticated users for PostHog.
 */
export function FeatureUsageTracker() {
  const pathname = usePathname();
  const studentCtx = useStudentContext();
  const identifiedUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const resolved = resolveFeatureFromPath(pathname, search);
    if (!resolved) return;

    const timer = window.setTimeout(() => {
      trackFeatureEvent({
        feature: resolved.feature,
        eventType: 'view',
        mode: resolved.mode,
        path: pathname,
      });
    }, 900);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  const userId = studentCtx?.session?.user?.id ?? null;
  const plan = studentCtx?.profile?.plan ?? null;
  const role = studentCtx?.profile?.role ?? null;

  useEffect(() => {
    if (!userId || identifiedUserRef.current === userId) return;
    identifiedUserRef.current = userId;
    identifyUser(userId, { plan, role });
  }, [userId, plan, role]);

  return null;
}
