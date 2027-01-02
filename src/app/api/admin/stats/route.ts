import { sessionErrorResponse } from '@/lib/session-response';
import { NextResponse } from 'next/server';
import { fetchAllRows } from '@/lib/supabase';
import { createServiceClient } from '@/lib/supabase-server';
import { getAuthUser, unauthorized, safeErrorResponse, getAdminEmails } from '@/lib/api-security';

export const dynamic = 'force-dynamic';

const CACHE_TTL_MS = 2 * 60 * 1000;
const CACHE_STALE_MS = 30 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  plan?: string | null;
  plan_expires_at?: string | null;
  created_at: string;
};
type QuizRow = { user_id: string; accuracy: number; completed_at: string };

interface AdminStatsUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  plan: string;
  created_at: string;
  wordCount: number;
  wordsToday: number;
  quizCount: number;
  avgAccuracy: number;
  srsReviews: number;
  lastActive: string | null;
}

interface AdminStatsSummary {
  totalUsers: number;
  activeUsers: number;
  active7dUsers: number;
  new7dUsers: number;
  proUsers: number;
  paidRevenue: number;
  paidOrders: number;
  pendingOrders: number;
  newPilotLeads: number;
  vnu7d: {
    totalViews: number;
    practiceViews: number;
    examViews: number;
    starts: number;
    completes: number;
    authUsers: number;
    guestSessions: number;
  };
  health: {
    tableReady: boolean;
    openErrors: number;
    openWarnings: number;
    resolvedOrMuted: number;
    lastPatrolAt: string | null;
    overallStatus: 'ok' | 'warn' | 'err';
  };
}

interface AdminStatsPayload {
  success: true;
  users: AdminStatsUser[];
  totalWords: number;
  wordsToday: number;
  totalQuizzes: number;
  totalSrsReviews: number;
  summary: AdminStatsSummary;
  meta: {
    engine: 'rpc' | 'parallel_fallback';
    cached: boolean;
    stale: boolean;
    tookMs: number;
    generatedAt: string;
  };
}

let cachedStats: { data: AdminStatsPayload; updatedAt: number } | null = null;
let inFlightStats: Promise<AdminStatsPayload> | null = null;

function buildEmptySummary(): AdminStatsSummary {
  return {
    totalUsers: 0,
    activeUsers: 0,
    active7dUsers: 0,
    new7dUsers: 0,
    proUsers: 0,
    paidRevenue: 0,
    paidOrders: 0,
    pendingOrders: 0,
    newPilotLeads: 0,
    vnu7d: {
      totalViews: 0,
      practiceViews: 0,
      examViews: 0,
      starts: 0,
      completes: 0,
      authUsers: 0,
      guestSessions: 0,
    },
    health: {
      tableReady: false,
      openErrors: 0,
      openWarnings: 0,
      resolvedOrMuted: 0,
      lastPatrolAt: null,
      overallStatus: 'ok',
    },
  };
}

function getVnTodayStartIso(nowMs: number): string {
  const vnDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
  return `${vnDate}T00:00:00+07:00`;
}

