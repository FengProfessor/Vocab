import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitUnavailableResponse,
  tooManyRequests,
} from '@/lib/api-security';
import type {
  EncyclopediaChapterPayload,
  EncyclopediaSearchMatch,
  EncyclopediaVocabCard,
} from '@/lib/toeic-encyclopedia-meta';

export const runtime = 'nodejs';

interface SearchIndexChapterDoc {
  chId: string;
  badge: string;
  fullTitle: string;
  plainRaw: string;
  plainLower: string;
  questions: Array<{
    uid: string;
    label: string;
    stemPlain: string;
    expPlain: string;
    hayLower: string;
  }>;
}

interface EncyclopediaMemoryStore {
  totalWords: number;
  totalQuestions: number;
  totalCards: number;
  chapterJsonById: Map<string, string>;
  vocabResponseJson: string;
  searchDocs: SearchIndexChapterDoc[];
}

let storeCache: EncyclopediaMemoryStore | null = null;
let storeInitPromise: Promise<EncyclopediaMemoryStore> | null = null;

// Self-contained 0ms RAM burst gate (max 5,000 IP keys, 60s window) before touching Upstash
const localRamBurstMap = new Map<string, { count: number; resetAt: number }>();
const LOCAL_BURST_MAX_KEYS = 5000;
const LOCAL_BURST_WINDOW_MS = 60_000;
const LOCAL_BURST_FAST_LIMIT = 180;

