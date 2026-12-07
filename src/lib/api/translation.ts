// Translation service wrapper for LibreTranslate with Supabase caching & graceful fallback

import { supabase } from '@/lib/supabase';
import { createServiceClient } from '@/lib/supabase-server';

export interface TranslateOptions {
  sourceLang?: string; // Default: 'en'
  targetLang?: string; // Default: 'vi'
  useCache?: boolean; // Default: true
  timeoutMs?: number; // Default: 7000 ms
}

export interface TranslateResult {
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  fromCache: boolean;
  provider: 'libretranslate' | 'cache' | 'google-fallback' | 'ai-router' | 'gemini' | 'words-db';
}

let googleRateLimitedUntil = 0;
const GOOGLE_429_COOLDOWN_MS = 15 * 60_000;

function getClient() {
  if (typeof window === 'undefined') {
    return createServiceClient();
  }
  return supabase;
}

/**
 * Helper to call LibreTranslate with timeout
 */
async function callLibreTranslate(
  q: string | string[],
  sourceLang: string,
  targetLang: string,
  timeoutMs: number = 7000
): Promise<string | string[]> {
  const libreUrl = process.env.LIBRETRANSLATE_URL || 'http://127.0.0.1:5000';
  const apiKey = process.env.LIBRETRANSLATE_API_KEY;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const payload: Record<string, unknown> = {
      q,
      source: sourceLang,
      target: targetLang,
      format: 'text',
    };
    if (apiKey) {
      payload.api_key = apiKey;
    }

    const response = await fetch(`${libreUrl.replace(/\/$/, '')}/translate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`LibreTranslate HTTP ${response.status}: ${errText}`);
    }

    const result = await response.json();
    return result.translatedText || result.translation || '';
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fallback to Google Translate web API via @vitalets/google-translate-api
 */
async function callGoogleFallback(
  text: string,
  sourceLang: string,
  targetLang: string,
  timeoutMs = 4000
): Promise<string> {
  if (Date.now() < googleRateLimitedUntil) {
    throw new Error('Google Translate in 429 cooldown');
  }
  try {
    // Dynamic import to avoid bundling issues on edge/client runtimes
    const { translate: googleTranslate } = await import('@vitalets/google-translate-api');
    const res = await Promise.race([
      googleTranslate(text, {
        from: sourceLang === 'auto' ? undefined : sourceLang,
        to: targetLang,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Google Translate timeout')), timeoutMs)
      ),
    ]);
    return res?.text || '';
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/TooManyRequests|Too Many Requests|429/i.test(msg)) {
      googleRateLimitedUntil = Date.now() + GOOGLE_429_COOLDOWN_MS;
      console.warn('[Translate] Google Translate 429 rate-limited; cooling down 15m');
    } else {
      console.warn('[Translate] Fallback to Google Translate failed:', msg);
    }
    throw err;
  }
}

/**
 * Fallback to AIRouter (Groq qwen/qwen3.8-27b / Zhipu GLM Flash)
 */
async function callAIRouterTranslate(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const { getRouter } = await import('@/lib/ai-router');
  const src = sourceLang === 'en' ? 'English' : sourceLang === 'vi' ? 'Vietnamese' : sourceLang;
  const tgt = targetLang === 'vi' ? 'Vietnamese' : targetLang === 'en' ? 'English' : targetLang;

  const prompt = `Translate the following text accurately from ${src} to ${tgt}.
Preserve natural idioms, conversational nuances, and grammatical context.
Return ONLY the raw translated text. No quotes, no markdown, no explanations.

Text:
${text}`;

  const res = await getRouter().generate(prompt, 'fast', false);
  const cleaned = res
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .trim();
  if (!cleaned) throw new Error('AIRouter returned empty translation');
  return cleaned;
}

/**
 * Fallback to Gemini Flash for high-accuracy contextual translation
 */
async function callGeminiTranslate(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  const { hasGeminiKeys, geminiGenerate } = await import('@/lib/gemini-multi');
  if (!hasGeminiKeys()) throw new Error('No Gemini keys available');

  const src = sourceLang === 'en' ? 'English' : sourceLang === 'vi' ? 'Vietnamese' : sourceLang;
  const tgt = targetLang === 'vi' ? 'Vietnamese' : targetLang === 'en' ? 'English' : targetLang;

  const prompt = `Translate the following text accurately from ${src} to ${tgt}.
Preserve natural idioms, conversational nuances, and grammatical context (e.g. "table this" -> "tạm gác lại", "call it a day" -> "kết thúc ngày làm việc/nghỉ ngơi").
Return ONLY the raw translated text. No quotes, no markdown, no explanations.

Text:
${text}`;

  const res = await geminiGenerate(prompt, {
    json: false,
    temperature: 0.1,
  });

  return res.trim().replace(/^"(.*)"$/, '$1');
}

async function asyncSaveCache(
  client: ReturnType<typeof getClient>,
  rows: Array<{
    source_text: string;
    source_lang: string;
    target_lang: string;
    translated_text: string;
    provider: string;
    updated_at?: string;
  }>
) {
  try {
    const { error } = await client
      .from('translations')
      .upsert(rows, { onConflict: 'source_text,source_lang,target_lang' });
    if (error && !error.message?.includes('does not exist')) {
      console.warn('[Translate] Cache insert warning:', error.message);
    }
  } catch {
    // Non-blocking
  }
}

/**
 * Translate a single English text to a target language (default Vietnamese).
 * Checks Supabase `translations` cache first, then calls LibreTranslate, with fallback.
 *
 * @param sourceText - Text to translate.
 * @param optionsOrTargetLang - Options object or simple target language code string (e.g. 'vi').
 * @returns Translated text string.
 */
export async function translate(
  sourceText: string,
  optionsOrTargetLang: TranslateOptions | string = 'vi'
): Promise<string> {
  const options: TranslateOptions =
    typeof optionsOrTargetLang === 'string'
      ? { targetLang: optionsOrTargetLang }
      : optionsOrTargetLang || {};

  const res = await translateWithDetails(sourceText, options);
  return res.translatedText;
}

/**
 * Translate with detailed metadata (cache status, provider).
 */
export async function translateWithDetails(
  sourceText: string,
  options: TranslateOptions = {}
): Promise<TranslateResult> {
  const trimmed = sourceText?.trim();
  const sourceLang = options.sourceLang || 'en';
  const targetLang = options.targetLang || 'vi';
  const useCache = options.useCache !== false;
  const timeoutMs = options.timeoutMs || 7000;

  if (!trimmed) {
    return {
      translatedText: '',
      sourceLang,
      targetLang,
      fromCache: false,
      provider: 'libretranslate',
    };
  }

  const client = getClient();

  // 1️⃣ Check cache in Supabase translations table
  if (useCache) {
    try {
      const { data: cached, error: cacheErr } = await client
        .from('translations')
        .select('translated_text, provider')
        .eq('source_text', trimmed)
        .eq('source_lang', sourceLang)
        .eq('target_lang', targetLang)
        .maybeSingle();

      if (!cacheErr && cached?.translated_text) {
        return {
          translatedText: cached.translated_text,
          sourceLang,
          targetLang,
          fromCache: true,
          provider: 'cache',
        };
      }

      // Check words table if translation is EN -> VI
      if (sourceLang === 'en' && targetLang === 'vi') {
        const { data: wordMatch } = await client
          .from('words')
          .select('example_vi')
          .eq('example', trimmed)
          .not('example_vi', 'is', null)
          .limit(1)
          .maybeSingle();

        if (wordMatch?.example_vi) {
          // Ghi ngược vào translations cache để lần sau đọc từ translations
          void asyncSaveCache(client, [{
            source_text: trimmed,
            source_lang: sourceLang,
            target_lang: targetLang,
            translated_text: wordMatch.example_vi,
            provider: 'words-db',
            updated_at: new Date().toISOString(),
          }]);

          return {
            translatedText: wordMatch.example_vi,
            sourceLang,
            targetLang,
            fromCache: true,
            provider: 'cache',
          };
        }
      }
    } catch {
      // Ignore cache lookup errors and proceed
    }
  }

  // 2️⃣ Call LibreTranslate ONLY if configured explicitly
  let translated = '';
  let provider: TranslateResult['provider'] = 'google-fallback';

  if (process.env.LIBRETRANSLATE_URL) {
    try {
      const raw = await callLibreTranslate(trimmed, sourceLang, targetLang, timeoutMs);
      translated = Array.isArray(raw) ? raw[0] || '' : raw;
      if (translated) provider = 'libretranslate';
    } catch (ltError) {
      console.warn(`[Translate] LibreTranslate error, triggering fallback:`, (ltError as Error)?.message);
    }
  }

  // 3️⃣ Fast fallback: Google Translate (if not 429 cooled) → AIRouter (Groq/Zhipu) → Gemini AI
  if (!translated) {
    let googleSuccess = false;
    if (Date.now() >= googleRateLimitedUntil) {
      try {
        translated = await callGoogleFallback(trimmed, sourceLang, targetLang, Math.min(timeoutMs, 4000));
        if (translated) {
          provider = 'google-fallback';
          googleSuccess = true;
        }
      } catch (fbError) {
        console.warn(`[Translate] Google fallback failed, trying AIRouter/Gemini:`, (fbError as Error)?.message);
      }
    }

    if (!googleSuccess) {
      try {
        translated = await callAIRouterTranslate(trimmed, sourceLang, targetLang);
        provider = 'ai-router';
      } catch (routerErr) {
        console.warn(`[Translate] AIRouter fallback failed, trying Gemini AI:`, (routerErr as Error)?.message);
        try {
          translated = await callGeminiTranslate(trimmed, sourceLang, targetLang);
          provider = 'gemini';
        } catch (geminiErr) {
          console.error(`[Translate] All translation fallbacks failed:`, (geminiErr as Error)?.message);
          throw new Error('Dịch không thành công, vui lòng thử lại');
        }
      }
    }
  }

  // 4️⃣ Store in Supabase cache (async, ignore errors to avoid blocking return)
  if (useCache && translated) {
    void asyncSaveCache(client, [
      {
        source_text: trimmed,
        source_lang: sourceLang,
        target_lang: targetLang,
        translated_text: translated,
        provider,
        updated_at: new Date().toISOString(),
      },
    ]);
  }

  return {
    translatedText: translated,
    sourceLang,
    targetLang,
    fromCache: false,
    provider,
  };
}

/**
 * Batch translation for an array of texts.
 */
export async function translateBatch(
  texts: string[],
  options: TranslateOptions = {}
): Promise<string[]> {
  if (!texts || texts.length === 0) return [];

  const sourceLang = options.sourceLang || 'en';
  const targetLang = options.targetLang || 'vi';
  const useCache = options.useCache !== false;
  const timeoutMs = options.timeoutMs || 10000;
  const client = getClient();

  const results: string[] = new Array(texts.length).fill('');
  const missingIndexes: number[] = [];
  const missingTexts: string[] = [];

  // Check cache for all texts
  if (useCache) {
    try {
      const cleanTexts = texts.map((t) => t.trim());
      const { data: cachedRows } = await client
        .from('translations')
        .select('source_text, translated_text')
        .in('source_text', cleanTexts.filter(Boolean))
        .eq('source_lang', sourceLang)
        .eq('target_lang', targetLang);

      const cacheMap = new Map<string, string>();
      cachedRows?.forEach((row: { source_text: string; translated_text: string }) => {
        cacheMap.set(row.source_text, row.translated_text);
      });

      cleanTexts.forEach((txt, idx) => {
        if (!txt) {
          results[idx] = '';
        } else if (cacheMap.has(txt)) {
          results[idx] = cacheMap.get(txt)!;
        } else {
          missingIndexes.push(idx);
          missingTexts.push(txt);
        }
      });
    } catch {
      // If cache lookup fails, fetch all
      texts.forEach((txt, idx) => {
        if (txt.trim()) {
          missingIndexes.push(idx);
          missingTexts.push(txt.trim());
        }
      });
    }
  } else {
    texts.forEach((txt, idx) => {
      if (txt.trim()) {
        missingIndexes.push(idx);
        missingTexts.push(txt.trim());
      }
    });
  }

  if (missingTexts.length === 0) {
    return results;
  }

  // Call LibreTranslate batch ONLY if configured explicitly
  if (process.env.LIBRETRANSLATE_URL) {
    try {
      const rawTranslations = await callLibreTranslate(missingTexts, sourceLang, targetLang, timeoutMs);
      const translatedArray = Array.isArray(rawTranslations)
        ? rawTranslations
        : [rawTranslations];

      const toCache: {
        source_text: string;
        source_lang: string;
        target_lang: string;
        translated_text: string;
        provider: string;
      }[] = [];

      missingIndexes.forEach((origIdx, i) => {
        const trans = translatedArray[i] || '';
        results[origIdx] = trans;
        if (trans && missingTexts[i]) {
          toCache.push({
            source_text: missingTexts[i],
            source_lang: sourceLang,
            target_lang: targetLang,
            translated_text: trans,
            provider: 'libretranslate',
          });
        }
      });

      if (useCache && toCache.length > 0) {
        void asyncSaveCache(client, toCache);
      }

      return results;
    } catch (ltErr) {
      console.warn('[TranslateBatch] LibreTranslate batch failed, falling back:', (ltErr as Error)?.message);
    }
  }

  // Concurrent fallback (Google Translate if not cooled → AIRouter → Gemini)
  const toCache: {
    source_text: string;
    source_lang: string;
    target_lang: string;
    translated_text: string;
    provider: string;
  }[] = [];

  const aiMissing: number[] = [];
  if (Date.now() < googleRateLimitedUntil) {
    for (let i = 0; i < missingTexts.length; i++) aiMissing.push(i);
  } else {
    const settled = await Promise.allSettled(
      missingTexts.map((text) => callGoogleFallback(text, sourceLang, targetLang, Math.min(timeoutMs, 3500))),
    );
    settled.forEach((res, i) => {
      const origIdx = missingIndexes[i];
      if (res.status === 'fulfilled' && res.value) {
        results[origIdx] = res.value;
        if (missingTexts[i]) {
          toCache.push({
            source_text: missingTexts[i],
            source_lang: sourceLang,
            target_lang: targetLang,
            translated_text: res.value,
            provider: 'google-fallback',
          });
        }
      } else {
        aiMissing.push(i);
      }
    });
  }

  const AI_CONCURRENCY = 5;
  for (let offset = 0; offset < aiMissing.length; offset += AI_CONCURRENCY) {
    const chunk = aiMissing.slice(offset, offset + AI_CONCURRENCY);
    await Promise.allSettled(
      chunk.map(async (i) => {
        const text = missingTexts[i];
        const origIdx = missingIndexes[i];
        if (!text) return;
        let trans = '';
        let prov = 'ai-router';
        try {
          trans = await callAIRouterTranslate(text, sourceLang, targetLang);
        } catch {
          try {
            trans = await callGeminiTranslate(text, sourceLang, targetLang);
            prov = 'gemini';
          } catch {
            trans = '';
          }
        }
        if (trans) {
          results[origIdx] = trans;
          toCache.push({
            source_text: text,
            source_lang: sourceLang,
            target_lang: targetLang,
            translated_text: trans,
            provider: prov,
          });
        } else {
          results[origIdx] = '';
        }
      }),
    );
  }

  if (useCache && toCache.length > 0) {
    void asyncSaveCache(client, toCache);
  }
  return results;
}
