/**
 * Server-side persistence & patrol runner for LingoPro Health Watchdog.
 * Stores grouped errors and patrol snapshots in public.watchdog_records (service_role only).
 * Gracefully degrades to tableReady: false if the migration has not yet been applied (42P01 / PGRST205).
 */

import { createHash } from 'crypto';
import type { createServiceClient } from '@/lib/supabase-server';
import {
  WATCHDOG_INFRA_LABELS,
  WATCHDOG_MAX_GROUPS,
  WATCHDOG_MUTE_HOURS,
  WATCHDOG_RETENTION_DAYS,
  WATCHDOG_ROLES,
  WATCHDOG_SYSTEM_LIMITS,
  buildAiFixPrompt,
  normalizeWatchdogEndpoint,
  redactWatchdogDiagnostics,
  translateToPlainVietnamese,
  type WatchdogErrorGroup,
  type WatchdogEventInput,
  type WatchdogInfraLight,
  type WatchdogOverviewPayload,
  type WatchdogQuotaMeter,
  type WatchdogRoleLight,
  type WatchdogVnuPulse,
} from '@/lib/health-watchdog';

export type WatchdogSupabase = ReturnType<typeof createServiceClient>;

const PATROL_SNAPSHOT_ID = 'WD_PATROL_SNAPSHOT';
const DAY_MS = 24 * 60 * 60 * 1000;

interface WatchdogRecordRow {
  id: string;
  record_type: 'error_group' | 'patrol_snapshot' | 'config';
  fingerprint: string | null;
  role_bucket: string | null;
  severity: string | null;
  status: 'open' | 'muted' | 'resolved';
  hit_count: number;
  payload: Record<string, unknown> | null;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

interface PatrolSnapshotPayload {
  lastPatrolAt: string;
  infraLights: WatchdogInfraLight[];
  quotaMeters: WatchdogQuotaMeter[];
}

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42P01' || error.code === 'PGRST205') return true;
  const msg = String(error.message || '').toLowerCase();
  return msg.includes('watchdog_records') && (msg.includes('does not exist') || msg.includes('schema cache'));
}

function computeFingerprint(input: WatchdogEventInput): string {
  if (input.explicitFingerprint) {
    return createHash('sha256').update(input.explicitFingerprint).digest('hex').slice(0, 16);
  }
  const normalizedEndpoint = normalizeWatchdogEndpoint(input.endpoint || '');
  const normalizedScreen = normalizeWatchdogEndpoint(input.screenPath || '');
  const kind = String(input.kind || 'client_error').toLowerCase();
  const code = String(input.errorCode || '').toUpperCase().slice(0, 48);
  const status = Number(input.statusCode || 0);
  const msgSig = redactWatchdogDiagnostics(input.rawMessage || '', 96)
    .toLowerCase()
    .replace(/\d+/g, '#');
  const key = `${kind}|${normalizedEndpoint || normalizedScreen}|${status}|${code}|${msgSig}`;
  return createHash('sha256').update(key).digest('hex').slice(0, 16);
}

function rowToGroup(row: WatchdogRecordRow, nowMs: number): WatchdogErrorGroup {
  const p = (row.payload ?? {}) as Record<string, unknown>;
  let status: WatchdogErrorGroup['status'] = row.status || 'open';
  const mutedUntil = typeof p.mutedUntil === 'string' ? p.mutedUntil : null;
  if (status === 'muted' && mutedUntil && Date.parse(mutedUntil) <= nowMs) {
    status = 'open';
  }
  const affectedActors = Array.isArray(p.affectedActors)
    ? p.affectedActors.filter((x): x is string => typeof x === 'string')
    : [];

  const group: WatchdogErrorGroup = {
    id: row.id,
    fingerprint: row.fingerprint || row.id.replace(/^WD_ERR_/, ''),
    kind: typeof p.kind === 'string' ? p.kind : 'client_error',
    roleBucket: (typeof row.role_bucket === 'string' ? row.role_bucket : 'guest') as WatchdogErrorGroup['roleBucket'],
    roleLabel: typeof p.roleLabel === 'string' ? p.roleLabel : 'Khách vãng lai',
    severity: (typeof row.severity === 'string' ? row.severity : 'error') as WatchdogErrorGroup['severity'],
    status,
    count: Math.max(1, Number(row.hit_count || 1)),
    affectedActors,
    affectedUsersCount: affectedActors.length,
    plainTitle: typeof p.plainTitle === 'string' ? p.plainTitle : 'Phát sinh sự cố cần kiểm tra',
    plainReason: typeof p.plainReason === 'string' ? p.plainReason : 'Một thao tác gặp trục trặc tạm thời.',
    plainScreen: typeof p.plainScreen === 'string' ? p.plainScreen : 'Trang học LingoPro',
    screenPath: typeof p.screenPath === 'string' ? p.screenPath : '',
    endpoint: typeof p.endpoint === 'string' ? p.endpoint : '',
    method: typeof p.method === 'string' ? p.method : '',
    statusCode: Number(p.statusCode || 0),
    errorCode: typeof p.errorCode === 'string' ? p.errorCode : '',
    lastActionLabel: typeof p.lastActionLabel === 'string' ? p.lastActionLabel : '',
    lastActorLabel: typeof p.lastActorLabel === 'string' ? p.lastActorLabel : 'Khách chưa đăng nhập',
    deviceLabel: typeof p.deviceLabel === 'string' ? p.deviceLabel : '',
    sampleMessage: typeof p.sampleMessage === 'string' ? p.sampleMessage : '',
    sampleStack: typeof p.sampleStack === 'string' ? p.sampleStack : '',
    repairKind: (p.repairKind === 'run_patrol' || p.repairKind === 'prune_resolved') ? p.repairKind : '',
    repairLabel: typeof p.repairLabel === 'string' ? p.repairLabel : '',
    firstSeenAt: typeof p.firstSeenAt === 'string' ? p.firstSeenAt : row.created_at,
    lastSeenAt: row.last_seen_at || row.updated_at,
    mutedUntil: status === 'muted' ? mutedUntil : null,
    resolvedAt: typeof p.resolvedAt === 'string' ? p.resolvedAt : null,
  };
  group.aiPrompt = buildAiFixPrompt(group);
  return group;
}

