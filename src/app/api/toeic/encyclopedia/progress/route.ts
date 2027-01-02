import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';
import { createServiceClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

export type ToeicLearningTrack = 'lr_only' | 'four_skills';
export type ToeicTargetBand = '350' | '450' | '600' | '730' | '860' | '990';

export interface ToeicPlacementCloudSummary {
  takenAt: string;
  mode: 'lr' | 'reading_only';
  estimatedTotal: number;
  rangeMin: number;
  rangeMax: number;
  estimatedListening: number;
  estimatedReading: number;
  cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  route: 'foundation' | 'intermediate' | 'advanced';
  recommendedBand: ToeicTargetBand;
  weakAreas: string[];
  dailyMinutes: number;
  questionsCount: number;
  skippedCount: number;
  recentQuestionIds?: string[];
}

export interface EncyclopediaCloudProgress {
  updatedAt: string;
  completedChapters: string[];
  answers: Record<string, string>;
  vocabSrs: Record<string, 'known' | 'review'>;
  vocabStars: string[];
  speakingCompletedDays?: number[];
  vocabDueAt?: Record<string, number>;
  vocabStage?: Record<string, number>;
  completedLessons?: string[];
  passedCheckpoints?: string[];
  learningTrack?: ToeicLearningTrack;
  targetBand?: ToeicTargetBand;
  placement?: ToeicPlacementCloudSummary;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
};

const VALID_TARGET_BANDS = new Set<string>(['350', '450', '600', '730', '860', '990']);
const writeBurstMap = new Map<string, { count: number; resetAt: number }>();

function checkUserWriteBurst(userId: string): boolean {
  const now = Date.now();
  const entry = writeBurstMap.get(userId);
  if (!entry || now >= entry.resetAt) {
    if (writeBurstMap.size >= 3000) {
      const firstKey = writeBurstMap.keys().next().value;
      if (firstKey !== undefined) writeBurstMap.delete(firstKey);
    }
    writeBurstMap.set(userId, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 30;
}

function getUpstashConfig(): { endpoint: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !/^https:\/\/[A-Za-z0-9-]+\.upstash\.io\/?$/.test(url) || !token) {
    return null;
  }
  return { endpoint: url.replace(/\/$/, ''), token };
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code || '');
  const msg = String((err as { message?: unknown }).message || '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /relation .* does not exist/i.test(msg) ||
    /could not find the table/i.test(msg)
  );
}

function sanitizeProgressPayload(raw: unknown): EncyclopediaCloudProgress | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const completedChapters: string[] = [];
  if (Array.isArray(obj.completedChapters)) {
    for (const item of obj.completedChapters.slice(0, 60)) {
      if (typeof item === 'string' && /^ch(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(item)) {
        completedChapters.push(item);
      }
    }
  }

  const answers: Record<string, string> = {};
  if (obj.answers && typeof obj.answers === 'object') {
    const entries = Object.entries(obj.answers as Record<string, unknown>).slice(0, 600);
    for (const [k, v] of entries) {
      if (
        typeof k === 'string' &&
        k.length <= 24 &&
        typeof v === 'string' &&
        /^[ABCD]$/.test(v)
      ) {
        answers[k] = v;
      }
    }
  }

  const vocabSrs: Record<string, 'known' | 'review'> = {};
  if (obj.vocabSrs && typeof obj.vocabSrs === 'object') {
    const entries = Object.entries(obj.vocabSrs as Record<string, unknown>).slice(0, 1600);
    for (const [k, v] of entries) {
      if (
        typeof k === 'string' &&
        k.length <= 24 &&
        (v === 'known' || v === 'review')
      ) {
        vocabSrs[k] = v;
      }
    }
  }

  const vocabStars: string[] = [];
  if (Array.isArray(obj.vocabStars)) {
    for (const item of obj.vocabStars.slice(0, 1600)) {
      if (typeof item === 'string' && item.length > 0 && item.length <= 24) {
        vocabStars.push(item);
      }
    }
  }

  const speakingCompletedDays: number[] = [];
  if (Array.isArray(obj.speakingCompletedDays)) {
    for (const item of obj.speakingCompletedDays.slice(0, 35)) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 30) {
        speakingCompletedDays.push(item);
      }
    }
  }

  const vocabDueAt: Record<string, number> = {};
  if (obj.vocabDueAt && typeof obj.vocabDueAt === 'object') {
    const entries = Object.entries(obj.vocabDueAt as Record<string, unknown>).slice(0, 1600);
    for (const [k, v] of entries) {
      if (
        typeof k === 'string' &&
        k.length <= 24 &&
        typeof v === 'number' &&
        Number.isFinite(v) &&
        v > 1_600_000_000_000 &&
        v < 4_200_000_000_000
      ) {
        vocabDueAt[k] = Math.round(v);
      }
    }
  }

  const vocabStage: Record<string, number> = {};
  if (obj.vocabStage && typeof obj.vocabStage === 'object') {
    const entries = Object.entries(obj.vocabStage as Record<string, unknown>).slice(0, 1600);
    for (const [k, v] of entries) {
      if (
        typeof k === 'string' &&
        k.length <= 24 &&
        typeof v === 'number' &&
        Number.isInteger(v) &&
        v >= 0 &&
        v <= 6
      ) {
        vocabStage[k] = v;
      }
    }
  }

  const completedLessons: string[] = [];
  if (Array.isArray(obj.completedLessons)) {
    for (const item of obj.completedLessons.slice(0, 80)) {
      if (typeof item === 'string' && /^[a-z0-9-]+$/.test(item)) {
        completedLessons.push(item);
      }
    }
  }

  const passedCheckpoints: string[] = [];
  if (Array.isArray(obj.passedCheckpoints)) {
    for (const item of obj.passedCheckpoints.slice(0, 250)) {
      if (typeof item === 'string' && /^[a-zA-Z0-9_-]+$/.test(item)) {
        passedCheckpoints.push(item);
      }
    }
  }

  const learningTrack: ToeicLearningTrack | undefined =
    obj.learningTrack === 'lr_only' || obj.learningTrack === 'four_skills'
      ? obj.learningTrack
      : undefined;

  const targetBand: ToeicTargetBand | undefined =
    typeof obj.targetBand === 'string' && VALID_TARGET_BANDS.has(obj.targetBand)
      ? (obj.targetBand as ToeicTargetBand)
      : undefined;

  let placement: ToeicPlacementCloudSummary | undefined;
  if (obj.placement && typeof obj.placement === 'object') {
    const p = obj.placement as Record<string, unknown>;
    const validCefr = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);
    const validRoute = new Set(['foundation', 'intermediate', 'advanced']);
    if (
      typeof p.takenAt === 'string' &&
      !Number.isNaN(Date.parse(p.takenAt)) &&
      (p.mode === 'lr' || p.mode === 'reading_only') &&
      typeof p.estimatedTotal === 'number' &&
      Number.isFinite(p.estimatedTotal) &&
      typeof p.cefr === 'string' &&
      validCefr.has(p.cefr) &&
      typeof p.route === 'string' &&
      validRoute.has(p.route) &&
      typeof p.recommendedBand === 'string' &&
      VALID_TARGET_BANDS.has(p.recommendedBand)
    ) {
      const clampInt = (val: unknown, min: number, max: number, fb: number) =>
        typeof val === 'number' && Number.isFinite(val)
          ? Math.max(min, Math.min(max, Math.round(val)))
          : fb;
      const total = clampInt(p.estimatedTotal, 10, 990, 350);
      placement = {
        takenAt: new Date(Date.parse(p.takenAt)).toISOString(),
        mode: p.mode,
        estimatedTotal: total,
        rangeMin: clampInt(p.rangeMin, 10, 990, Math.max(10, total - 40)),
        rangeMax: clampInt(p.rangeMax, 10, 990, Math.min(990, total + 40)),
        estimatedListening: clampInt(p.estimatedListening, 0, 495, 0),
        estimatedReading: clampInt(p.estimatedReading, 5, 495, 175),
        cefr: p.cefr as ToeicPlacementCloudSummary['cefr'],
        route: p.route as ToeicPlacementCloudSummary['route'],
        recommendedBand: p.recommendedBand as ToeicTargetBand,
        weakAreas: Array.isArray(p.weakAreas)
          ? p.weakAreas
              .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 40)
              .slice(0, 5)
          : [],
        dailyMinutes:
          p.dailyMinutes === 15 || p.dailyMinutes === 30 || p.dailyMinutes === 45
            ? p.dailyMinutes
            : 30,
        questionsCount: clampInt(p.questionsCount, 1, 60, 26),
        skippedCount: clampInt(p.skippedCount, 0, 60, 0),
        ...(Array.isArray(p.recentQuestionIds)
          ? {
              recentQuestionIds: p.recentQuestionIds
                .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80)
                .slice(-60),
            }
          : {}),
      };
    }
  }

  const parsedUpdatedAt =
    typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? new Date(Date.parse(obj.updatedAt)).toISOString()
      : new Date().toISOString();

  return {
    updatedAt: parsedUpdatedAt,
    completedChapters: Array.from(new Set(completedChapters)),
    answers,
    vocabSrs,
    vocabStars: Array.from(new Set(vocabStars)),
    speakingCompletedDays: Array.from(new Set(speakingCompletedDays)).sort((a, b) => a - b),
    vocabDueAt,
    vocabStage,
    completedLessons: Array.from(new Set(completedLessons)),
    passedCheckpoints: Array.from(new Set(passedCheckpoints)),
    ...(learningTrack ? { learningTrack } : {}),
    ...(targetBand ? { targetBand } : {}),
    ...(placement ? { placement } : {}),
  };
}

