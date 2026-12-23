import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase-server';
import { getClientIp } from '@/lib/api-security';
import { assertScrapeQuota, checkLocalRamBurstQuota, QUOTA } from '@/lib/anti-scrape';
import { getInMemWordList, getSmartSuggestionsFromRAM } from '@/lib/dict-trie-engine';

// Gợi ý từ từ global_dictionary khi user đang gõ (autocomplete)
export const dynamic = 'force-dynamic';

/** Escape ký tự đặc biệt trong LIKE pattern của Postgres */
function escapeLikePattern(str: string): string {
  return str.replace(/[%_\\]/g, '\\$&');
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const rawQ = searchParams.get('q') ?? '';
  const q = rawQ.trim().toLowerCase();

  // Validate: 1-50 ký tự, chỉ chữ cái a-z, dấu nháy đơn, dấu cách, gạch nối
  if (!q || q.length > 50) {
    return NextResponse.json({ success: false, error: 'q must be 1-50 characters' }, { status: 400 });
  }
  if (!/^[a-z' -]+$/.test(q)) {
    return NextResponse.json({ success: false, error: 'q contains invalid characters' }, { status: 400 });
  }

  const ip = getClientIp(req);
  const quotaKey = `suggest:${ip}`;
  const withinLocalBurst = checkLocalRamBurstQuota(quotaKey, 240);
  if (!withinLocalBurst) {
    const denied = await assertScrapeQuota(quotaKey, QUOTA.dictSuggest);
    if (denied) return denied;
  }

  // Tier 1: In-Memory RAM Smart Search (Prefix 0.005ms + Fuzzy Typo-Tolerance <30ms)
  await getInMemWordList(250);
  const smartResult = getSmartSuggestionsFromRAM(q, 8);
  if (smartResult.suggestions.length > 0) {
    return NextResponse.json(
      {
        success: true,
        suggestions: smartResult.suggestions,
        isFuzzy: smartResult.isFuzzy,
        didYouMean: smartResult.didYouMean,
        source: 'ram_smart',
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=86400',
          'X-Suggest-Speed': smartResult.isFuzzy ? '<30ms' : '0.005ms',
        },
      }
    );
  }

  // Tier 2: DB Fallback — enforce distributed Upstash multi-window quota if skipped on fast path
  if (withinLocalBurst) {
    const denied = await assertScrapeQuota(quotaKey, QUOTA.dictSuggest);
    if (denied) return denied;
  }
  const supabase = createServiceClient();
  const pattern = escapeLikePattern(q) + '%';

  const { data, error } = await supabase
    .from('global_dictionary')
    .select('word')
    .ilike('word', pattern)
    .order('word')
    .limit(8);

  if (error) {
    console.error('[suggest] DB error:', error.message);
    return NextResponse.json({ success: false, error: 'DB error' }, { status: 500 });
  }

  const suggestions = (data ?? []).map((r) => r.word as string);

  return NextResponse.json(
    { success: true, suggestions, source: 'postgres' },
    { headers: { 'Cache-Control': 'public, s-maxage=3600' } }
  );
}

