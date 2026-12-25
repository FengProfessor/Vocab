import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/api-security';
import { sessionErrorResponse } from '@/lib/session-response';

export const runtime = 'nodejs';

export interface EncyclopediaCloudProgress {
  updatedAt: string;
  completedChapters: string[];
  answers: Record<string, string>;
  vocabSrs: Record<string, 'known' | 'review'>;
  vocabStars: string[];
  speakingCompletedDays?: number[];
  vocabDueAt?: Record<string, number>;
  vocabStage?: Record<string, number>;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
};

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

  return {
    updatedAt: new Date().toISOString(),
    completedChapters: Array.from(new Set(completedChapters)),
    answers,
    vocabSrs,
    vocabStars: Array.from(new Set(vocabStars)),
    speakingCompletedDays: Array.from(new Set(speakingCompletedDays)).sort((a, b) => a - b),
    vocabDueAt,
    vocabStage,
  };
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

    const cfg = getUpstashConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: true, guest: false, synced: false, data: null },
        { headers: NO_STORE_HEADERS }
      );
    }

    const redisKey = `toeic:enc:prog:v1:${auth.userId}`;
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

    if (!res.ok) {
      return NextResponse.json(
        { success: true, guest: false, synced: false, data: null },
        { headers: NO_STORE_HEADERS }
      );
    }

    const body = (await res.json()) as { result?: unknown };
    let parsed: EncyclopediaCloudProgress | null = null;
    if (typeof body?.result === 'string' && body.result.length > 2) {
      try {
        parsed = sanitizeProgressPayload(JSON.parse(body.result));
      } catch {
        parsed = null;
      }
    }

    return NextResponse.json(
      { success: true, guest: false, synced: true, data: parsed },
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
    const auth = await getAuthUser(req, { allowShortCache: true });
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

    const cfg = getUpstashConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: true, guest: false, synced: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const redisKey = `toeic:enc:prog:v1:${auth.userId}`;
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

    return NextResponse.json(
      { success: true, guest: false, synced: res.ok, updatedAt: sanitized.updatedAt },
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
