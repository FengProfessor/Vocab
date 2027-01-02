import { createHmac, timingSafeEqual } from 'crypto';
import type { PlacementMode, PlacementRoute } from './toeic-placement-types';

const FALLBACK_DEV_SECRET = 'lingopro_placement_dev_secret_2027_d81c4f9b';
const TOKEN_TTL_MS = 90 * 60 * 1000; // 90 minutes

function resolvePlacementSecret(): string {
  const configured = (process.env.TOEIC_SECURITY_SECRET || process.env.PLACEMENT_TOKEN_SECRET || '').trim();
  if (configured.length >= 16) return configured;
  if (process.env.NODE_ENV === 'production') {
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (serviceKey.length >= 16) {
      return createHmac('sha256', serviceKey).update('lingopro-toeic-placement-v1').digest('hex');
    }
    throw new Error('Missing placement signing secret in production environment');
  }
  return FALLBACK_DEV_SECRET;
}

export interface PlacementTokenPayload {
  v: 1;
  sid: string;
  ipHash: string;
  mode: PlacementMode;
  stage1Ids: string[];
  stage2Ids?: string[];
  route?: PlacementRoute;
  excludeIds?: string[];
  issuedAt: number;
}

export function signPlacementToken(payload: PlacementTokenPayload): string {
  const secret = resolvePlacementSecret();
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyPlacementToken(token: unknown): PlacementTokenPayload | null {
  if (typeof token !== 'string' || !token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, providedSig] = parts;
  if (!data || !providedSig) return null;

  let secret: string;
  try {
    secret = resolvePlacementSecret();
  } catch {
    return null;
  }

  const expectedSig = createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as PlacementTokenPayload;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.stage1Ids)) return null;
    if (typeof parsed.issuedAt !== 'number' || Date.now() - parsed.issuedAt > TOKEN_TTL_MS) {
      return null;
    }
    if (parsed.mode !== 'lr' && parsed.mode !== 'reading_only') return null;
    return parsed;
  } catch {
    return null;
  }
}
