import { NextRequest, NextResponse } from 'next/server';
import readingContentJson from '@/data/toeic/content-toeic-reading-v1.json';
import {
  checkRateLimitAsync,
  getClientIp,
  getRateLimitClientKey,
  rateLimitUnavailableResponse,
} from '@/lib/api-security';
import { checkLocalRamBurstQuota } from '@/lib/anti-scrape';
import type {
  ToeicPart5Item,
  ToeicPart6Item,
  ToeicPart7Item,
  ToeicReadingContent,
  ToeicFlatQ,
} from '@/types/toeic';

export const runtime = 'nodejs';

const content = readingContentJson as unknown as ToeicReadingContent;

const PART_LABEL: Record<string, string> = {
  part5: 'Part 5 — Incomplete Sentences',
  part6: 'Part 6 — Text Completion',
  part7: 'Part 7 — Reading Comprehension',
};

export interface ToeicSanitizedDrillQuestion {
  id: string;
  part: 'part5' | 'part6' | 'part7';
  context?: string;
  prompt: string;
  options: string[];
}

function part5ToQs(items: ToeicPart5Item[]): ToeicFlatQ[] {
  return items.map((item) => ({
    id: item.id,
    part: 'part5' as const,
    prompt: item.question,
    options: item.options,
    answer: item.answer || 'A',
    explain: item.explain || '',
  }));
}

function part6ToQs(item: ToeicPart6Item): ToeicFlatQ[] {
  return item.blanks.map((b, i) => ({
    id: `${item.id}-b${i}`,
    part: 'part6' as const,
    context: item.text,
    prompt: `${item.title} — Chỗ trống (${b.index})`,
    options: b.options,
    answer: b.answer || 'A',
    explain: b.explain || '',
  }));
}

function part7ToQs(item: ToeicPart7Item): ToeicFlatQ[] {
  const passage = item.passages ? item.passages.join('\n\n---\n\n') : item.passage;
  return item.questions.map((q, i) => ({
    id: `${item.id}-q${i}`,
    part: 'part7' as const,
    context: passage,
    prompt: q.q,
    options: q.options,
    answer: q.answer || 'A',
    explain: q.explain || '',
  }));
}

function findBySet<T extends { setId: string }>(arr: T[], setId: string): T[] {
  return arr.filter((x) => x.setId === setId);
}

function resolveDrillSet(rawPart: string, rawRef: string): { title: string; questions: ToeicFlatQ[] } {
  const partKey = rawPart.replace('-', '').trim().toLowerCase();
  const decodedRef = decodeURIComponent(rawRef.trim());
  if (!decodedRef) return { title: '', questions: [] };

  if (partKey === 'part5') {
    const items = findBySet(content.part5 || [], decodedRef);
    return items.length > 0
      ? { title: PART_LABEL.part5, questions: part5ToQs(items) }
      : { title: '', questions: [] };
  }
  if (partKey === 'part6') {
    const items = findBySet(content.part6 || [], decodedRef);
    return items.length > 0
      ? { title: PART_LABEL.part6, questions: items.flatMap(part6ToQs) }
      : { title: '', questions: [] };
  }
  if (partKey === 'part7') {
    const singles = findBySet(content.part7_single || [], decodedRef);
    const doubles = findBySet(content.part7_double ?? [], decodedRef);
    const all = [...singles, ...doubles];
    return all.length > 0
      ? { title: PART_LABEL.part7, questions: all.flatMap(part7ToQs) }
      : { title: '', questions: [] };
  }
  return { title: '', questions: [] };
}

function extractOptionLetter(str: string): string {
  return str.match(/^[\(\[]?([A-D])[.\)\]\s]?/i)?.[1]?.toUpperCase() ?? str.trim().toUpperCase();
}

function isOptionMatch(opt: string, answer: string): boolean {
  const optLetter = extractOptionLetter(opt);
  const ansLetter = extractOptionLetter(answer);
  return optLetter === ansLetter || opt.trim().toLowerCase() === answer.trim().toLowerCase();
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(req);
    const quotaKey = `toeic-part-drill-get:${ip}`;
    if (!checkLocalRamBurstQuota(quotaKey, 180)) {
      const rl = await checkRateLimitAsync(quotaKey, 180, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, error: 'Too many requests' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetIn / 1000)) } },
        );
      }
    }

    const { searchParams } = new URL(req.url);
    const part = searchParams.get('part') ?? '';
    const ref = searchParams.get('ref') ?? '';

    if (!part || !ref || part.length > 20 || ref.length > 100) {
      return NextResponse.json({ success: false, error: 'Invalid part or ref' }, { status: 400 });
    }

    const { title, questions } = resolveDrillSet(part, ref);
    const sanitized: ToeicSanitizedDrillQuestion[] = questions.map((q) => ({
      id: q.id,
      part: q.part,
      ...(q.context ? { context: q.context } : {}),
      prompt: q.prompt,
      options: q.options,
    }));

    return NextResponse.json(
      { success: true, title, questions: sanitized },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
        },
      },
    );
  } catch (err) {
    const rlErr = rateLimitUnavailableResponse(err);
    if (rlErr) return rlErr;
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const clientKey = getRateLimitClientKey(req);
    const quotaKey = `toeic-part-drill-grade:${clientKey}`;
    if (!checkLocalRamBurstQuota(quotaKey, 120)) {
      const rl = await checkRateLimitAsync(quotaKey, 120, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, error: 'Too many requests' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetIn / 1000)) } },
        );
      }
    }

    const body = (await req.json().catch(() => null)) as {
      part?: unknown;
      ref?: unknown;
      questionId?: unknown;
      picked?: unknown;
    } | null;

    if (
      !body ||
      typeof body.part !== 'string' ||
      typeof body.ref !== 'string' ||
      typeof body.questionId !== 'string' ||
      typeof body.picked !== 'string'
    ) {
      return NextResponse.json({ success: false, error: 'Missing grading parameters' }, { status: 400 });
    }

    const { questions } = resolveDrillSet(body.part, body.ref);
    const target = questions.find((q) => q.id === body.questionId);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Question not found' }, { status: 404 });
    }

    const isCorrect = isOptionMatch(body.picked, target.answer);
    return NextResponse.json(
      {
        success: true,
        questionId: target.id,
        isCorrect,
        answer: target.answer,
        explain: target.explain,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (err) {
    const rlErr = rateLimitUnavailableResponse(err);
    if (rlErr) return rlErr;
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
