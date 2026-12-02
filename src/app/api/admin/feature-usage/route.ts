import { NextResponse } from 'next/server';
import { authorizeWebAdmin } from '@/lib/admin-auth';
import { safeErrorResponse } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { CANONICAL_FEATURES, type FeatureCategory, type FeatureKey } from '@/lib/feature-analytics';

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
  ok: boolean;
}

export interface DailySeriesPoint {
  date: string;
  events: number;
  users: number;
}

export interface FeatureUsagePayload {
  success: true;
  days: 7 | 30 | 90;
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
}

interface CacheEntry {
  data: FeatureUsagePayload;
  updatedAt: number;
  refreshing?: Promise<FeatureUsagePayload>;
}

const cacheByDays = new Map<number, CacheEntry>();

function parseDays(raw: string | null): 7 | 30 | 90 {
  if (raw === '7') return 7;
  if (raw === '90') return 90;
  return 30;
}

type AdminSupabase = NonNullable<Awaited<ReturnType<typeof authorizeWebAdmin>>['supabase']>;

async function fetchHistoricalAdoption(
  supabase: AdminSupabase,
  sinceIso: string,
): Promise<HistoricalTableStat[]> {
  const defs = [
    { key: 'srs', label: 'Ôn tập từ vựng (FSRS)', table: 'srs_progress', dateCol: 'last_reviewed_at', userCol: 'user_id' },
    { key: 'words', label: 'Kho từ vựng đã lưu', table: 'words', dateCol: 'created_at', userCol: null },
    { key: 'grammar', label: 'Kết quả luyện Ngữ pháp', table: 'grammar_results', dateCol: 'completed_at', userCol: 'user_id' },
    { key: 'reading_library', label: 'Tiến độ Thư viện 619 bài đọc', table: 'user_reading_library_progress', dateCol: 'updated_at', userCol: 'user_id' },
    { key: 'daily_reading', label: 'Hoàn thành Bài đọc hàng ngày', table: 'daily_reading_completions', dateCol: 'completed_at', userCol: 'user_id' },
    { key: 'toeic', label: 'Lịch sử câu hỏi TOEIC', table: 'user_toeic_question_history', dateCol: 'updated_at', userCol: 'user_id' },
    { key: 'roadmap', label: 'Tiến độ Lộ trình TOEIC/Học tập', table: 'user_roadmap_steps', dateCol: 'updated_at', userCol: 'user_id' },
    { key: 'quiz', label: 'Kết quả Quiz (legacy)', table: 'quiz_results', dateCol: 'completed_at', userCol: 'user_id' },
  ] as const;

  return Promise.all(
    defs.map(async (def) => {
      try {
        const selectCols = def.userCol ? def.userCol : 'id';
        const [totalRes, recentRes] = await Promise.all([
          supabase.from(def.table).select(selectCols, { count: 'exact', head: true }),
          supabase
            .from(def.table)
            .select(selectCols, { count: 'exact' })
            .gte(def.dateCol, sinceIso)
            .range(0, 999),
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

        const recentUserSet = new Set<string>();
        if (def.userCol && Array.isArray(recentRes.data)) {
          for (const row of recentRes.data as unknown as Array<Record<string, unknown>>) {
            const uid = row[def.userCol];
            if (typeof uid === 'string' && uid) recentUserSet.add(uid);
          }
        }

        return {
          key: def.key,
          label: def.label,
          table: def.table,
          totalRows: totalRes.count ?? 0,
          recentRows: recentRes.count ?? (Array.isArray(recentRes.data) ? recentRes.data.length : 0),
          recentUsers: recentUserSet.size,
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
): Promise<FeatureUsagePayload> {
  const sinceIso = new Date(Date.now() - days * DAY_MS).toISOString();

  const [eventRes, historicalAdoption] = await Promise.all([
    fetchRecentUsageEvents(supabase, sinceIso),
    fetchHistoricalAdoption(supabase, sinceIso),
  ]);

  const eventsTableAvailable = eventRes.available;
  const events = eventRes.rows;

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

  return {
    success: true,
    days,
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
  };
}

async function refreshCache(
  supabase: AdminSupabase,
  days: 7 | 30 | 90,
): Promise<FeatureUsagePayload> {
  const existing = cacheByDays.get(days);
  if (existing?.refreshing) return existing.refreshing;

  const promise = computeFeatureUsage(supabase, days)
    .then((payload) => {
      cacheByDays.set(days, {
        data: payload,
        updatedAt: Date.now(),
      });
      return payload;
    })
    .finally(() => {
      const entry = cacheByDays.get(days);
      if (entry) delete entry.refreshing;
    });

  if (existing) {
    existing.refreshing = promise;
  }
  return promise;
}

export async function GET(req: Request): Promise<NextResponse> {
  try {
    const auth = await authorizeWebAdmin(req);
    if (auth.response) return auth.response;

    const url = new URL(req.url);
    const days = parseDays(url.searchParams.get('days'));
    const forceRefresh = url.searchParams.get('refresh') === '1';

    const now = Date.now();
    const cached = cacheByDays.get(days);

    if (!forceRefresh && cached) {
      const age = now - cached.updatedAt;
      if (age < CACHE_TTL_MS) {
        return NextResponse.json({
          ...cached.data,
          cached: true,
          stale: false,
        });
      }
      if (age < CACHE_STALE_MS) {
        void refreshCache(auth.supabase!, days).catch(() => {});
        return NextResponse.json({
          ...cached.data,
          cached: true,
          stale: true,
        });
      }
    }

    const fresh = await refreshCache(auth.supabase!, days);
    return NextResponse.json(fresh);
  } catch (error: unknown) {
    const sr = sessionErrorResponse(error);
    if (sr) return sr;
    return safeErrorResponse(error, 'Failed to load feature usage analytics');
  }
}
