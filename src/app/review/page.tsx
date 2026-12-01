'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ActionSelectionModal } from '@/components/student/ActionSelectionModal';
import { authFetch } from '@/lib/auth-fetch';
import {
  readLastWordSummaryCache,
  readWordSummaryCache,
  writeWordSummaryCache,
} from '@/lib/word-summary-cache';
import {
  fetchSessionOnce,
  fetchWordSummaryOnce,
  useStudentContext,
} from '@/components/student/StudentProvider';

function ReviewPopupBridge() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const classParam = searchParams.get('class');
  const embedParam = searchParams.get('embed');
  const fromParam = searchParams.get('from');
  const isEmbed =
    embedParam === '1' ||
    embedParam === 'true' ||
    fromParam === 'hub' ||
    fromParam === 'lingotown-embed';

  const studentCtx = useStudentContext();
  const [dueCount, setDueCount] = useState<number>(() => {
    const cached = readLastWordSummaryCache();
    if (cached && (!classParam || cached.classroomId === classParam)) {
      return cached.reviewDueCount ?? 0;
    }
    if (!classParam && studentCtx?.wordSummary && studentCtx.wordSummary.total > 0) {
      return studentCtx.wordSummary.reviewDueCount ?? 0;
    }
    return 0;
  });

  useEffect(() => {
    if (!isEmbed) {
      const target = classParam
        ? `/student?openReview=1&class=${encodeURIComponent(classParam)}`
        : '/student?openReview=1';
      router.replace(target);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const sessionPromise = studentCtx?.session
          ? Promise.resolve(studentCtx.session)
          : fetchSessionOnce();
        const summaryPromise = (
          !classParam
            ? authFetch('/api/words?summary=1', {})
            : authFetch(`/api/words?classroomId=${encodeURIComponent(classParam)}&summary=1`, {})
        )
          .then((res) => res.json().catch(() => null))
          .catch(() => null);

        const [session, data] = await Promise.all([sessionPromise, summaryPromise]);
        if (!session?.user || cancelled) return;

        const cached = readWordSummaryCache(session.user.id);
        if (!data?.success && cached) {
          if (!classParam || cached.classroomId === classParam) {
            setDueCount(cached.reviewDueCount ?? 0);
          }
          return;
        }

        if (!classParam) {
          if (data?.success) {
            const count = typeof data.reviewDueCount === 'number'
              ? data.reviewDueCount
              : (data.dueCount ?? 0);
            setDueCount(count);
            writeWordSummaryCache(session.user.id, {
              total: data.total ?? data.totalWords ?? 0,
              newCount: data.newCount ?? 0,
              reviewDueCount: count,
              dueCount: count,
              classroomId: null,
            });
            return;
          }
          const summary = await fetchWordSummaryOnce(session.user.id);
          if (!cancelled && summary) {
            setDueCount(summary.reviewDueCount);
          }
        } else if (data?.success) {
          const count = typeof data.reviewDueCount === 'number'
            ? data.reviewDueCount
            : (Array.isArray(data.data) ? data.data.length : (data.dueCount ?? 0));
          setDueCount(count);
        }
      } catch {
        // silent fallback
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [classParam, isEmbed, router, studentCtx?.session]);

  if (!isEmbed) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        <p className="text-xs font-semibold text-slate-400">Đang mở bảng chọn chế độ ôn tập…</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-950/30">
      <ActionSelectionModal
        type="review"
        embedMode
        reviewDueCount={dueCount}
        currentClassScope={classParam}
        onClose={() => router.back()}
      />
    </div>
  );
}

export default function ReviewHubPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-slate-50">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      }
    >
      <ReviewPopupBridge />
    </Suspense>
  );
}
