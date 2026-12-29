import { authFetch } from '@/lib/auth-fetch';
import { readLastProfileCache } from '@/lib/dashboard-snapshot-cache';
import { queueOfflineReview } from '@/lib/offline/review-sync';
import { updateOfflineWordSrs } from '@/lib/offline/study-queue';
import { deleteReviewEvent } from '@/lib/offline/db';

export async function saveSrsReview(
  wordId: string,
  quality: 0 | 3 | 4 | 5,
  reviewId: string = crypto.randomUUID(),
  userId?: string,
): Promise<void> {
  let effectiveUserId = userId;
  if (!effectiveUserId && typeof window !== 'undefined') {
    try {
      effectiveUserId =
        localStorage.getItem('lp:last_user_id') ||
        sessionStorage.getItem('lp:last_user_id') ||
        readLastProfileCache()?.id ||
        undefined;
    } catch {
      effectiveUserId = undefined;
    }
  }

  let reviewCreatedAt = new Date().toISOString();

  if (typeof window !== 'undefined' && effectiveUserId) {
    try {
      const ev = await queueOfflineReview(effectiveUserId, wordId, quality, reviewId);
      reviewCreatedAt = ev.createdAt;
      await updateOfflineWordSrs(wordId, quality);
    } catch (err) {
      console.warn('[saveSrsReview] Local WAL enqueue warning:', err);
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }

  try {
    const response = await authFetch('/api/words/srs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wordId, quality, reviewId, reviewedAt: reviewCreatedAt }),
    });

    const payload = (await response.json().catch(() => null)) as {
      success?: boolean;
      applyStatus?: 'applied' | 'duplicate' | 'conflict';
      error?: string;
    } | null;

    if (response.ok && payload?.success) {
      if (typeof window !== 'undefined' && effectiveUserId) {
        try {
          await deleteReviewEvent(reviewId);
        } catch (delErr) {
          console.warn('[saveSrsReview] Failed to prune synced review event:', delErr);
        }
      }
    } else {
      console.warn('[saveSrsReview] Server returned status error:', payload?.error || response.status);
    }
  } catch (netErr) {
    console.debug('[saveSrsReview] Network fetch failed, review queued offline:', netErr);
  }
}