function checkLocalBurstFast(ip: string): boolean {
  const now = Date.now();
  const key = ip || 'unknown';
  const entry = localRamBurstMap.get(key);
  if (!entry || now >= entry.resetAt) {
    if (localRamBurstMap.size >= LOCAL_BURST_MAX_KEYS) {
      const oldestKey = localRamBurstMap.keys().next().value;
      if (oldestKey !== undefined) localRamBurstMap.delete(oldestKey);
    }
    localRamBurstMap.set(key, { count: 1, resetAt: now + LOCAL_BURST_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= LOCAL_BURST_FAST_LIMIT;
}

function stripHtmlFast(htmlStr: string): string {
  return String(htmlStr || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#92;/g, '\\')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function loadEncyclopediaStore(): Promise<EncyclopediaMemoryStore> {
  if (storeCache) return storeCache;
  if (storeInitPromise) return storeInitPromise;

  storeInitPromise = (async () => {
    const baseDir = path.join(process.cwd(), 'src', 'data', 'toeic', 'encyclopedia');
    const [chaptersRaw, vocabRaw] = await Promise.all([
      fs.readFile(path.join(baseDir, 'encyclopedia-chapters.json'), 'utf8'),
      fs.readFile(path.join(baseDir, 'encyclopedia-vocab.json'), 'utf8'),
    ]);

    const chaptersParsed = JSON.parse(chaptersRaw) as {
      totalWords: number;
      totalQuestions: number;
      chapters: EncyclopediaChapterPayload[];
    };
    const vocabParsed = JSON.parse(vocabRaw) as {
      totalCards: number;
      cards: EncyclopediaVocabCard[];
    };

    const chapterJsonById = new Map<string, string>();
    const searchDocs: SearchIndexChapterDoc[] = [];

    for (const ch of chaptersParsed.chapters) {
      chapterJsonById.set(
        ch.id,
        JSON.stringify({
          success: true,
          chapter: ch,
        })
      );

      const plainRaw = stripHtmlFast(ch.theoryHtml);
      const qDocs = ch.questions.map((q) => {
        const stemPlain = stripHtmlFast(q.stemHtml);
        const expPlain = stripHtmlFast(q.expHtml);
        return {
          uid: q.uid,
          label: q.label,
          stemPlain,
          expPlain,
          hayLower: `${stemPlain} ${expPlain}`.toLowerCase(),
        };
      });

      searchDocs.push({
        chId: ch.id,
        badge: ch.badge,
        fullTitle: ch.fullTitle,
        plainRaw,
        plainLower: plainRaw.toLowerCase(),
        questions: qDocs,
      });
    }

    const vocabResponseJson = JSON.stringify({
      success: true,
      totalCards: vocabParsed.totalCards,
      cards: vocabParsed.cards,
    });

    const built: EncyclopediaMemoryStore = {
      totalWords: chaptersParsed.totalWords,
      totalQuestions: chaptersParsed.totalQuestions,
      totalCards: vocabParsed.totalCards,
      chapterJsonById,
      vocabResponseJson,
      searchDocs,
    };

    storeCache = built;
    return built;
  })().catch((err) => {
    storeInitPromise = null;
    throw err;
  });

  return storeInitPromise;
}

const IMMUTABLE_CHAPTER_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
};

export async function GET(req: NextRequest): Promise<NextResponse> {
  const ip = getClientIp(req);

  // 0ms RAM burst gate; only fall back to distributed Upstash check when exceeding local burst
  if (!checkLocalBurstFast(ip)) {
    try {
      const rl = await checkRateLimitAsync(`toeic-enc:${ip}`, 240, 60_000);
      if (!rl.allowed) return tooManyRequests(rl.resetIn);
    } catch (err) {
      return (
        rateLimitUnavailableResponse(err) ??
        NextResponse.json({ success: false, error: 'Service temporarily busy' }, { status: 503 })
      );
    }
  }

  const explicitMode = req.nextUrl.searchParams.get('mode')?.trim();
  const viewParam = req.nextUrl.searchParams.get('view')?.trim();
  const qParam = req.nextUrl.searchParams.get('q')?.trim();
  const mode =
    explicitMode ||
    (viewParam === 'vocab' ? 'vocab' : qParam ? 'search' : 'chapter');

  try {
    const store = await loadEncyclopediaStore();

    if (mode === 'chapter') {
      const chId = (
        req.nextUrl.searchParams.get('id') ||
        req.nextUrl.searchParams.get('chapter') ||
        'ch01'
      )
        .trim()
        .toLowerCase();
      if (!/^ch(?:0[1-9]|[1-3][0-9]|4[0-7])$/.test(chId)) {
        return NextResponse.json({ success: false, error: 'Invalid chapter id' }, { status: 400 });
      }
      const preSerialized = store.chapterJsonById.get(chId);
      if (!preSerialized) {
        return NextResponse.json({ success: false, error: 'Chapter not found' }, { status: 404 });
      }
      return new NextResponse(preSerialized, {
        status: 200,
        headers: IMMUTABLE_CHAPTER_HEADERS,
      });
    }

    if (mode === 'vocab') {
      return new NextResponse(store.vocabResponseJson, {
        status: 200,
        headers: IMMUTABLE_CHAPTER_HEADERS,
      });
    }

    if (mode === 'search') {
      const qRaw = (req.nextUrl.searchParams.get('q') || '').trim();
      if (qRaw.length < 2 || qRaw.length > 80) {
        return NextResponse.json(
          { success: true, matches: [] },
          { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } }
        );
      }
      const qLow = qRaw.toLowerCase();
      const matches: EncyclopediaSearchMatch[] = [];

      for (const doc of store.searchDocs) {
        const pos = doc.plainLower.indexOf(qLow);
        if (pos !== -1) {
          const start = Math.max(0, pos - 85);
          const end = Math.min(doc.plainRaw.length, pos + 165);
          const snippet =
            (start > 0 ? '...' : '') +
            doc.plainRaw.slice(start, end) +
            (end < doc.plainRaw.length ? '...' : '');
          matches.push({
            chId: doc.chId,
            badge: `${doc.badge} · Lý thuyết & Bảng từ vựng`,
            title: doc.fullTitle,
            snippet,
            targetUid: null,
          });
        }

        for (const qDoc of doc.questions) {
          if (qDoc.hayLower.includes(qLow)) {
            matches.push({
              chId: doc.chId,
              badge: `${doc.badge} · ${qDoc.label}`,
              title: qDoc.stemPlain,
              snippet:
                qDoc.expPlain.length > 190
                  ? `${qDoc.expPlain.slice(0, 190)}...`
                  : qDoc.expPlain,
              targetUid: qDoc.uid,
            });
          }
          if (matches.length >= 45) break;
        }
        if (matches.length >= 45) break;
      }

      return NextResponse.json(
        {
          success: true,
          totalMatches: matches.length,
          matches,
        },
        {
          headers: {
            'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
          },
        }
      );
    }

    return NextResponse.json({ success: false, error: 'Unsupported mode' }, { status: 400 });
  } catch (err) {
    console.error('[ToeicEncyclopediaAPI] Error:', err);
    return NextResponse.json(
      { success: false, error: 'Không tải được dữ liệu giáo trình TOEIC 990' },
      { status: 500 }
    );
  }
}
