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

export async function GET(req: NextRequest) {
  const denied = assertCronAuthorized(req);
  if (denied) return denied;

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
      // Downgrade to free
      const { error: updateErr } = await supabase
        .from('profiles')
        .update({ plan: 'free', plan_expires_at: null })
        .eq('id', user.id);

      if (updateErr) {
        console.error(`[Cron] Failed to downgrade user ${user.id}:`, updateErr.message);
        continue;
      }

      // Log subscription history
      await supabase.from('subscription_history').insert({
        user_id: user.id,
        old_plan: user.plan,
        new_plan: 'free',
        reason: 'expired',
        changed_by: null, // system
      });

      downgraded++;
    }

    if (expiredList.length > 0) {
      console.log(`[Cron] check-expired: downgraded ${downgraded}/${expiredList.length} users`);
    }

    // Snapshot student stats for analytics history (always run even when 0 users expired)
    let snapshotStatus = 'ok';
    try {
      const { error: snapErr } = await supabase.rpc('snapshot_student_stats');
      if (snapErr) {
        snapshotStatus = `failed: ${snapErr.message}`;
        console.error('[Cron] Failed to snapshot student stats:', snapErr.message);
      } else {
        console.log('[Cron] Successfully snapshotted student stats');
      }
    } catch (snapEx) {
      snapshotStatus = 'exception';
      console.error('[Cron] Exception snapshotting student stats:', snapEx);
    }

    // Non-blocking DB retention maintenance (prune telemetry >90d, stale FCM tokens >120d)
    let prunedFeatureEvents: number | string = 0;
    try {
      const cutoff90 = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const { count, error: fuErr } = await supabase
        .from('feature_usage_events')
        .delete({ count: 'exact' })
        .lt('created_at', cutoff90);
      if (fuErr) {
        prunedFeatureEvents = `skipped: ${fuErr.message}`;
      } else {
        prunedFeatureEvents = count ?? 0;
      }
    } catch {
      prunedFeatureEvents = 'exception';
    }

    let prunedStaleFcmTokens: number | string = 0;
    try {
      const cutoff120 = new Date(Date.now() - 120 * 86_400_000).toISOString();
      const { count, error: tokErr } = await supabase
        .from('fcm_tokens')
        .delete({ count: 'exact' })
        .lt('last_used_at', cutoff120);
      if (tokErr) {
        prunedStaleFcmTokens = `skipped: ${tokErr.message}`;
      } else {
        prunedStaleFcmTokens = count ?? 0;
      }
    } catch {
      prunedStaleFcmTokens = 'exception';
    }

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
}