function getAiKeyConfigSummary(): { totalSources: number; labels: string[] } {
  const labels: string[] = [];
  if (process.env.GEMINI_API_KEY?.trim()) labels.push('Gemini');
  if (process.env.GROQ_API_KEY?.trim()) labels.push('Groq');
  if (process.env.OPENROUTER_API_KEY?.trim()) labels.push('OpenRouter');
  if (process.env.OPENAI_API_KEY?.trim()) labels.push('OpenAI');
  return { totalSources: labels.length, labels };
}

function computeMeterStatus(pct: number): 'ok' | 'warn' | 'danger' {
  if (pct >= 80) return 'danger';
  if (pct >= 60) return 'warn';
  return 'ok';
}

function formatViNum(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString('vi-VN');
}

async function fetchVnuPulse(supabase: WatchdogSupabase, days = 7): Promise<WatchdogVnuPulse> {
  const sinceIso = new Date(Date.now() - days * DAY_MS).toISOString();
  const [eventsRes, assessmentsRes] = await Promise.all([
    supabase
      .from('feature_usage_events')
      .select('user_id, session_id, event_type, mode, path')
      .eq('feature', 'vnu_bac_3')
      .gte('created_at', sinceIso)
      .range(0, 2000),
    supabase
      .from('user_roadmap_assessments')
      .select('track, details')
      .gte('created_at', sinceIso)
      .range(0, 500),
  ]);

  const assessmentRows = Array.isArray(assessmentsRes.data)
    ? (assessmentsRes.data as Array<{
        track?: string | null;
        details?: { examType?: string | null } | null;
      }>)
    : [];
  const dbAssessments = assessmentRows.filter(
    (row) => row.track === 'vnu-bac-3' || row.details?.examType === 'vnu-bac-3',
  ).length;

  const rows = Array.isArray(eventsRes.data)
    ? (eventsRes.data as Array<{
        user_id: string | null;
        session_id: string;
        event_type: string;
        mode: string | null;
        path: string | null;
      }>)
    : [];

  let totalViews = 0;
  let catalogViews = 0;
  let practiceViews = 0;
  let examViews = 0;
  let starts = 0;
  let completes = 0;
  let explainClicks = 0;
  let writingEvalClicks = 0;
  const authUsers = new Set<string>();
  const guestSessions = new Set<string>();
  let guestEvents = 0;

  for (const r of rows) {
    if (r.user_id) {
      authUsers.add(r.user_id);
    } else if (r.session_id) {
      guestSessions.add(r.session_id);
      guestEvents += 1;
    }

    if (r.event_type === 'view') {
      totalViews += 1;
      const p = r.path || '';
      if (r.mode === 'practice' || p.startsWith('/vnu-bac-3/practice/')) practiceViews += 1;
      else if (r.mode === 'exam' || p.startsWith('/vnu-bac-3/exam/')) examViews += 1;
      else catalogViews += 1;
    } else if (r.event_type === 'start') {
      starts += 1;
    } else if (r.event_type === 'complete') {
      completes += 1;
    } else if (r.event_type === 'click') {
      if (r.mode === 'explain') explainClicks += 1;
      if (r.mode === 'writing_eval') writingEvalClicks += 1;
    }
  }

  const guestSharePct = rows.length > 0 ? Math.round((guestEvents / rows.length) * 1000) / 10 : 0;

  return {
    days,
    totalViews,
    catalogViews,
    practiceViews,
    examViews,
    starts,
    completes,
    explainClicks,
    writingEvalClicks,
    authUsers: authUsers.size,
    guestSessions: guestSessions.size,
    guestSharePct,
    dbAssessments,
  };
}

