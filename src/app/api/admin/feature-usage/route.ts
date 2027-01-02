import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { getAdminEmails, safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { CANONICAL_FEATURES, type FeatureCategory, type FeatureKey } from '@/lib/feature-analytics';
import { classifyAccountAuthenticity } from '@/lib/real-user-truth';
import { computeStudyFunnelTruth, type StudyFunnelReport } from '@/lib/study-funnel-truth';

export const dynamic = 'force-dynamic';

const DAY_MS = 24 * 60 * 60 * 1000;
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 phút fresh cache
const CACHE_STALE_MS = 30 * 60 * 1000; // 30 phút stale-while-revalidate
const MAX_EVENT_ROWS = 10_000;

interface UsageEventRow {
  user_id: string | null;
  session_id: string;
  feature: string;
  event_type: string;
  mode: string | null;
  path: string | null;
  created_at: string;
}

export interface FeatureUsageStat {
  key: FeatureKey;
  label: string;
  emoji: string;
  category: FeatureCategory;
  events: number;
  views: number;
  clicks: number;
  starts: number;
  completes: number;
  uniqueUsers: number;
  uniqueSessions: number;
  lastUsedAt: string | null;
  sharePct: number;
  startRatePct: number | null;
  completionRatePct: number | null;
}

export interface ReviewModeStat {
  mode: string;
  events: number;
  starts: number;
  completes: number;
  uniqueUsers: number;
}

export interface PopupActionStat {
  mode: string;
  clicks: number;
  uniqueUsers: number;
}

export interface HistoricalTableStat {
  key: string;
  label: string;
  table: string;
  totalRows: number;
  recentRows: number;
  recentUsers: number;
  recentCapped?: boolean;
  totalEstimated?: boolean;
  ok: boolean;
}

export interface DailySeriesPoint {
  date: string;
  events: number;
  users: number;
}

export interface VnuInsightsPayload {
  totalViews: number;
  catalogViews: number;
  practiceViews: number;
  examViews: number;
  starts: number;
  completes: number;
  explainClicks: number;
  writingEvalClicks: number;
  authUsers: number;
  guestSessions: number;
  topExams: Array<{
    examId: string;
    totalViews: number;
    practiceViews: number;
    examViews: number;
  }>;
}

export interface FeatureUsagePayload {
  success: true;
  days: 7 | 30 | 90;
  includeInternal: boolean;
  generatedAt: string;
  cached: boolean;
  stale: boolean;
  eventsTableAvailable: boolean;
  summary: {
    totalEvents: number;
    productEvents: number;
    popupClicks: number;
    uniqueUsers: number;
    uniqueSessions: number;
    anonymousSessions: number;
    realLearnerEvents: number;
    anonymousEvents: number;
    excludedInternalEvents: number;
    excludedAccountsCount: number;
    activeFeaturesCount: number;
    totalProductFeatures: number;
    unusedProductFeaturesCount: number;
  };
  features: FeatureUsageStat[];
  unusedFeatures: Array<{
    key: FeatureKey;
    label: string;
    emoji: string;
    category: FeatureCategory;
  }>;
  reviewModes: ReviewModeStat[];
  popupActions: PopupActionStat[];
  dailySeries: DailySeriesPoint[];
  historicalAdoption: HistoricalTableStat[];
  studyFunnel: StudyFunnelReport;
  vnuInsights: VnuInsightsPayload;
}

interface CacheEntry {
  data: FeatureUsagePayload;
  updatedAt: number;
}

const cacheByKey = new Map<string, CacheEntry>();
const inFlightByKey = new Map<string, Promise<FeatureUsagePayload>>();

function parseDays(raw: string | null): 7 | 30 | 90 {
  if (raw === '7') return 7;
  if (raw === '90') return 90;
  return 30;
}

type AdminSupabase = NonNullable<Awaited<ReturnType<typeof authorizeWebAdmin>>['supabase']>;

async function fetchInternalUserIds(supabase: AdminSupabase): Promise<Set<string>> {
  const internalIds = new Set<string>();
  const adminEmailsSet = new Set(getAdminEmails().map((e) => e.toLowerCase().trim()));
  const PAGE = 1000;
  let from = 0;

  for (;;) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, role')
      .range(from, from + PAGE - 1);

    if (error || !Array.isArray(data)) break;

    for (const row of data as Array<{
      id: string;
      email: string | null;
      full_name: string | null;
      role: string | null;
    }>) {
      const check = classifyAccountAuthenticity(
        { email: row.email, fullName: row.full_name, role: row.role },
        adminEmailsSet,
      );
      if (!check.isRealLearner) {
        internalIds.add(row.id);
      }
    }

    if (data.length < PAGE) break;
    from += PAGE;
  }

  return internalIds;
}

