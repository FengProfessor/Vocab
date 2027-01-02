import { NextRequest, NextResponse } from 'next/server';
import { getClientIp } from '@/lib/api-security';
import { assertScrapeQuota, QUOTA } from '@/lib/anti-scrape';

/**
 * Proxy TTS neural miễn phí cho phát âm từ vựng & câu giao tiếp.
 * Hỗ trợ đoạn hội thoại/bài nói TOEIC dài tới 750 ký tự bằng cách tách theo ranh giới câu <= 175 ký tự
 * và ghép nối luồng MP3 liên tục (khắc phục lỗi HTTP 400 trên câu chào AI Speaking Tutor).
 */

export const runtime = 'nodejs';

const MAX_LEN = 750;
const CHUNK_LEN = 175;
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function splitTtsSegments(text: string): string[] {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= CHUNK_LEN) return [normalized];

  const sentences = normalized.split(/(?<=[.!?।;])\s+/);
  const segments: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (!current) {
      if (sentence.length <= CHUNK_LEN) {
        current = sentence;
      } else {
        // Fallback word-level split for single long sentence
        const words = sentence.split(' ');
        for (const w of words) {
          if ((current + ' ' + w).trim().length <= CHUNK_LEN) {
            current = (current + ' ' + w).trim();
          } else {
            if (current) segments.push(current);
            current = w.slice(0, CHUNK_LEN);
          }
        }
      }
    } else if ((current + ' ' + sentence).length <= CHUNK_LEN) {
      current = `${current} ${sentence}`;
    } else {
      segments.push(current);
      if (sentence.length <= CHUNK_LEN) {
        current = sentence;
      } else {
        current = '';
        for (const w of sentence.split(' ')) {
          if ((current + ' ' + w).trim().length <= CHUNK_LEN) {
            current = (current + ' ' + w).trim();
          } else {
            if (current) segments.push(current);
            current = w.slice(0, CHUNK_LEN);
          }
        }
      }
    }
  }
  if (current) segments.push(current);
  return segments;
}

type TtsAccent = 'US' | 'UK' | 'AU' | 'CA';

const GOOGLE_TTS_LANG: Record<TtsAccent, string> = {
  US: 'en',
  UK: 'en-GB',
  AU: 'en-AU',
  CA: 'en-CA',
};

function resolveAccent(raw: string | null): TtsAccent {
  const upper = (raw || 'US').trim().toUpperCase();
  if (upper === 'UK' || upper === 'AU' || upper === 'CA') return upper;
  return 'US';
}

async function fetchGoogleTtsSegment(text: string, accent: TtsAccent): Promise<ArrayBuffer | null> {
  const tl = GOOGLE_TTS_LANG[accent];
  const url =
    `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=` +
    encodeURIComponent(text);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
        Referer: 'https://translate.google.com/',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 500) return null;
    return buf;
  } catch {
    return null;
  }
}

async function fetchYoudaoTtsSegment(text: string, accent: TtsAccent): Promise<ArrayBuffer | null> {
  const type = accent === 'UK' ? 1 : 2;
  const url =
    `https://dict.youdao.com/dictvoice?type=${type}&audio=` + encodeURIComponent(text);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 400) return null;
    return buf;
  } catch {
    return null;
  }
}

async function synthesizeFullText(text: string, accent: TtsAccent): Promise<Uint8Array | null> {
  const segments = splitTtsSegments(text);
  const buffers = await Promise.all(
    segments.map(
      async (seg) =>
        (await fetchGoogleTtsSegment(seg, accent)) ??
        (await fetchYoudaoTtsSegment(seg, accent)),
    ),
  );
  if (buffers.some((b) => !b)) return null;

  const valid = buffers as ArrayBuffer[];
  const totalBytes = valid.reduce((acc, b) => acc + b.byteLength, 0);
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const b of valid) {
    combined.set(new Uint8Array(b), offset);
    offset += b.byteLength;
  }
  return combined;
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) {
    return NextResponse.json({ error: 'missing q' }, { status: 400 });
  }
  if (q.length > MAX_LEN) {
    return NextResponse.json({ error: 'q too long' }, { status: 400 });
  }

  if (/https?:|<|>|javascript:/i.test(q)) {
    return NextResponse.json({ error: 'invalid q' }, { status: 400 });
  }

  const accent = resolveAccent(req.nextUrl.searchParams.get('accent'));

  const denied = await assertScrapeQuota(`tts:${getClientIp(req)}`, QUOTA.tts);
  if (denied) return denied;

  const audioBytes = await synthesizeFullText(q, accent);
  if (!audioBytes) {
    return NextResponse.json({ error: 'tts unavailable' }, { status: 502 });
  }

  return new NextResponse(Buffer.from(audioBytes), {
    status: 200,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, stale-while-revalidate=86400, immutable',
      'CDN-Cache-Control': 'public, s-maxage=31536000',
      'Cloudflare-CDN-Cache-Control': 'public, s-maxage=31536000',
      'X-TTS-Source': 'neural',
      'X-TTS-Accent': accent,
    },
  });
}
