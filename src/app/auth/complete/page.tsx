'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { getStoredReferralCode, clearStoredReferralCode } from '@/lib/referral-tracker';
import { safeInternalRedirect } from '@/lib/internal-redirect';

const OAUTH_ROLE_KEY = 'lingopro_oauth_role';
const OAUTH_PILOT_KEY = 'lingopro_oauth_pilot';
const OAUTH_SOURCE_KEY = 'lingopro_oauth_source';
const OAUTH_REDIRECT_TO_KEY = 'lingopro_oauth_redirect_to';

function nonAuthDestination(path: string, fallback: string): string {
  if (!path) return fallback;
  try {
    const pathname = new URL(path, window.location.origin).pathname;
    if (pathname === '/auth' || pathname.startsWith('/auth/')) return fallback;
  } catch {
    return fallback;
  }
  return path;
}

function safeSessionGet(key: string): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionRemove(key: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
  } catch {}
}

/**
 * OAuth callback — PKCE exchange.
 * Role/pilot lấy từ sessionStorage (không query trên redirectTo — tránh Google chặn).
 */
export default function AuthCallbackPage() {
  const ran = useRef(false);
  const [transientError, setTransientError] = useState(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    (async () => {
      const url = new URL(window.location.href);
      const oauthError = url.searchParams.get('error');
      const oauthDesc = url.searchParams.get('error_description');

      if (oauthError) {
        console.warn('[AuthCallback] provider error:', oauthError, oauthDesc);
        const q = new URLSearchParams({ error: oauthError });
        window.location.replace(`/auth?${q.toString()}`);
        return;
      }

      // Ưu tiên sessionStorage; fallback query cũ (nếu còn link cũ)
      const requestedRole =
        safeSessionGet(OAUTH_ROLE_KEY) ||
        url.searchParams.get('role') ||
        '';
      const pilot =
        safeSessionGet(OAUTH_PILOT_KEY) ||
        url.searchParams.get('pilot') ||
        '';
      const source =
        safeSessionGet(OAUTH_SOURCE_KEY) ||
        url.searchParams.get('source') ||
        '';
      const customRedirect =
        safeSessionGet(OAUTH_REDIRECT_TO_KEY) ||
        url.searchParams.get('redirectTo') ||
        url.searchParams.get('next') ||
        '';

      const go = (path: string) => {
        safeSessionRemove(OAUTH_ROLE_KEY);
        safeSessionRemove(OAUTH_PILOT_KEY);
        safeSessionRemove(OAUTH_SOURCE_KEY);
        safeSessionRemove(OAUTH_REDIRECT_TO_KEY);

        const dest = new URL(safeInternalRedirect(path, '/student'), window.location.origin);
        if (requestedRole === 'teacher') dest.searchParams.set('pilot_signup', '1');
        if (pilot) dest.searchParams.set('pilot', pilot.slice(0, 40));
        if (source) dest.searchParams.set('source', source.slice(0, 80));
        window.location.replace(dest.toString());
      };

      try {
        let session: Awaited<
          ReturnType<typeof supabase.auth.getSession>
        >['data']['session'] = null;
        let lastError: Error | null = null;
        const retryDelays = [0, 400, 1000, 2000];
        let confirmedAnonymousAttempts = 0;

        for (let attempt = 0; attempt < retryDelays.length; attempt++) {
          const delay =
            attempt > 0 && !lastError && confirmedAnonymousAttempts === 1
              ? 300
              : retryDelays[attempt];
          if (delay > 0) {
            await new Promise((r) => setTimeout(r, delay));
          }
          const { data, error } = await supabase.auth.getSession();
          if (data.session) {
            session = data.session;
            lastError = null;
            break;
          }
          lastError = error ?? null;
          if (!error) {
            confirmedAnonymousAttempts += 1;
            if (confirmedAnonymousAttempts >= 2) {
              break;
            }
          }
        }

        if (!session) {
          if (lastError) {
            setTransientError(true);
            return;
          }
          window.location.replace('/auth?error=oauth_no_session');
          return;
        }

        // Claim referral attribution if present
        const refCode = getStoredReferralCode();
        if (refCode && session.user) {
          try {
            await Promise.race([
              fetch('/api/referral/claim', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-LingoPro-Request': '1',
                },
                body: JSON.stringify({ referralCode: refCode }),
                keepalive: true,
              }).then(() => clearStoredReferralCode()),
              new Promise((r) => setTimeout(r, 1200)),
            ]);
          } catch {
            // ignore
          }
        }

        if (requestedRole === 'teacher') {
          void supabase.rpc('claim_teacher_role').then(({ error: roleErr }) => {
            if (roleErr) console.warn('[AuthCallback] claim_teacher_role:', roleErr.message);
          });
        }

        const metaRole = session.user.user_metadata?.role;
        const isTeacher = requestedRole === 'teacher' || metaRole === 'teacher';
        const fallbackTarget = isTeacher ? '/teacher' : '/student';
        const finalTarget = nonAuthDestination(safeInternalRedirect(customRedirect, fallbackTarget), fallbackTarget);
        go(finalTarget);
      } catch (err) {
        console.error('[AuthCallback]', err);
        window.location.replace('/auth?error=oauth');
      }
    })();
  }, []);

  if (transientError) {
    return (
      <div className="relative min-h-dvh flex flex-col items-center justify-center gap-4 bg-[#f6efe6] px-4 text-center text-[#241710]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
          <div className="absolute left-[-8%] top-[-10%] h-[20rem] w-[20rem] rounded-full bg-[#e57b52]/18 blur-3xl" />
          <div className="absolute right-[-8%] top-[20%] h-[18rem] w-[18rem] rounded-full bg-[#d2c09e]/30 blur-3xl" />
        </div>
        <div className="relative flex max-w-sm flex-col items-center gap-3 rounded-3xl border border-[#241710]/10 bg-white/90 p-6 shadow-lg">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-base font-bold text-[#241710]">
            Máy chủ xác thực đang bận, vui lòng thử lại
          </p>
          <p className="text-xs font-medium text-[#5e4b40]">
            Phiên đăng nhập của bạn chưa thể xác nhận ngay lúc này. Nhấn thử lại để tiếp tục vào học.
          </p>
          <div className="mt-1 flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#b5502f] px-4 text-sm font-black text-white shadow-sm active:scale-[0.98]"
            >
              <RefreshCw className="h-4 w-4" />
              Thử vào lại
            </button>
            <button
              type="button"
              onClick={() => window.location.replace('/auth')}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-[#bca58f]/45 bg-white px-4 text-xs font-bold text-[#5e4b40] active:scale-[0.98]"
            >
              Về trang đăng nhập
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh flex flex-col items-center justify-center gap-3 bg-[#f6efe6] text-[#5e4b40]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-[-8%] top-[-10%] h-[20rem] w-[20rem] rounded-full bg-[#e57b52]/18 blur-3xl" />
        <div className="absolute right-[-8%] top-[20%] h-[18rem] w-[18rem] rounded-full bg-[#d2c09e]/30 blur-3xl" />
      </div>
      <Loader2 className="relative h-7 w-7 animate-spin text-[#b5502f]" />
      <p className="relative text-sm font-bold">Đang vào học…</p>
    </div>
  );
}
