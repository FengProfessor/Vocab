'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';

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
  { href: '/admin/crm', label: 'CRM', mobileLabel: 'CRM' },
  { href: '/admin/billing', label: 'Doanh thu', mobileLabel: 'Doanh thu' },
  { href: '/admin/challenges', label: 'Thử thách', mobileLabel: 'Thử thách' },
  { href: '/admin/pilot-leads', label: 'Leads', mobileLabel: 'Leads' },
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
  if (status === 'err') return 'bg-[#B91C1C]';
  if (status === 'warn') return 'bg-[#B45309]';
  if (status === 'ok') return 'bg-[#15803D]';
  return 'bg-[#A3A096]';
}

export function AdminNavBar() {
  const pathname = usePathname();
  const [healthStatus, setHealthStatus] = useState<HealthDotState>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        setHealthStatus(readCachedHealthStatus());
      }
    });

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
      active = false;
      window.removeEventListener('lp-admin-health-updated', handleUpdate);
    };
  }, []);

  const isActive = (item: NavItem) => {
    if (item.exact) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#D8D5CC] dark:border-[#2C2C28] bg-white/95 dark:bg-[#181816]/95 backdrop-blur-sm">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 flex h-12 items-center justify-between gap-4">
          <Link
            href="/admin"
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-2 text-[#141413] dark:text-[#F4F3EE] whitespace-nowrap shrink-0"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-[4px] bg-[#141413] text-[#F4F3EE] dark:bg-[#F4F3EE] dark:text-[#141413] font-bold text-[11px] font-mono shrink-0">
              A
            </span>
            <span className="text-sm font-bold tracking-[-0.015em]">LingoPro Quản Trị</span>
          </Link>

          <nav
            aria-label="Điều hướng Quản trị"
            className="hidden md:flex items-center gap-5 h-12 min-w-0 overflow-x-auto scrollbar-none"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex h-12 items-center gap-1.5 border-b-2 text-xs whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#141413] text-[#141413] font-semibold dark:border-[#F4F3EE] dark:text-[#F4F3EE]'
                      : 'border-transparent text-[#57554E] dark:text-[#A3A096] font-medium hover:text-[#141413] dark:hover:text-[#F4F3EE]'
                  }`}
                >
                  {item.isHealth && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${getDotColor(healthStatus)}`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <Link
            href="/student"
            className="inline-flex min-h-[44px] md:min-h-[30px] items-center gap-1 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-transparent px-2.5 text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#F2F1EC] dark:hover:bg-[#232320] whitespace-nowrap shrink-0 transition-colors"
          >
            <span className="hidden sm:inline">Về Học viên</span>
            <span className="sm:hidden">Học viên</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#57554E] dark:text-[#A3A096]" />
          </Link>
        </div>
      </header>

      <div className="md:hidden relative border-b border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]">
        <nav
          aria-label="Điều hướng Quản trị trên di động"
          className="overflow-x-auto px-3 pr-8 flex items-center gap-4 text-xs whitespace-nowrap scrollbar-none"
        >
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 shrink-0 transition-colors ${
                  active
                    ? 'border-[#141413] text-[#141413] font-semibold dark:border-[#F4F3EE] dark:text-[#F4F3EE]'
                    : 'border-transparent text-[#57554E] dark:text-[#A3A096] font-medium'
                }`}
              >
                {item.isHealth && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${getDotColor(healthStatus)}`}
                    aria-hidden="true"
                  />
                )}
                <span>{item.mobileLabel}</span>
              </Link>
            );
          })}
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-white dark:from-[#181816] to-transparent"
        />
      </div>
    </>
  );
}