async function computeAdminStats(
  supabase: ReturnType<typeof createServiceClient>,
): Promise<{ payload: AdminStatsPayload; shouldCache: boolean }> {
  const t0 = Date.now();
  const nowIso = new Date(t0).toISOString();

  // Engine A: single-query PostgreSQL RPC fast path
  if (typeof (supabase as { rpc?: unknown }).rpc === 'function') {
    try {
      const rpcRes = await supabase.rpc('get_admin_overview_stats', { p_now: nowIso });
      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
        const d = rpcRes.data as Partial<AdminStatsPayload>;
        const users = Array.isArray(d.users) ? d.users : [];
        const summary: AdminStatsSummary = d.summary ?? buildEmptySummary();
        return {
          shouldCache: true,
          payload: {
            success: true,
            users,
            totalWords: Number(d.totalWords ?? 0),
            wordsToday: Number(d.wordsToday ?? 0),
            totalQuizzes: Number(d.totalQuizzes ?? 0),
            totalSrsReviews: Number(d.totalSrsReviews ?? 0),
            summary,
            meta: {
              engine: 'rpc',
              cached: false,
              stale: false,
              tookMs: Math.max(1, Date.now() - t0),
              generatedAt: nowIso,
            },
          },
        };
      }
    } catch {
      // Fall through to Engine B
    }
  }

  // Engine B: bounded parallel REST fallback
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .order('created_at', { ascending: false });

  if (profilesError) throw profilesError;

  const profileList = (profiles || []) as ProfileRow[];
  if (profileList.length === 0) {
    return {
      shouldCache: false,
      payload: {
        success: true,
        users: [],
        totalWords: 0,
        wordsToday: 0,
        totalQuizzes: 0,
        totalSrsReviews: 0,
        summary: buildEmptySummary(),
        meta: {
          engine: 'parallel_fallback',
          cached: false,
          stale: false,
          tookMs: Math.max(1, Date.now() - t0),
          generatedAt: nowIso,
        },
      },
    };
  }

  const vnTodayStartMs = Date.parse(getVnTodayStartIso(t0));
  const sevenDaysAgoMs = t0 - 7 * DAY_MS;
  const sevenDaysAgoIso = new Date(sevenDaysAgoMs).toISOString();

  const [wordRows, quizRows, vnuEventsRes, ordersRes, leadsRes, watchdogRes] = await Promise.all([
    fetchAllRows((f, t) => supabase.from('words').select('added_by, created_at').not('added_by', 'is', null).range(f, t)),
    fetchAllRows((f, t) => supabase.from('quiz_results').select('user_id, accuracy, completed_at').range(f, t)),
    supabase
      .from('feature_usage_events')
      .select('user_id, session_id, event_type, mode, path')
      .eq('feature', 'vnu_bac_3')
      .gte('created_at', sevenDaysAgoIso)
      .range(0, 2000),
    supabase.from('orders').select('amount, status').range(0, 999),
    supabase.from('pilot_leads').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    supabase
      .from('watchdog_records')
      .select('id, record_type, severity, status, payload')
      .range(0, 210),
  ]);

  const wordCountMap = new Map<string, number>();
  const wordsTodayMap = new Map<string, number>();
  const lastActiveMap = new Map<string, string>();
  const bumpLastActive = (uid: string, ts: string | null | undefined) => {
    if (!ts) return;
    const prev = lastActiveMap.get(uid);
    if (!prev || Date.parse(ts) > Date.parse(prev)) lastActiveMap.set(uid, ts);
  };

  for (const w of wordRows as Array<{ added_by: string | null; created_at: string }>) {
    if (!w.added_by) continue;
    wordCountMap.set(w.added_by, (wordCountMap.get(w.added_by) || 0) + 1);
    if (w.created_at && Date.parse(w.created_at) >= vnTodayStartMs) {
      wordsTodayMap.set(w.added_by, (wordsTodayMap.get(w.added_by) || 0) + 1);
    }
    bumpLastActive(w.added_by, w.created_at);
  }

  const quizCountMap = new Map<string, number>();
  const quizSumMap = new Map<string, number>();
  for (const q of quizRows as QuizRow[]) {
    quizCountMap.set(q.user_id, (quizCountMap.get(q.user_id) || 0) + 1);
    quizSumMap.set(q.user_id, (quizSumMap.get(q.user_id) || 0) + (q.accuracy || 0));
    bumpLastActive(q.user_id, q.completed_at);
  }

  const users: AdminStatsUser[] = profileList.map((profile) => {
    const quizCount = quizCountMap.get(profile.id) || 0;
    const rawAvg = quizCount > 0 ? (quizSumMap.get(profile.id) || 0) / quizCount : 0;
    return {
      id: profile.id,
      email: profile.email,
      full_name: profile.full_name,
      role: profile.role,
      plan: profile.plan || 'free',
      created_at: profile.created_at,
      wordCount: wordCountMap.get(profile.id) || 0,
      wordsToday: wordsTodayMap.get(profile.id) || 0,
      quizCount,
      avgAccuracy: Math.max(0, Math.min(1, rawAvg)),
      srsReviews: 0,
      lastActive: lastActiveMap.get(profile.id) || null,
    };
  });

  const totalWords = users.reduce((sum, u) => sum + u.wordCount, 0);
  const wordsToday = users.reduce((sum, u) => sum + u.wordsToday, 0);
  const totalQuizzes = users.reduce((sum, u) => sum + u.quizCount, 0);
  const activeUsers = users.filter((u) => u.wordCount > 0 || u.quizCount > 0).length;
  const active7dUsers = users.filter((u) => u.lastActive && Date.parse(u.lastActive) >= sevenDaysAgoMs).length;
  const new7dUsers = users.filter((u) => Date.parse(u.created_at) >= sevenDaysAgoMs).length;
  const proUsers = users.filter((u) => u.plan !== 'free').length;

  const vnuRows = Array.isArray(vnuEventsRes.data)
    ? (vnuEventsRes.data as Array<{
        user_id: string | null;
        session_id: string;
        event_type: string;
        mode: string | null;
        path: string | null;
      }>)
    : [];
  let vnuTotalViews = 0;
  let vnuPracticeViews = 0;
  let vnuExamViews = 0;
  let vnuStarts = 0;
  let vnuCompletes = 0;
  const vnuAuthUsers = new Set<string>();
  const vnuGuestSessions = new Set<string>();
  for (const r of vnuRows) {
    if (r.user_id) vnuAuthUsers.add(r.user_id);
    else if (r.session_id) vnuGuestSessions.add(r.session_id);
    if (r.event_type === 'view') {
      vnuTotalViews += 1;
      const p = r.path || '';
      if (r.mode === 'practice' || p.startsWith('/vnu-bac-3/practice/')) vnuPracticeViews += 1;
      else if (r.mode === 'exam' || p.startsWith('/vnu-bac-3/exam/')) vnuExamViews += 1;
    } else if (r.event_type === 'start') {
      vnuStarts += 1;
    } else if (r.event_type === 'complete') {
      vnuCompletes += 1;
    }
  }

  const orderRows = Array.isArray(ordersRes.data)
    ? (ordersRes.data as Array<{ amount: number; status: string }>)
    : [];
  let paidRevenue = 0;
  let paidOrders = 0;
  let pendingOrders = 0;
  for (const o of orderRows) {
    if (o.status === 'paid') {
      paidOrders += 1;
      paidRevenue += Number(o.amount || 0);
    } else if (o.status === 'pending') {
      pendingOrders += 1;
    }
  }

  const wdRows = !watchdogRes.error && Array.isArray(watchdogRes.data)
    ? (watchdogRes.data as Array<{
        id: string;
        record_type: string;
        severity: string | null;
        status: string;
        payload: Record<string, unknown> | null;
      }>)
    : [];
  let openErrors = 0;
  let openWarnings = 0;
  let resolvedOrMuted = 0;
  let lastPatrolAt: string | null = null;
  for (const r of wdRows) {
    if (r.id === 'WD_PATROL_SNAPSHOT' && typeof r.payload?.lastPatrolAt === 'string') {
      lastPatrolAt = r.payload.lastPatrolAt;
    }
    if (r.record_type !== 'error_group') continue;
    if (r.status === 'resolved' || r.status === 'muted') {
      resolvedOrMuted += 1;
    } else if (r.severity === 'critical' || r.severity === 'error') {
      openErrors += 1;
    } else if (r.severity === 'warning') {
      openWarnings += 1;
    }
  }

  return {
    shouldCache: true,
    payload: {
      success: true,
      users,
      totalWords,
      wordsToday,
      totalQuizzes,
      totalSrsReviews: 0,
      summary: {
        totalUsers: users.length,
        activeUsers,
        active7dUsers,
        new7dUsers,
        proUsers,
        paidRevenue,
        paidOrders,
        pendingOrders,
        newPilotLeads: leadsRes.count ?? 0,
        vnu7d: {
          totalViews: vnuTotalViews,
          practiceViews: vnuPracticeViews,
          examViews: vnuExamViews,
          starts: vnuStarts,
          completes: vnuCompletes,
          authUsers: vnuAuthUsers.size,
          guestSessions: vnuGuestSessions.size,
        },
        health: {
          tableReady: !watchdogRes.error,
          openErrors,
          openWarnings,
          resolvedOrMuted,
          lastPatrolAt,
          overallStatus: openErrors > 0 ? 'err' : openWarnings > 0 ? 'warn' : 'ok',
        },
      },
      meta: {
        engine: 'parallel_fallback',
        cached: false,
        stale: false,
        tookMs: Math.max(1, Date.now() - t0),
        generatedAt: nowIso,
      },
    },
  };
}