async function collectQuotaMeters(
  supabase: WatchdogSupabase,
  groupCount: number,
  vnuPulse: WatchdogVnuPulse,
): Promise<WatchdogQuotaMeter[]> {
  const since24h = new Date(Date.now() - DAY_MS).toISOString();
  const todayUtc = new Date().toISOString().slice(0, 10);

  // Wave 1 (6 lightweight counts — strictly <= 7 Nano-DB cap)
  const [profilesRes, wordsRes, srsRes, reviewEventsRes, dictRes, assessmentsRes] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('words').select('id', { count: 'estimated', head: true }),
    supabase.from('srs_progress').select('id', { count: 'estimated', head: true }),
    supabase.from('srs_review_events').select('id', { count: 'estimated', head: true }),
    supabase.from('global_dictionary').select('id', { count: 'estimated', head: true }),
    supabase.from('user_roadmap_assessments').select('id', { count: 'exact', head: true }),
  ]);

  // Wave 2 (2 lightweight queries)
  const [usage24hRes, aiUsageRes] = await Promise.all([
    supabase
      .from('feature_usage_events')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', since24h),
    supabase
      .from('ai_daily_usage')
      .select('count')
      .eq('usage_date', todayUtc)
      .range(0, 500),
  ]);

  const totalRows =
    (profilesRes.count ?? 0) +
    (wordsRes.count ?? 0) +
    (srsRes.count ?? 0) +
    (reviewEventsRes.count ?? 0) +
    (dictRes.count ?? 0) +
    (assessmentsRes.count ?? 0);
  const dbLimit = 250_000;
  const dbPct = Math.min(100, Math.round((totalRows / dbLimit) * 1000) / 10);
  const estimatedMb = Math.max(1, Math.round(((totalRows * 2.1) / 1024) * 10) / 10);

  const tracking24h = usage24hRes.count ?? 0;
  const trackingLimit = 5_000;
  const trackingPct = Math.min(100, Math.round((tracking24h / trackingLimit) * 1000) / 10);

  const aiRows = Array.isArray(aiUsageRes.data)
    ? (aiUsageRes.data as Array<{ count?: number }>)
    : [];
  const aiToday = aiRows.reduce((sum, r) => sum + Math.max(0, Number(r.count || 0)), 0);
  const aiInfo = getAiKeyConfigSummary();
  const aiLimit = Math.max(1000, aiInfo.totalSources * 1500);
  const aiPct = Math.min(100, Math.round((aiToday / aiLimit) * 1000) / 10);

  const wdPct = Math.min(100, Math.round((groupCount / WATCHDOG_MAX_GROUPS) * 1000) / 10);

  return [
    {
      key: 'db_capacity',
      label: 'Kho dữ liệu Supabase',
      used: totalRows,
      limit: dbLimit,
      percent: dbPct,
      status: computeMeterStatus(dbPct),
      usedLabel: `${formatViNum(totalRows)} bản ghi (~${estimatedMb} MB)`,
      limitLabel: '500 MB (~250.000 bản ghi)',
      detail: `Học viên: ${formatViNum(profilesRes.count ?? 0)} · Từ vựng: ~${formatViNum(wordsRes.count ?? 0)} · Ôn tập: ~${formatViNum(srsRes.count ?? 0)}`,
    },
    {
      key: 'tracking_24h',
      label: 'Tín hiệu học tập 24 giờ qua',
      used: tracking24h,
      limit: trackingLimit,
      percent: trackingPct,
      status: computeMeterStatus(trackingPct),
      usedLabel: `${formatViNum(tracking24h)} sự kiện`,
      limitLabel: '5.000 sự kiện / ngày (mức tham chiếu)',
      detail: `VNU Bậc 3 chiếm ${formatViNum(vnuPulse.totalViews)} lượt xem trong 7 ngày gần nhất (${vnuPulse.guestSharePct}% khách chưa đăng nhập)`,
    },
    {
      key: 'ai_daily',
      label: 'Lượt dùng Trợ lý AI hôm nay',
      used: aiToday,
      limit: aiLimit,
      percent: aiPct,
      status: computeMeterStatus(aiPct),
      usedLabel: `${formatViNum(aiToday)} lượt hôm nay`,
      limitLabel: `${formatViNum(aiLimit)} lượt / ngày`,
      detail:
        aiInfo.totalSources > 0
          ? `Đang bật ${aiInfo.totalSources} nguồn AI dự phòng (${aiInfo.labels.join(', ')})`
          : 'Chưa phát hiện khóa AI cấu hình trên máy chủ',
    },
    {
      key: 'watchdog_storage',
      label: 'Bộ nhớ Bảng Sức Khỏe Web',
      used: groupCount,
      limit: WATCHDOG_MAX_GROUPS,
      percent: wdPct,
      status: computeMeterStatus(wdPct),
      usedLabel: `${formatViNum(groupCount)} nhóm sự cố`,
      limitLabel: `${WATCHDOG_MAX_GROUPS} nhóm tối đa`,
      detail: `Tự động dọn các mục Đã xong cũ hơn ${WATCHDOG_RETENTION_DAYS} ngày khi quét kiểm tra`,
    },
  ];
}