async function fetchHistoricalAdoption(
  supabase: AdminSupabase,
  sinceIso: string,
  internalUserIds: ReadonlySet<string>,
  includeInternal: boolean,
): Promise<HistoricalTableStat[]> {
  // Engine A: single-query SECURITY DEFINER RPC (replaces 20 PostgREST requests across 4 waves)
  try {
    const rpcRes = await supabase.rpc('get_admin_historical_adoption', {
      p_since: sinceIso,
      p_internal_ids: Array.from(internalUserIds),
      p_include_internal: includeInternal,
    });
    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      return rpcRes.data as HistoricalTableStat[];
    }
  } catch {
    // Fall through to Engine B
  }

  // Engine B: bounded parallel REST fallback
  const defs = [
    { key: 'srs', label: 'Ôn tập từ vựng (FSRS)', table: 'srs_progress', dateCol: 'last_reviewed_at', userCol: 'user_id' },
    { key: 'words', label: 'Kho từ vựng cá nhân đã lưu', table: 'words', dateCol: 'created_at', userCol: 'added_by' },
    { key: 'grammar', label: 'Kết quả luyện Ngữ pháp', table: 'grammar_results', dateCol: 'completed_at', userCol: 'user_id' },
    { key: 'reading_library', label: 'Tiến độ Thư viện 588+ bài đọc', table: 'user_reading_library_progress', dateCol: 'updated_at', userCol: 'user_id' },
    { key: 'daily_reading', label: 'Hoàn thành Bài đọc hàng ngày', table: 'daily_reading_completions', dateCol: 'completed_at', userCol: 'user_id' },
    { key: 'toeic', label: 'Lịch sử câu hỏi TOEIC', table: 'user_toeic_question_history', dateCol: 'last_answered_at', userCol: 'user_id' },
    { key: 'arena', label: 'Đấu trường & Sân chơi Arena', table: 'arena_score_events', dateCol: 'created_at', userCol: 'user_id' },
    { key: 'roadmap', label: 'Tiến độ Lộ trình TOEIC/Học tập', table: 'user_roadmap_steps', dateCol: 'created_at', userCol: 'user_id' },
    { key: 'roadmap_assessments', label: 'Bài thi & Đánh giá (VNU / VSTEP / CEFR)', table: 'user_roadmap_assessments', dateCol: 'created_at', userCol: 'user_id' },
    { key: 'quiz', label: 'Kết quả Quiz (legacy)', table: 'quiz_results', dateCol: 'completed_at', userCol: 'user_id' },
  ] as const;

  const WAVE_SIZE = 3; // Max 6 concurrent PostgREST queries per wave (strictly <= 7 Nano-DB cap)
  const results: HistoricalTableStat[] = [];

  for (let i = 0; i < defs.length; i += WAVE_SIZE) {
    const wave = defs.slice(i, i + WAVE_SIZE);
    const waveStats = await Promise.all(
      wave.map(async (def): Promise<HistoricalTableStat> => {
        try {
          const [totalRes, recentRes] = await Promise.all([
            supabase.from(def.table).select(def.userCol, { count: 'estimated', head: true }),
            supabase
              .from(def.table)
              .select(def.userCol)
              .gte(def.dateCol, sinceIso)
              .range(0, 1000),
          ]);

          if (totalRes.error && recentRes.error) {
            return {
              key: def.key,
              label: def.label,
              table: def.table,
              totalRows: 0,
              recentRows: 0,
              recentUsers: 0,
              ok: false,
            };
          }

          const rawRows = Array.isArray(recentRes.data)
            ? (recentRes.data as unknown as Array<Record<string, unknown>>)
            : [];
          const recentCapped = rawRows.length > 1000;
          const boundedRows = recentCapped ? rawRows.slice(0, 1000) : rawRows;

          const recentUserSet = new Set<string>();
          let filteredRowCount = 0;

          for (const row of boundedRows) {
            const uid = row[def.userCol];
            if (typeof uid !== 'string' || uid === '') continue;
            if (!includeInternal && internalUserIds.has(uid)) continue;
            filteredRowCount += 1;
            recentUserSet.add(uid);
          }

          const totalRows = totalRes.count ?? 0;
          return {
            key: def.key,
            label: def.label,
            table: def.table,
            totalRows,
            recentRows: filteredRowCount,
            recentUsers: recentUserSet.size,
            recentCapped,
            totalEstimated: totalRows >= 1000,
            ok: true,
          };
        } catch {
          return {
            key: def.key,
            label: def.label,
            table: def.table,
            totalRows: 0,
            recentRows: 0,
            recentUsers: 0,
            ok: false,
          };
        }
      }),
    );
    results.push(...waveStats);
  }

  return results;
}