async function readUpstashProgress(userId: string): Promise<{ ok: boolean; data: EncyclopediaCloudProgress | null }> {
  const cfg = getUpstashConfig();
  if (!cfg) return { ok: false, data: null };

  const redisKey = `toeic:enc:prog:v1:${userId}`;
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', redisKey]),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) return { ok: false, data: null };
    const body = (await res.json()) as { result?: unknown };
    let parsed: EncyclopediaCloudProgress | null = null;
    if (typeof body?.result === 'string' && body.result.length > 2) {
      try {
        parsed = sanitizeProgressPayload(JSON.parse(body.result));
      } catch {
        parsed = null;
      }
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, data: null };
  }
}

async function writeUpstashProgress(userId: string, sanitized: EncyclopediaCloudProgress): Promise<boolean> {
  const cfg = getUpstashConfig();
  if (!cfg) return false;

  const redisKey = `toeic:enc:prog:v1:${userId}`;
  try {
    const res = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', redisKey, JSON.stringify(sanitized), 'EX', '31536000']),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser(req, { allowShortCache: true });
    if (!auth) {
      return NextResponse.json(
        { success: true, guest: true, data: null },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Primary: Supabase PostgreSQL
    try {
      const supabase = createServiceClient();
      const { data: row, error } = await supabase
        .from('user_toeic_study_progress')
        .select('progress_json, updated_at')
        .eq('user_id', auth.userId)
        .maybeSingle();

      if (!error) {
        if (row?.progress_json) {
          const parsed = sanitizeProgressPayload(row.progress_json);
          if (parsed && row.updated_at && !Number.isNaN(Date.parse(String(row.updated_at)))) {
            parsed.updatedAt = new Date(Date.parse(String(row.updated_at))).toISOString();
          }
          return NextResponse.json(
            { success: true, guest: false, synced: true, storage: 'postgres', data: parsed },
            { headers: NO_STORE_HEADERS }
          );
        }
        // No row yet in Postgres — check Upstash fallback for legacy data
        const legacy = await readUpstashProgress(auth.userId);
        return NextResponse.json(
          {
            success: true,
            guest: false,
            synced: true,
            storage: legacy.data ? 'upstash' : 'postgres',
            data: legacy.data,
          },
          { headers: NO_STORE_HEADERS }
        );
      }

      if (!isMissingTableError(error)) {
        // Non-missing-table DB error: gracefully fall back to Upstash
      }
    } catch {
      // Connection / env error: gracefully fall back to Upstash
    }

    const fallback = await readUpstashProgress(auth.userId);
    return NextResponse.json(
      {
        success: true,
        guest: false,
        synced: fallback.ok,
        storage: fallback.ok ? 'upstash' : 'none',
        data: fallback.data,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const sessionFailure = sessionErrorResponse(err);
    if (sessionFailure) return sessionFailure;
    return NextResponse.json(
      { success: true, guest: true, synced: false, data: null },
      { headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  try {
    // SECURITY: Never use allowShortCache on mutating PUT routes (AGENTS.md)
    const auth = await getAuthUser(req);
    if (!auth) {
      return NextResponse.json(
        { success: true, guest: true, synced: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (!checkUserWriteBurst(auth.userId)) {
      return NextResponse.json(
        { success: false, error: 'Tần suất đồng bộ quá nhanh, vui lòng thử lại sau giây lát' },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }

    const rawText = await req.text();
    if (rawText.length > 96_000) {
      return NextResponse.json(
        { success: false, error: 'Payload too large' },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const sanitized = sanitizeProgressPayload(rawJson);
    if (!sanitized) {
      return NextResponse.json(
        { success: false, error: 'Invalid progress schema' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Stamp authoritative server time on persist
    sanitized.updatedAt = new Date().toISOString();

    let postgresOk = false;
    try {
      const supabase = createServiceClient();
      const { error } = await supabase
        .from('user_toeic_study_progress')
        .upsert(
          {
            user_id: auth.userId,
            progress_json: sanitized,
            updated_at: sanitized.updatedAt,
          },
          { onConflict: 'user_id' }
        );
      if (!error) {
        postgresOk = true;
      } else if (!isMissingTableError(error)) {
        postgresOk = false;
      }
    } catch {
      postgresOk = false;
    }

    // Dual-write / fallback to Upstash Redis if configured
    const upstashOk = await writeUpstashProgress(auth.userId, sanitized);

    return NextResponse.json(
      {
        success: true,
        guest: false,
        synced: postgresOk || upstashOk,
        storage: postgresOk ? 'postgres' : upstashOk ? 'upstash' : 'none',
        updatedAt: sanitized.updatedAt,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const sessionFailure = sessionErrorResponse(err);
    if (sessionFailure) return sessionFailure;
    return NextResponse.json(
      { success: false, synced: false },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