function buildQuickInfraLights(params: {
  dbOk: boolean;
  dbMs: number;
  vnuPulse: WatchdogVnuPulse;
  pageProbeLight?: WatchdogInfraLight;
}): WatchdogInfraLight[] {
  const aiInfo = getAiKeyConfigSummary();
  const hasRedis = Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim());
  const hasVnuSecret = Boolean(
    process.env.VNU_B3_SECRET_KEY?.trim() || process.env.AUTH_SESSION_ENCRYPTION_KEY?.trim(),
  );

  const publicLight: WatchdogInfraLight = params.pageProbeLight ?? {
    key: 'public_pages',
    label: WATCHDOG_INFRA_LABELS.public_pages,
    status: 'ok',
    summary: 'Bấm "Quét kiểm tra ngay" để kiểm tốc độ mở từng trang chính & phòng thi.',
  };

  const dbLight: WatchdogInfraLight = {
    key: 'database',
    label: WATCHDOG_INFRA_LABELS.database,
    status: params.dbOk ? (params.dbMs > 2000 ? 'degraded' : 'ok') : 'down',
    summary: !params.dbOk
      ? 'Không phản hồi — cần kiểm tra ngay'
      : params.dbMs > 2000
        ? `Phản hồi chậm (${formatViNum(params.dbMs)} ms — vượt ngưỡng 2.000 ms)`
        : `Phản hồi tốt (${formatViNum(params.dbMs)} ms)`,
  };

  const trackingLight: WatchdogInfraLight = {
    key: 'tracking_funnel',
    label: WATCHDOG_INFRA_LABELS.tracking_funnel,
    status: params.vnuPulse.totalViews >= 0 ? 'ok' : 'degraded',
    summary: `7 ngày qua ghi nhận ${formatViNum(params.vnuPulse.totalViews)} lượt xem VNU · ${params.vnuPulse.starts} bắt đầu · ${params.vnuPulse.completes} hoàn thành`,
  };

  const aiReady = aiInfo.totalSources > 0 && hasVnuSecret;
  const aiLight: WatchdogInfraLight = {
    key: 'ai_and_security',
    label: WATCHDOG_INFRA_LABELS.ai_and_security,
    status: aiReady && hasRedis ? 'ok' : aiReady ? 'degraded' : 'degraded',
    summary: aiReady
      ? `${aiInfo.totalSources} nguồn AI sẵn sàng · khóa phòng thi an toàn${hasRedis ? ' · chống nghẽn bật' : ' · chưa gắn Redis'}`
      : 'Thiếu một số cấu hình AI hoặc khóa bảo vệ phòng thi',
  };

  return [publicLight, dbLight, trackingLight, aiLight];
}

export async function recordWatchdogEventServer(
  supabase: WatchdogSupabase,
  input: WatchdogEventInput,
): Promise<{ ok: boolean; tableReady: boolean; fingerprint: string }> {
  const translated = translateToPlainVietnamese(input);
  const fingerprint = computeFingerprint(input);
  const id = `WD_ERR_${fingerprint}`;
  const nowIso = new Date().toISOString();

  const { data: existingData, error: existingErr } = await supabase
    .from('watchdog_records')
    .select('id, hit_count, status, payload')
    .eq('id', id)
    .maybeSingle();

  if (isMissingTableError(existingErr)) {
    return { ok: false, tableReady: false, fingerprint };
  }
  if (existingErr) {
    return { ok: false, tableReady: true, fingerprint };
  }

  const actorToken = input.actorId ? `u:${input.actorId.slice(0, 12)}` : 'guest';
  const prevPayload = (existingData?.payload ?? {}) as Record<string, unknown>;
  const prevActors = Array.isArray(prevPayload.affectedActors)
    ? prevPayload.affectedActors.filter((x): x is string => typeof x === 'string')
    : [];
  const nextActors = prevActors.includes(actorToken)
    ? prevActors
    : [...prevActors, actorToken].slice(-30);

  const nextStatus: 'open' | 'muted' | 'resolved' =
    existingData?.status === 'muted' &&
    typeof prevPayload.mutedUntil === 'string' &&
    Date.parse(prevPayload.mutedUntil) > Date.now()
      ? 'muted'
      : 'open';

  const nextCount = existingData ? Number(existingData.hit_count || 1) + 1 : 1;
  const nextPayload: Record<string, unknown> = {
    kind: String(input.kind || 'client_error').toLowerCase(),
    roleLabel: translated.roleLabel,
    plainTitle: translated.plainTitle,
    plainReason: translated.plainReason,
    plainScreen: translated.plainScreen,
    screenPath: String(input.screenPath || '').slice(0, 140),
    endpoint: normalizeWatchdogEndpoint(input.endpoint || ''),
    method: String(input.method || '').toUpperCase().slice(0, 12),
    statusCode: Number(input.statusCode || 0),
    errorCode: String(input.errorCode || '').slice(0, 64),
    lastActionLabel: String(input.lastActionLabel || '').slice(0, 64),
    lastActorLabel: input.actorLabel
      ? String(input.actorLabel).slice(0, 64)
      : input.actorId
        ? `${translated.roleLabel} đã đăng nhập`
        : 'Khách chưa đăng nhập',
    deviceLabel: translated.deviceLabel,
    sampleMessage: redactWatchdogDiagnostics(input.rawMessage || '', 400),
    sampleStack: redactWatchdogDiagnostics(input.stack || '', 700),
    repairKind: translated.repairKind,
    repairLabel: translated.repairLabel,
    affectedActors: nextActors,
    firstSeenAt: typeof prevPayload.firstSeenAt === 'string' ? prevPayload.firstSeenAt : nowIso,
    mutedUntil: nextStatus === 'muted' ? prevPayload.mutedUntil : null,
    resolvedAt: null,
  };

  const { error: upsertErr } = await supabase
    .from('watchdog_records')
    .upsert(
      {
        id,
        record_type: 'error_group',
        fingerprint,
        role_bucket: translated.roleBucket,
        severity: translated.severity,
        status: nextStatus,
        hit_count: nextCount,
        payload: nextPayload,
        last_seen_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'id' },
    );

  if (isMissingTableError(upsertErr)) {
    return { ok: false, tableReady: false, fingerprint };
  }
  return { ok: !upsertErr, tableReady: true, fingerprint };
}

