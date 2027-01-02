'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GraduationCap } from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  mobileLabel: string;
  exact?: boolean;
  isHealth?: boolean;
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  { href: '/admin', label: 'Tổng quan', mobileLabel: 'Tổng quan', exact: true },
  { href: '/admin/analytics', label: 'Thống kê', mobileLabel: 'Thống kê' },
  { href: '/admin/health', label: 'Sức khỏe Web', mobileLabel: 'Sức khỏe', isHealth: true },
  { href: '/admin/crm', label: 'CRM Học viên', mobileLabel: 'CRM' },
  { href: '/admin/billing', label: 'Đơn hàng & Doanh thu', mobileLabel: 'Doanh thu' },
  { href: '/admin/challenges', label: 'Thử thách', mobileLabel: 'Thử thách' },
  { href: '/admin/pilot-leads', label: 'Lead thử nghiệm', mobileLabel: 'Leads' },
];

type HealthDotState = 'ok' | 'warn' | 'err' | null;

const HEALTH_CACHE_KEY = 'lp:admin:health-watchdog:v1';

function readCachedHealthStatus(): HealthDotState {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(HEALTH_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { overallStatus?: string };
    if (
      parsed?.overallStatus === 'ok' ||
      parsed?.overallStatus === 'warn' ||
      parsed?.overallStatus === 'err'
    ) {
      return parsed.overallStatus;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function getDotColor(status: HealthDotState): string {
  if (status === 'err') return 'bg-rose-500';
  if (status === 'warn') return 'bg-amber-500';
  return 'bg-emerald-500';
}

export function AdminNavBar() {
  const pathname = usePathname();
  const [healthStatus, setHealthStatus] = useState<HealthDotState>(null);

  useEffect(() => {
    setHealthStatus(readCachedHealthStatus());

    const handleUpdate = (ev: Event) => {
      const detail = (ev as CustomEvent<{ overallStatus?: string }>).detail;
      if (
        detail?.overallStatus === 'ok' ||
        detail?.overallStatus === 'warn' ||
        detail?.overallStatus === 'err'
      ) {
        setHealthStatus(detail.overallStatus);
      }
    };

    window.addEventListener('lp-admin-health-updated', handleUpdate);
    return () => {
      window.removeEventListener('lp-admin-health-updated', handleUpdate);
    };
  }, []);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 sm:px-6">
        <div className="max-w-7xl mx-auto flex h-14 items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <Link
              href="/admin"
              className="flex items-center gap-2 font-black text-slate-900 dark:text-white whitespace-nowrap"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white font-black text-xs shadow-xs shrink-0">
                A
              </span>
              <span className="text-sm font-extrabold tracking-tight">LingoPro Quản Trị</span>
            </Link>
            <span className="hidden lg:inline-block text-[11px] font-mono px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 font-semibold">
              Portal
            </span>
          </div>

          <nav
            aria-label="Điều hướng Quản trị"
            className="hidden md:flex items-center gap-1 text-xs font-semibold min-w-0 overflow-x-auto scrollbar-none"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                    active
                      ? item.isHealth
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : item.isHealth
                        ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.isHealth && (
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${
                        active ? 'bg-white' : getDotColor(healthStatus)
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/student"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap transition-colors"
            >
              <GraduationCap className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="hidden sm:inline">Về Học viên</span>
              <span className="sm:hidden">Học viên</span>
            </Link>
          </div>
        </div>
      </header>

      <nav
        aria-label="Điều hướng Quản trị trên di động"
        className="md:hidden overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 flex items-center gap-1 text-xs font-semibold whitespace-nowrap scrollbar-none"
      >
        {ADMIN_NAV_ITEMS.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 rounded-lg shrink-0 transition-colors ${
                active
                  ? item.isHealth
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 text-white'
                  : item.isHealth
                    ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.isHealth && (
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    active ? 'bg-white' : getDotColor(healthStatus)
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
