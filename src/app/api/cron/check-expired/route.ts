/**
 * GET /api/cron/check-expired — Hạ gói về free khi hết hạn
 *
 * Chạy hàng ngày lúc 2h sáng (vercel cron hoặc external).
 * Bảo vệ bằng CRON_SECRET.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { assertCronAuthorized, safeErrorResponse } from '@/lib/api-security';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let inFlightCheckExpired: Promise<NextResponse> | null = null;

export async function GET(req: NextRequest) {
  const denied = assertCronAuthorized(req);
  if (denied) return denied;

  if (inFlightCheckExpired) {
    return NextResponse.json(
      { success: true, skipped: 'already running' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const runMaintenance = async (): Promise<NextResponse> => {
    const supabase = createServiceClient();
    const now = new Date().toISOString();

    try {
      // Find expired paid users
      const { data: expiredUsers, error: fetchErr } = await supabase
        .from('profiles')
        .select('id, plan, plan_expires_at')
        .neq('plan', 'free')
        .not('plan_expires_at', 'is', null)
        .lt('plan_expires_at', now);

      if (fetchErr) throw new Error(fetchErr.message);

      const expiredList = expiredUsers || [];
      let downgraded = 0;

      for (const user of expiredList) {
        const { error: updateErr } = await supabase
          .from('profiles')
          .update({ plan: 'free', plan_expires_at: null })
          .eq('id', user.id);

        if (updateErr) {
          console.error(`[Cron] Failed to downgrade user ${user.id}:`, updateErr.message);
          continue;
        }

        await supabase.from('subscription_history').insert({
          user_id: user.id,
          old_plan: user.plan,
          new_plan: 'free',
          reason: 'expired',
          changed_by: null,
        });

        downgraded++;
      }

      if (expiredList.length > 0) {
        console.log(`[Cron] check-expired: downgraded ${downgraded}/${expiredList.length} users`);
      }

      // Run analytics snapshot and retention pruning concurrently with bounded timeouts
      // (avoiding exact row-count full scans so check-expired completes well inside 60s).
      const cutoff90 = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const cutoff120 = new Date(Date.now() - 120 * 86_400_000).toISOString();

      const [snapSettled, fuSettled, tokSettled] = await Promise.allSettled([
        supabase
          .rpc('snapshot_student_stats')
          .abortSignal(AbortSignal.timeout(25_000)),
        supabase
          .from('feature_usage_events')
          .delete()
          .lt('created_at', cutoff90)
          .abortSignal(AbortSignal.timeout(15_000)),
        supabase
          .from('fcm_tokens')
          .delete()
          .lt('last_used_at', cutoff120)
          .abortSignal(AbortSignal.timeout(15_000)),
      ]);

      let snapshotStatus = 'ok';
      if (snapSettled.status === 'rejected') {
        snapshotStatus = 'exception';
        console.error('[Cron] Exception snapshotting student stats:', snapSettled.reason);
      } else if (snapSettled.value.error) {
        snapshotStatus = `failed: ${snapSettled.value.error.message}`;
        console.error('[Cron] Failed to snapshot student stats:', snapSettled.value.error.message);
      } else {
        console.log('[Cron] Successfully snapshotted student stats');
      }

      const prunedFeatureEvents =
        fuSettled.status === 'rejected'
          ? 'exception'
          : fuSettled.value.error
            ? `skipped: ${fuSettled.value.error.message}`
            : 'ok';

      const prunedStaleFcmTokens =
        tokSettled.status === 'rejected'
          ? 'exception'
          : tokSettled.value.error
            ? `skipped: ${tokSettled.value.error.message}`
            : 'ok';

      return NextResponse.json({
        success: true,
        downgraded,
        total_expired: expiredList.length,
        snapshot: snapshotStatus,
        maintenance: {
          prunedFeatureEvents,
          prunedStaleFcmTokens,
        },
      });
    } catch (err) {
      return safeErrorResponse(err, 'Failed to process expired subscriptions');
    }
  };

  const pending = runMaintenance().finally(() => {
    if (inFlightCheckExpired === pending) {
      inFlightCheckExpired = null;
    }
  });
  inFlightCheckExpired = pending;
  return await pending;
}