const OVERVIEW_CACHE_TTL_MS = 2 * 60 * 1000;
const OVERVIEW_CACHE_STALE_MS = 30 * 60 * 1000;

let cachedOverviewEntry: { data: WatchdogOverviewPayload; updatedAt: number } | null = null;
let inFlightOverview: Promise<WatchdogOverviewPayload> | null = null;

export function seedWatchdogOverviewCache(payload: WatchdogOverviewPayload): void {
  cachedOverviewEntry = { data: { ...payload, cached: false, stale: false }, updatedAt: Date.now() };
}

export function invalidateWatchdogOverviewCache(): void {
  cachedOverviewEntry = null;
}

export async function getWatchdogOverviewCachedServer(
  supabase: WatchdogSupabase,
  options: { forceRefresh?: boolean } = {},
): Promise<WatchdogOverviewPayload> {
  const now = Date.now();
  if (!options.forceRefresh && cachedOverviewEntry) {
    const age = now - cachedOverviewEntry.updatedAt;
    if (age < OVERVIEW_CACHE_TTL_MS) {
      return { ...cachedOverviewEntry.data, cached: true, stale: false };
    }
    if (age < OVERVIEW_CACHE_STALE_MS) {
      if (!inFlightOverview) {
        inFlightOverview = loadWatchdogOverviewServer(supabase)
          .then((payload) => {
            seedWatchdogOverviewCache(payload);
            return payload;
          })
          .finally(() => {
            inFlightOverview = null;
          });
        void inFlightOverview.catch(() => {});
      }
      return { ...cachedOverviewEntry.data, cached: true, stale: true };
    }
  }

  if (!inFlightOverview) {
    inFlightOverview = loadWatchdogOverviewServer(supabase)
      .then((payload) => {
        seedWatchdogOverviewCache(payload);
        return payload;
      })
      .finally(() => {
        inFlightOverview = null;
      });
  }

  try {
    const fresh = await inFlightOverview;
    return { ...fresh, cached: false, stale: false };
  } catch (err) {
    if (cachedOverviewEntry) {
      return { ...cachedOverviewEntry.data, cached: true, stale: true };
    }
    throw err;
  }
}

async function resolveSyntheticGroupsBatch(
  supabase: WatchdogSupabase,
  explicitFingerprints: readonly string[],
): Promise<void> {
  if (explicitFingerprints.length === 0) return;
  const ids = explicitFingerprints.map(
    (fpKey) => `WD_ERR_${createHash('sha256').update(fpKey).digest('hex').slice(0, 16)}`,
  );
  const { data } = await supabase
    .from('watchdog_records')
    .select('id, status')
    .in('id', ids)
    .neq('status', 'resolved');

  const openIds = Array.isArray(data)
    ? (data as Array<{ id: string }>).map((r) => r.id).filter(Boolean)
    : [];
  if (openIds.length === 0) return;

  const nowIso = new Date().toISOString();
  await supabase
    .from('watchdog_records')
    .update({ status: 'resolved', updated_at: nowIso })
    .in('id', openIds);
}