async function refreshAdminStats(
  supabase: ReturnType<typeof createServiceClient>,
): Promise<AdminStatsPayload> {
  if (!inFlightStats) {
    inFlightStats = computeAdminStats(supabase)
      .then(({ payload, shouldCache }) => {
        if (shouldCache) {
          cachedStats = { data: payload, updatedAt: Date.now() };
        }
        return payload;
      })
      .finally(() => {
        inFlightStats = null;
      });
  }
  return inFlightStats;
}

/**
 * GET /api/admin/stats
 * Returns executive summary KPIs + user activity stats for the admin dashboard.
 * Auth: Admin only (verified session + role/email whitelist).
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    // ── Auth: admin only (always before touching cache or service client) ──
    const auth = await getAuthUser(req);
    if (!auth) return unauthorized();
    const supabase = createServiceClient();
    const { data: callerProfile } = await supabase
      .from('profiles')
      .select('email, role')
      .eq('id', auth.userId)
      .maybeSingle();

    const adminEmails = getAdminEmails();
    const callerEmail = (callerProfile?.email || auth.email || '').toLowerCase().trim();
    const isAdminRole = callerProfile?.role === 'admin';
    const isWhitelisted = Boolean(callerEmail && adminEmails.includes(callerEmail));

    if (!isAdminRole && !isWhitelisted) {
      return NextResponse.json({ success: false, error: 'Admin access required' }, { status: 403 });
    }

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get('refresh') === '1';
    const now = Date.now();

    if (!forceRefresh && cachedStats) {
      const age = now - cachedStats.updatedAt;
      if (age < CACHE_TTL_MS) {
        return NextResponse.json(
          {
            ...cachedStats.data,
            meta: { ...cachedStats.data.meta, cached: true, stale: false },
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
      if (age < CACHE_STALE_MS) {
        void refreshAdminStats(supabase).catch(() => {});
        return NextResponse.json(
          {
            ...cachedStats.data,
            meta: { ...cachedStats.data.meta, cached: true, stale: true },
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
    }

    try {
      const fresh = await refreshAdminStats(supabase);
      return NextResponse.json(fresh, {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    } catch (fetchErr) {
      if (cachedStats) {
        return NextResponse.json(
          {
            ...cachedStats.data,
            meta: { ...cachedStats.data.meta, cached: true, stale: true },
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
      throw fetchErr;
    }
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    return safeErrorResponse(error, 'Failed to fetch admin stats');
  }
}
