/**
 * Gemini multi-key — mỗi request xoay đúng 1 key (round-robin).
 * GEMINI_API_KEY=key1,key2,key3
 * GEMINI_MODEL=gemini-3.5-flash-lite | gemini-flash-lite-latest | ...
 *
 * 429 trên key đó → cooldown key, throw ngay (caller fallback Zhipu).
 * Không thử key khác trong cùng 1 request.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const LOG = '[GeminiMulti]';
const COOLDOWN_MS = 60_000;
const KEY_AUTH_COOLDOWN_MS = 15 * 60_000;
const GEMINI_FALLBACK_MODEL = 'gemini-flash-lite-latest';

type KeyState = {
  key: string;
  cooldownUntil: number;
  errors429: number;
  calls: number;
};

let keys: KeyState[] = [];
/** Index key sẽ dùng cho request tiếp theo */
let rr = 0;
let loaded = false;

function loadKeys(): void {
  if (loaded && keys.length > 0) return;
  const raw = process.env.GEMINI_API_KEY || '';
  if (!raw) return;
  loaded = true;
  keys = raw
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)
    .map((key) => ({ key, cooldownUntil: 0, errors429: 0, calls: 0 }));
  if (keys.length) {
    console.log(`${LOG} loaded ${keys.length} key(s) · RR 1 key / request`);
  }
}

export function hasGeminiKeys(): boolean {
  loadKeys();
  return keys.length > 0;
}

export function geminiKeyCount(): number {
  loadKeys();
  return keys.length;
}

export function resolveGeminiModel(): string {
  const envModel =
    process.env.GEMINI_MODEL?.trim() ||
    process.env.GEMINI_PACK_MODEL?.trim();
  if (!envModel || envModel === 'gemini-2.0-flash' || envModel === 'gemini-3.5-flash-lite' || envModel === 'gemini-3.6-flash' || envModel === 'gemini-2.5-flash') {
    return 'gemini-3.8-flash';
  }
  return envModel;
}

/**
 * Xoay đúng 1 lần: lấy keys[rr], rồi rr++.
 * Nếu key đang cooldown → nhảy tiếp tối đa 1 vòng để tìm key rảnh (vẫn 1 key / request).
 */
function pickKeyOnce(): KeyState {
  loadKeys();
  if (keys.length === 0) {
    throw new Error(`${LOG} no GEMINI_API_KEY`);
  }

  const now = Date.now();
  const start = rr % keys.length;

  for (let i = 0; i < keys.length; i++) {
    const idx = (start + i) % keys.length;
    const entry = keys[idx];
    if (entry.cooldownUntil <= now) {
      // request sau bắt đầu từ key kế tiếp
      rr = (idx + 1) % keys.length;
      return entry;
    }
  }

  const waitSec = Math.ceil(
    Math.min(...keys.map((k) => k.cooldownUntil - now)) / 1000,
  );
  throw new Error(`${LOG} all ${keys.length} keys in cooldown (~${waitSec}s)`);
}

export function getMinCooldownWaitMs(): number {
  loadKeys();
  if (keys.length === 0) return 0;
  const now = Date.now();
  const waitTimes = keys.map((k) => Math.max(0, k.cooldownUntil - now));
  return Math.min(...waitTimes);
}

export async function waitOutGeminiCooldown(maxWaitMs = 65_000): Promise<boolean> {
  const waitMs = getMinCooldownWaitMs();
  if (waitMs <= 0) return true;
  if (waitMs > maxWaitMs) return false;
  console.log(`${LOG} Waiting ${Math.ceil(waitMs / 1000)}s for key cooldown to expire...`);
  await new Promise((r) => setTimeout(r, waitMs + 200));
  return true;
}

function mark429(entry: KeyState): void {
  entry.errors429 += 1;
  entry.cooldownUntil = Date.now() + COOLDOWN_MS;
  console.warn(
    `${LOG} provider rate limited; cooldown ${COOLDOWN_MS / 1000}s (errors=${entry.errors429})`,
  );
}

/**
 * 1 request = 1 key (RR). Không retry key khác trong cùng call.
 */
export async function geminiGenerate(
  prompt: string,
  opts?: { json?: boolean; temperature?: number; model?: string; allowFallback?: boolean },
): Promise<string> {
  const modelName = opts?.model || resolveGeminiModel();
  const json = opts?.json ?? true;
  const temperature = opts?.temperature ?? 0.3;

  loadKeys();
  const maxAttempts = Math.max(keys.length, 1);
  let lastError: Error = new Error(`${LOG} No Gemini keys available`);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let entry: KeyState;
    try {
      entry = pickKeyOnce();
    } catch (_e: unknown) {
      throw lastError;
    }

    try {
      entry.calls += 1;
      const genAI = new GoogleGenerativeAI(entry.key);
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature,
          ...(json ? { responseMimeType: 'application/json' } : {}),
        },
      });
      console.log(
        `${LOG} model=${modelName} calls=${entry.calls} attempt=${attempt + 1}`,
      );
      const r = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      });
      const text = (r.response.text() || '').trim();
      if (!text) throw new Error(`${LOG} empty response`);
      return text;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/429|Too Many Requests|quota|rate.?limit/i.test(msg)) {
        mark429(entry);
        lastError = new Error(`${LOG} provider rate limited`);
        console.warn(`${LOG} provider rate limited, trying next key...`);
        continue;
      }
      if (/503|500|502|504|Service Unavailable|high demand|overloaded|fetch failed|econnreset|etimedout/i.test(msg)) {
        lastError = new Error(`${LOG} transient provider error: ${msg.slice(0, 100)}`);
        console.warn(`${LOG} transient provider error: ${msg.slice(0, 80)}, trying next key...`);
        continue;
      }
      if (/403|PERMISSION_DENIED|free tier is not available|API_KEY_INVALID|API key not valid/i.test(msg)) {
        entry.cooldownUntil = Date.now() + KEY_AUTH_COOLDOWN_MS;
        lastError = new Error(`${LOG} key forbidden/unavailable`);
        console.warn(`${LOG} key forbidden/unavailable, cooldown 15m, trying next key...`);
        continue;
      }
      if (/404|not found|no longer/i.test(msg)) {
        if (modelName !== GEMINI_FALLBACK_MODEL && opts?.allowFallback !== false) {
          console.warn(`${LOG} model ${modelName} returned 404, falling back to ${GEMINI_FALLBACK_MODEL}...`);
          return geminiGenerate(prompt, { ...opts, model: GEMINI_FALLBACK_MODEL, allowFallback: false });
        }
        throw new Error(`${LOG} model unavailable: ${modelName} · ${msg.slice(0, 160)}`);
      }
      throw err instanceof Error ? err : new Error(msg);
    }
  }
  if (modelName !== GEMINI_FALLBACK_MODEL && opts?.allowFallback !== false) {
    console.warn(`${LOG} all keys failed on ${modelName}, falling back to ${GEMINI_FALLBACK_MODEL}...`);
    return geminiGenerate(prompt, { ...opts, model: GEMINI_FALLBACK_MODEL, allowFallback: false });
  }
  throw lastError;
}