export async function runWatchdogPatrolServer(
  supabase: WatchdogSupabase,
  options: { probeOrigin?: string } = {},
): Promise<WatchdogOverviewPayload> {
  const nowIso = new Date().toISOString();
  const probeOrigin = (options.probeOrigin || 'https://lingopro.online').replace(/\/+$/, '');

  const probeRoutes = [
    { path: '/api/health', label: 'Cổng kiểm tra sức khỏe' },
    { path: '/', label: 'Trang chủ' },
    { path: '/vnu-bac-3', label: 'Danh mục đề VNU Bậc 3' },
    { path: '/toeic', label: 'Trang luyện thi TOEIC' },
    { path: '/vstep', label: 'Danh mục đề VSTEP' },
    { path: '/api/vnu-bac-3/test?id=ulis-sample-test-01', label: 'Dữ liệu đề thi mẫu VNU Bậc 3' },
  ];

  // Probe all 6 routes concurrently (~5x faster than sequential loop)
  const probeResults = await Promise.all(
    probeRoutes.map(async (route) => {
      const t0 = Date.now();
      let status = 0;
      let errMsg = '';
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(`${probeOrigin}${route.path}`, {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              'User-Agent': 'LingoPro-Watchdog-Patrol/1.0',
              'X-LingoPro-Watchdog-Probe': '1',
            },
          });
          status = res.status;
          try {
            await res.body?.cancel();
          } catch {
            /* ignore */
          }
        } finally {
          clearTimeout(timeout);
        }
      } catch (err) {
        errMsg = err instanceof Error ? err.message : 'PROBE_TIMEOUT';
      }
      const elapsedMs = Math.max(1, Date.now() - t0);
      const healthy = status >= 200 && status < 400;
      return { route, status, errMsg, elapsedMs, healthy, fpKey: `patrol|probe_down|${route.path}` };
    }),
  );

  const okCount = probeResults.filter((r) => r.healthy).length;
  const totalMs = probeResults.reduce((sum, r) => sum + r.elapsedMs, 0);
  const downResults = probeResults.filter((r) => !r.healthy);
  const healthyFps = probeResults.filter((r) => r.healthy).map((r) => r.fpKey);
  const downLabels = downResults.map((r) => r.route.label);

  // Check DB latency + VNU pulse + group rows + batch resolve healthy synthetic groups concurrently
  const dbT0 = Date.now();
  const [dbPing, vnuPulse, groupRowsRes] = await Promise.all([
    supabase.from('profiles').select('id').limit(1),
    fetchVnuPulse(supabase, 7),
    supabase
      .from('watchdog_records')
      .select('id')
      .eq('record_type', 'error_group')
      .range(0, WATCHDOG_MAX_GROUPS),
    resolveSyntheticGroupsBatch(supabase, healthyFps).catch(() => {}),
    ...downResults.map((r) =>
      recordWatchdogEventServer(supabase, {
        explicitFingerprint: r.fpKey,
        kind: 'probe_down',
        role: 'guest',
        screenPath: r.route.path,
        screenLabel: r.route.label,
        endpoint: r.route.path,
        statusCode: r.status || 503,
        errorCode: r.errMsg || `HTTP_${r.status || 0}`,
        rawMessage: r.errMsg || `Route ${r.route.path} returned status ${r.status}`,
      }).catch(() => {}),
    ),
  ]);
  const dbMs = Math.max(1, Date.now() - dbT0);
  const dbOk = !dbPing.error;

  const avgMs = Math.round(totalMs / probeRoutes.length);
  const pageProbeLight: WatchdogInfraLight = {
    key: 'public_pages',
    label: WATCHDOG_INFRA_LABELS.public_pages,
    status: downLabels.length > 0 ? 'down' : 'ok',
    summary:
      downLabels.length > 0
        ? `Đang trục trặc ở: ${downLabels.join(', ')}`
        : `${okCount}/${probeRoutes.length} trang & dữ liệu mẫu mở bình thường (${avgMs} ms)`,
  };

  const tableReady = !isMissingTableError(groupRowsRes.error);
  const groupCount = tableReady && Array.isArray(groupRowsRes.data) ? groupRowsRes.data.length : 0;

  if (tableReady) {
    // Auto-prune resolved entries older than 30 days
    const pruneBefore = new Date(Date.now() - WATCHDOG_RETENTION_DAYS * DAY_MS).toISOString();
    await supabase
      .from('watchdog_records')
      .delete()
      .eq('record_type', 'error_group')
      .eq('status', 'resolved')
      .lt('last_seen_at', pruneBefore);

    // Enforce WATCHDOG_MAX_GROUPS cap by pruning oldest resolved/muted groups beyond cap
    if (groupCount > WATCHDOG_MAX_GROUPS) {
      const overflow = groupCount - WATCHDOG_MAX_GROUPS;
      const { data: oldRows } = await supabase
        .from('watchdog_records')
        .select('id')
        .eq('record_type', 'error_group')
        .in('status', ['resolved', 'muted'])
        .order('last_seen_at', { ascending: true })
        .range(0, overflow - 1);
      const idsToDelete = Array.isArray(oldRows)
        ? (oldRows as Array<{ id: string }>).map((r) => r.id).filter(Boolean)
        : [];
      if (idsToDelete.length > 0) {
        await supabase
          .from('watchdog_records')
          .delete()
          .in('id', idsToDelete);
      }
    }
  }

  const quotaMeters = await collectQuotaMeters(supabase, groupCount, vnuPulse);
  const infraLights = buildQuickInfraLights({ dbOk, dbMs, vnuPulse, pageProbeLight });

  if (tableReady) {
    const healthyQuotaFps: string[] = [];
    const quotaAlertTasks: Promise<unknown>[] = [];
    for (const meter of quotaMeters) {
      const fpKey = `patrol|quota_high|${meter.key}`;
      if (meter.percent >= 80) {
        quotaAlertTasks.push(
          recordWatchdogEventServer(supabase, {
            explicitFingerprint: fpKey,
            kind: 'quota_high',
            role: 'admin',
            severity: meter.percent >= 95 ? 'critical' : 'error',
            screenPath: '/admin/health',
            endpoint: `quota/${meter.key}`,
            errorCode: `QUOTA_${meter.key.toUpperCase()}_HIGH`,
            rawMessage: `${meter.label}: ${meter.usedLabel} / ${meter.limitLabel} (${meter.percent}%)`,
            overridePlainTitle: `Hạn mức "${meter.label}" đã dùng tới ${meter.percent}%`,
            overridePlainReason: `Đang ở mức ${meter.usedLabel} trên trần ${meter.limitLabel}. Nên dọn bớt hoặc nâng cấp sớm.`,
          }).catch(() => {}),
        );
      } else {
        healthyQuotaFps.push(fpKey);
      }
    }

    const snapshot: PatrolSnapshotPayload = {
      lastPatrolAt: nowIso,
      infraLights,
      quotaMeters,
    };

    await Promise.all([
      resolveSyntheticGroupsBatch(supabase, healthyQuotaFps).catch(() => {}),
      ...quotaAlertTasks,
      supabase.from('watchdog_records').upsert(
        {
          id: PATROL_SNAPSHOT_ID,
          record_type: 'patrol_snapshot',
          fingerprint: 'patrol_snapshot',
          status: 'open',
          hit_count: 1,
          payload: snapshot as unknown as Record<string, unknown>,
          last_seen_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: 'id' },
      ),
    ]);
  }

  const overview = await loadWatchdogOverviewServer(supabase, {
    fallbackSnapshot: { lastPatrolAt: nowIso, infraLights, quotaMeters },
    preloadedVnuPulse: vnuPulse,
  });
  seedWatchdogOverviewCache(overview);
  return overview;
}