async function fetchRecentUsageEvents(
  supabase: AdminSupabase,
  sinceIso: string,
): Promise<{ rows: UsageEventRow[]; available: boolean }> {
  const PAGE = 1000;
  const rows: UsageEventRow[] = [];
  for (let from = 0; from < MAX_EVENT_ROWS; from += PAGE) {
    const to = Math.min(from + PAGE - 1, MAX_EVENT_ROWS - 1);
    const { data, error } = await supabase
      .from('feature_usage_events')
      .select('user_id, session_id, feature, event_type, mode, path, created_at')
      .gte('created_at', sinceIso)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) {
      console.warn('[admin/feature-usage] feature_usage_events query failed:', error);
      return { rows, available: rows.length > 0 };
    }
    const batch = (data ?? []) as UsageEventRow[];
    rows.push(...batch);
    if (batch.length < to - from + 1) break;
  }
  return { rows, available: true };
}

async function computeFeatureUsage(
  supabase: AdminSupabase,
  days: 7 | 30 | 90,
  includeInternal: boolean,
): Promise<FeatureUsagePayload> {
  const sinceIso = new Date(Date.now() - days * DAY_MS).toISOString();

  const [eventRes, internalUserIds] = await Promise.all([
    fetchRecentUsageEvents(supabase, sinceIso),
    fetchInternalUserIds(supabase),
  ]);

  const historicalAdoption = await fetchHistoricalAdoption(
    supabase,
    sinceIso,
    internalUserIds,
    includeInternal,
  );

  const eventsTableAvailable = eventRes.available;
  let realLearnerEvents = 0;
  let anonymousEvents = 0;
  let excludedInternalEvents = 0;
  const events: UsageEventRow[] = [];

  for (const ev of eventRes.rows) {
    if (ev.user_id === null) {
      anonymousEvents += 1;
      events.push(ev);
    } else if (internalUserIds.has(ev.user_id)) {
      excludedInternalEvents += 1;
      if (includeInternal) {
        events.push(ev);
      }
    } else {
      realLearnerEvents += 1;
      events.push(ev);
    }
  }

  const featureAcc = new Map<
    FeatureKey,
    {
      events: number;
      views: number;
      clicks: number;
      starts: number;
      completes: number;
      users: Set<string>;
      sessions: Set<string>;
      lastUsedAt: string | null;
    }
  >();

  for (const def of CANONICAL_FEATURES) {
    featureAcc.set(def.key, {
      events: 0,
      views: 0,
      clicks: 0,
      starts: 0,
      completes: 0,
      users: new Set<string>(),
      sessions: new Set<string>(),
      lastUsedAt: null,
    });
  }

  const allUsers = new Set<string>();
  const allSessions = new Set<string>();
  const anonymousSessions = new Set<string>();
  const reviewModeAcc = new Map<
    string,
    { events: number; starts: number; completes: number; users: Set<string> }
  >();
  const popupAcc = new Map<string, { clicks: number; users: Set<string> }>();
  const dailyAcc = new Map<string, { events: number; users: Set<string> }>();

  let productEvents = 0;
  let popupClicks = 0;

  for (const ev of events) {
    if (ev.user_id) allUsers.add(ev.user_id);
    else if (ev.session_id) anonymousSessions.add(ev.session_id);
    if (ev.session_id) allSessions.add(ev.session_id);

    const dayKey = ev.created_at.slice(0, 10);
    if (dayKey) {
      let dayBucket = dailyAcc.get(dayKey);
      if (!dayBucket) {
        dayBucket = { events: 0, users: new Set<string>() };
        dailyAcc.set(dayKey, dayBucket);
      }
      dayBucket.events += 1;
      dayBucket.users.add(ev.user_id || ev.session_id);
    }

    const bucket = featureAcc.get(ev.feature as FeatureKey);
    if (bucket) {
      bucket.events += 1;
      if (ev.event_type === 'view') bucket.views += 1;
      else if (ev.event_type === 'click') bucket.clicks += 1;
      else if (ev.event_type === 'start') bucket.starts += 1;
      else if (ev.event_type === 'complete') bucket.completes += 1;
      if (ev.user_id) bucket.users.add(ev.user_id);
      if (ev.session_id) bucket.sessions.add(ev.session_id);
      if (!bucket.lastUsedAt || ev.created_at > bucket.lastUsedAt) {
        bucket.lastUsedAt = ev.created_at;
      }
    }

    if (ev.feature === 'popup_action') {
      popupClicks += 1;
      const modeKey = (ev.mode || 'unknown').trim() || 'unknown';
      let pBucket = popupAcc.get(modeKey);
      if (!pBucket) {
        pBucket = { clicks: 0, users: new Set<string>() };
        popupAcc.set(modeKey, pBucket);
      }
      pBucket.clicks += 1;
      pBucket.users.add(ev.user_id || ev.session_id);
    } else {
      productEvents += 1;
    }

    if (ev.feature === 'review' && ev.mode) {
      const modeKey = ev.mode.trim();
      let rBucket = reviewModeAcc.get(modeKey);
      if (!rBucket) {
        rBucket = { events: 0, starts: 0, completes: 0, users: new Set<string>() };
        reviewModeAcc.set(modeKey, rBucket);
      }
      rBucket.events += 1;
      if (ev.event_type === 'start') rBucket.starts += 1;
      if (ev.event_type === 'complete') rBucket.completes += 1;
      rBucket.users.add(ev.user_id || ev.session_id);
    }
  }

  const shareDenom = Math.max(productEvents, 1);
  const features: FeatureUsageStat[] = CANONICAL_FEATURES.map((def, idx) => {
    const bucket = featureAcc.get(def.key)!;
    const sharePct =
      def.key === 'popup_action'
        ? 0
        : Math.round((bucket.events / shareDenom) * 1000) / 10;
    const startRatePct =
      bucket.views > 0
        ? Math.min(100, Math.round((bucket.starts / bucket.views) * 1000) / 10)
        : null;
    const completionRatePct =
      bucket.starts > 0
        ? Math.min(100, Math.round((bucket.completes / bucket.starts) * 1000) / 10)
        : null;
    return {
      key: def.key,
      label: def.label,
      emoji: def.emoji,
      category: def.category,
      events: bucket.events,
      views: bucket.views,
      clicks: bucket.clicks,
      starts: bucket.starts,
      completes: bucket.completes,
      uniqueUsers: bucket.users.size,
      uniqueSessions: bucket.sessions.size,
      lastUsedAt: bucket.lastUsedAt,
      sharePct,
      startRatePct,
      completionRatePct,
      _order: idx,
    };
  })
    .sort((a, b) => b.events - a.events || b.uniqueUsers - a.uniqueUsers || a._order - b._order)
    .map(({ _order: _unused, ...rest }) => rest);

  const productFeatureDefs = CANONICAL_FEATURES.filter((f) => f.key !== 'popup_action');
  const unusedFeatures = features
    .filter((f) => f.key !== 'popup_action' && f.events === 0)
    .map(({ key, label, emoji, category }) => ({ key, label, emoji, category }));

  const reviewModes: ReviewModeStat[] = Array.from(reviewModeAcc.entries())
    .map(([mode, stats]) => ({
      mode,
      events: stats.events,
      starts: stats.starts,
      completes: stats.completes,
      uniqueUsers: stats.users.size,
    }))
    .sort((a, b) => b.events - a.events || b.starts - a.starts);

  const popupActions: PopupActionStat[] = Array.from(popupAcc.entries())
    .map(([mode, stats]) => ({
      mode,
      clicks: stats.clicks,
      uniqueUsers: stats.users.size,
    }))
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 30);

  const dailySeries: DailySeriesPoint[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * DAY_MS).toISOString().slice(0, 10);
    const bucket = dailyAcc.get(d);
    dailySeries.push({
      date: d,
      events: bucket?.events ?? 0,
      users: bucket?.users.size ?? 0,
    });
  }

  const studyFunnel = computeStudyFunnelTruth(events);

  // Zero-extra-query VNU Test Bậc 3 funnel & top exams insights
  let vnuTotalViews = 0;
  let vnuCatalogViews = 0;
  let vnuPracticeViews = 0;
  let vnuExamViews = 0;
  let vnuStarts = 0;
  let vnuCompletes = 0;
  let vnuExplainClicks = 0;
  let vnuWritingEvalClicks = 0;
  const vnuAuthUsers = new Set<string>();
  const vnuGuestSessions = new Set<string>();
  const vnuExamAcc = new Map<string, { practiceViews: number; examViews: number }>();

  for (const ev of events) {
    if (ev.feature !== 'vnu_bac_3') continue;
    if (ev.user_id) vnuAuthUsers.add(ev.user_id);
    else if (ev.session_id) vnuGuestSessions.add(ev.session_id);

    const p = ev.path ?? '';
    if (ev.event_type === 'view') {
      vnuTotalViews += 1;
      const practiceMatch = p.match(/^\/vnu-bac-3\/practice\/([^/?#]+)/);
      const examMatch = p.match(/^\/vnu-bac-3\/exam\/([^/?#]+)/);
      if (practiceMatch) {
        vnuPracticeViews += 1;
        const eId = practiceMatch[1];
        const prev = vnuExamAcc.get(eId) ?? { practiceViews: 0, examViews: 0 };
        prev.practiceViews += 1;
        vnuExamAcc.set(eId, prev);
      } else if (examMatch) {
        vnuExamViews += 1;
        const eId = examMatch[1];
        const prev = vnuExamAcc.get(eId) ?? { practiceViews: 0, examViews: 0 };
        prev.examViews += 1;
        vnuExamAcc.set(eId, prev);
      } else {
        vnuCatalogViews += 1;
      }
    } else if (ev.event_type === 'start') {
      vnuStarts += 1;
    } else if (ev.event_type === 'complete') {
      vnuCompletes += 1;
    } else if (ev.event_type === 'click') {
      if (ev.mode === 'explain') vnuExplainClicks += 1;
      if (ev.mode === 'writing_eval') vnuWritingEvalClicks += 1;
    }
  }

  const vnuInsights: VnuInsightsPayload = {
    totalViews: vnuTotalViews,
    catalogViews: vnuCatalogViews,
    practiceViews: vnuPracticeViews,
    examViews: vnuExamViews,
    starts: vnuStarts,
    completes: vnuCompletes,
    explainClicks: vnuExplainClicks,
    writingEvalClicks: vnuWritingEvalClicks,
    authUsers: vnuAuthUsers.size,
    guestSessions: vnuGuestSessions.size,
    topExams: Array.from(vnuExamAcc.entries())
      .map(([examId, st]) => ({
        examId,
        totalViews: st.practiceViews + st.examViews,
        practiceViews: st.practiceViews,
        examViews: st.examViews,
      }))
      .sort((a, b) => b.totalViews - a.totalViews)
      .slice(0, 10),
  };

  return {
    success: true,
    days,
    includeInternal,
    generatedAt: new Date().toISOString(),
    cached: false,
    stale: false,
    eventsTableAvailable,
    summary: {
      totalEvents: events.length,
      productEvents,
      popupClicks,
      uniqueUsers: allUsers.size,
      uniqueSessions: allSessions.size,
      anonymousSessions: anonymousSessions.size,
      realLearnerEvents,
      anonymousEvents,
      excludedInternalEvents,
      excludedAccountsCount: internalUserIds.size,
      activeFeaturesCount: productFeatureDefs.length - unusedFeatures.length,
      totalProductFeatures: productFeatureDefs.length,
      unusedProductFeaturesCount: unusedFeatures.length,
    },
    features,
    unusedFeatures,
    reviewModes,
    popupActions,
    dailySeries,
    historicalAdoption,
    studyFunnel,
    vnuInsights,
  };
}

async function refreshCache(
  supabase: AdminSupabase,
  days: 7 | 30 | 90,
  includeInternal: boolean,
): Promise<FeatureUsagePayload> {
  const cacheKey = `${days}:${includeInternal ? '1' : '0'}`;
  const existingFlight = inFlightByKey.get(cacheKey);
  if (existingFlight) return existingFlight;

  const promise = computeFeatureUsage(supabase, days, includeInternal)
    .then((payload) => {
      cacheByKey.set(cacheKey, {
        data: payload,
        updatedAt: Date.now(),
      });
      return payload;
    })
    .finally(() => {
      inFlightByKey.delete(cacheKey);
    });

  inFlightByKey.set(cacheKey, promise);
  return promise;
}

export async function GET(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    const url = new URL(req.url);
    const days = parseDays(url.searchParams.get('days'));
    const includeInternal = url.searchParams.get('includeInternal') === '1';
    const forceRefresh = url.searchParams.get('refresh') === '1';
    const cacheKey = `${days}:${includeInternal ? '1' : '0'}`;

    const now = Date.now();
    const cached = cacheByKey.get(cacheKey);

    if (!forceRefresh && cached) {
      const age = now - cached.updatedAt;
      if (age < CACHE_TTL_MS) {
        return NextResponse.json(
          {
            ...cached.data,
            cached: true,
            stale: false,
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
      if (age < CACHE_STALE_MS) {
        void refreshCache(auth.supabase!, days, includeInternal).catch(() => {});
        return NextResponse.json(
          {
            ...cached.data,
            cached: true,
            stale: true,
          },
          { headers: { 'Cache-Control': 'private, no-store' } },
        );
      }
    }

    const fresh = await refreshCache(auth.supabase!, days, includeInternal);
    return NextResponse.json(fresh, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Failed to load feature usage analytics');
  }
}
