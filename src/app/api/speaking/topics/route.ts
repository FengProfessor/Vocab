import { NextRequest, NextResponse } from 'next/server';
import { allTopicLibraryItems, getTopicById } from '@/data/speaking/topic-library';
import {
  checkRateLimitAsync,
  getClientIp,
  rateLimitUnavailableResponse,
} from '@/lib/api-security';
import { checkLocalRamBurstQuota } from '@/lib/anti-scrape';
import type { TopicLibraryItem } from '@/types/speaking-topic-library';

export const runtime = 'nodejs';

function normalizeDialogueTurns(topic: TopicLibraryItem): TopicLibraryItem {
  if (!Array.isArray(topic.sampleDialogue)) return topic;
  return {
    ...topic,
    sampleDialogue: topic.sampleDialogue.map((turn) => {
      const rec = turn as unknown as Record<string, string | undefined>;
      const resolvedVi = (turn.textVi || rec.translationVi || rec.vi || '').trim();
      return resolvedVi ? { ...turn, textVi: resolvedVi } : turn;
    }),
  };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const ip = getClientIp(req);
    const quotaKey = `speaking-topic-get:${ip}`;
    if (!checkLocalRamBurstQuota(quotaKey, 180)) {
      const rl = await checkRateLimitAsync(quotaKey, 180, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, error: 'Too many requests' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetIn / 1000)) } },
        );
      }
    }

    const id = (req.nextUrl.searchParams.get('id') || '').trim();
    if (!id || id.length > 100 || id.includes('/') || id.includes('\\')) {
      return NextResponse.json({ success: false, error: 'Valid topic id is required' }, { status: 400 });
    }

    const rawTopic = getTopicById(id);
    if (!rawTopic) {
      return NextResponse.json({ success: false, error: 'Topic not found' }, { status: 404 });
    }

    const idx = allTopicLibraryItems.findIndex((t) => t.id === rawTopic.id);
    const nextItem =
      idx >= 0 && idx < allTopicLibraryItems.length - 1
        ? allTopicLibraryItems[idx + 1]
        : allTopicLibraryItems[0];

    return NextResponse.json(
      {
        success: true,
        topic: normalizeDialogueTurns(rawTopic),
        nextTopic: nextItem ? { id: nextItem.id, titleEn: nextItem.titleEn } : null,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
        },
      },
    );
  } catch (err) {
    const rlErr = rateLimitUnavailableResponse(err);
    if (rlErr) return rlErr;
    return NextResponse.json({ success: false, error: 'Internal Server Error' }, { status: 500 });
  }
}