export async function loadWatchdogOverviewServer(
  supabase: WatchdogSupabase,
  options: {
    fallbackSnapshot?: PatrolSnapshotPayload;
    preloadedVnuPulse?: WatchdogVnuPulse;
  } = {},
): Promise<WatchdogOverviewPayload> {
  const nowMs = Date.now();
  const dbT0 = Date.now();

  const [recordsRes, vnuPulse] = await Promise.all([
    supabase
      .from('watchdog_records')
      .select('id, record_type, fingerprint, role_bucket, severity, status, hit_count, payload, last_seen_at, created_at, updated_at')
      .order('last_seen_at', { ascending: false })
      .range(0, WATCHDOG_MAX_GROUPS + 5),
    options.preloadedVnuPulse ? Promise.resolve(options.preloadedVnuPulse) : fetchVnuPulse(supabase, 7),
  ]);
  const dbMs = Math.max(1, Date.now() - dbT0);
  const tableReady = !isMissingTableError(recordsRes.error);
  const dbOk = !recordsRes.error || !tableReady;

  const rows = tableReady && Array.isArray(recordsRes.data)
    ? (recordsRes.data as WatchdogRecordRow[])
    : [];

  const snapshotRow = rows.find((r) => r.id === PATROL_SNAPSHOT_ID);
  const storedSnapshot = snapshotRow?.payload as unknown as PatrolSnapshotPayload | undefined;
  const groupRows = rows.filter((r) => r.record_type === 'error_group');
  const groups = groupRows.map((r) => rowToGroup(r, nowMs));

  const activeSnapshot = options.fallbackSnapshot ?? storedSnapshot;
  const quotaMeters =
    activeSnapshot?.quotaMeters && activeSnapshot.quotaMeters.length > 0
      ? activeSnapshot.quotaMeters
      : await collectQuotaMeters(supabase, groups.length, vnuPulse);

  const storedPageLight = activeSnapshot?.infraLights?.find((l) => l.key === 'public_pages');
  const infraLights =
    activeSnapshot?.infraLights && activeSnapshot.infraLights.length === 4
      ? activeSnapshot.infraLights
      : buildQuickInfraLights({ dbOk, dbMs, vnuPulse, pageProbeLight: storedPageLight });

  const roleLights: WatchdogRoleLight[] = WATCHDOG_ROLES.map((r) => {
    const openForRole = groups.filter((g) => g.roleBucket === r.key && g.status === 'open');
    const actionableCount = openForRole.filter((g) => g.severity === 'critical' || g.severity === 'error').length;
    const warningCount = openForRole.filter((g) => g.severity === 'warning').length;
    return {
      key: r.key,
      label: r.label,
      actionableCount,
      warningCount,
      status: actionableCount > 0 ? 'err' : warningCount > 0 ? 'warn' : 'ok',
    };
  });

  const openCriticalAndError = groups.filter(
    (g) => g.status === 'open' && (g.severity === 'critical' || g.severity === 'error'),
  ).length;
  const openWarning = groups.filter((g) => g.status === 'open' && g.severity === 'warning').length;
  const resolvedOrMuted = groups.filter((g) => g.status === 'resolved' || g.status === 'muted').length;
  const anyInfraDown = infraLights.some((l) => l.status === 'down');

  const overallStatus: 'ok' | 'warn' | 'err' =
    openCriticalAndError > 0 || anyInfraDown
      ? 'err'
      : openWarning > 0 || infraLights.some((l) => l.status === 'degraded')
        ? 'warn'
        : 'ok';

  return {
    success: true,
    generatedAt: new Date(nowMs).toISOString(),
    lastPatrolAt: activeSnapshot?.lastPatrolAt ?? null,
    tableReady,
    overallStatus,
    counts: {
      openCriticalAndError,
      openWarning,
      resolvedOrMuted,
      totalGroups: groups.length,
    },
    roleLights,
    infraLights,
    quotaMeters,
    vnuPulse,
    groups,
    systemLimits: WATCHDOG_SYSTEM_LIMITS,
  };
}

export async function applyWatchdogActionServer(
  supabase: WatchdogSupabase,
  action: 'resolve' | 'mute' | 'reopen' | 'repair',
  fingerprint: string,
  probeOrigin?: string,
): Promise<{ ok: boolean; tableReady: boolean; message: string }> {
  const cleanFp = fingerprint.replace(/[^a-f0-9]/gi, '').slice(0, 16);
  if (!cleanFp) {
    return { ok: false, tableReady: true, message: 'Mã nhóm lỗi không hợp lệ.' };
  }
  const id = `WD_ERR_${cleanFp}`;
  const { data: row, error } = await supabase
    .from('watchdog_records')
    .select('id, status, payload')
    .eq('id', id)
    .maybeSingle();

  if (isMissingTableError(error)) {
    return { ok: false, tableReady: false, message: 'Bảng dữ liệu Sức khỏe Web chưa sẵn sàng.' };
  }
  if (!row) {
    return { ok: false, tableReady: true, message: 'Không tìm thấy thẻ sự cố này.' };
  }

  const nowIso = new Date().toISOString();
  const prevPayload = (row.payload ?? {}) as Record<string, unknown>;

  if (action === 'resolve') {
    await supabase
      .from('watchdog_records')
      .update({
        status: 'resolved',
        payload: { ...prevPayload, resolvedAt: nowIso, mutedUntil: null },
        updated_at: nowIso,
      })
      .eq('id', id);
    return { ok: true, tableReady: true, message: 'Đã đánh dấu sự cố là Đã xong.' };
  }

  if (action === 'mute') {
    const mutedUntil = new Date(Date.now() + WATCHDOG_MUTE_HOURS * 60 * 60 * 1000).toISOString();
    await supabase
      .from('watchdog_records')
      .update({
        status: 'muted',
        payload: { ...prevPayload, mutedUntil },
        updated_at: nowIso,
      })
      .eq('id', id);
    return { ok: true, tableReady: true, message: `Đã tạm ẩn sự cố trong ${WATCHDOG_MUTE_HOURS} giờ.` };
  }

  if (action === 'reopen') {
    await supabase
      .from('watchdog_records')
      .update({
        status: 'open',
        payload: { ...prevPayload, mutedUntil: null, resolvedAt: null },
        updated_at: nowIso,
      })
      .eq('id', id);
    return { ok: true, tableReady: true, message: 'Đã mở lại theo dõi sự cố này.' };
  }

  // action === 'repair'
  const repairKind = prevPayload.repairKind;
  if (repairKind === 'prune_resolved') {
    const pruneBefore = new Date(Date.now() - WATCHDOG_RETENTION_DAYS * DAY_MS).toISOString();
    await supabase
      .from('watchdog_records')
      .delete()
      .eq('record_type', 'error_group')
      .eq('status', 'resolved')
      .lt('last_seen_at', pruneBefore);
    return { ok: true, tableReady: true, message: 'Đã dọn các mục cũ đã hoàn tất quá 30 ngày.' };
  }

  await runWatchdogPatrolServer(supabase, { probeOrigin });
  return { ok: true, tableReady: true, message: 'Đã chạy kiểm tra lại toàn bộ trang chính.' };
}
