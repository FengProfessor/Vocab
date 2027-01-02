'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import {
  filterAndSortAdminUsers,
  formatAdminVnd,
  getAccuracyBadgeClass,
  normalizeAccuracyPct,
  paginateAdminUsers,
  type AdminUserFilter,
  type AdminUserSort,
  type AdminUserStat,
} from '@/lib/admin-overview-utils';

interface AdminOverviewSummary {
  totalUsers: number;
  activeUsers: number;
  active7dUsers: number;
  new7dUsers: number;
  proUsers: number;
  paidRevenue: number;
  paidOrders: number;
  pendingOrders: number;
  newPilotLeads: number;
  vnu7d: {
    totalViews: number;
    practiceViews: number;
    examViews: number;
    starts: number;
    completes: number;
    authUsers: number;
    guestSessions: number;
  };
  health: {
    tableReady: boolean;
    openErrors: number;
    openWarnings: number;
    resolvedOrMuted: number;
    lastPatrolAt: string | null;
    overallStatus: 'ok' | 'warn' | 'err';
  };
}

interface AdminStatsResponse {
  success: boolean;
  users: AdminUserStat[];
  totalWords: number;
  wordsToday?: number;
  totalQuizzes: number;
  totalSrsReviews?: number;
  summary?: AdminOverviewSummary;
  meta?: {
    engine: 'rpc' | 'parallel_fallback';
    cached: boolean;
    stale: boolean;
    tookMs: number;
    generatedAt: string;
  };
}

const CACHE_KEY = 'lp:admin:overview:v2';
const HEALTH_CACHE_KEY = 'lp:admin:health-watchdog:v1';
const PAGE_SIZE = 25;

const FILTER_OPTIONS: readonly { key: AdminUserFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'active', label: 'Đang học' },
  { key: 'today', label: 'Hôm nay' },
  { key: 'no_words', label: 'Chưa có từ' },
  { key: 'staff', label: 'Admin / GV' },
];

const SORT_OPTIONS: readonly { key: AdminUserSort; label: string }[] = [
  { key: 'last_active', label: 'Hoạt động gần nhất' },
  { key: 'words_desc', label: 'Nhiều từ nhất' },
  { key: 'today_desc', label: 'Thêm hôm nay' },
  { key: 'quizzes_desc', label: 'Nhiều quiz nhất' },
  { key: 'accuracy_desc', label: 'Độ chính xác cao' },
  { key: 'newest', label: 'Mới đăng ký' },
];

function formatDateVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

type HealthStatus = 'ok' | 'warn' | 'err';

function readCachedWatchdogStatus(): HealthStatus | null {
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

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminStatsResponse | null>(null);
  const [watchdogOverrideStatus, setWatchdogOverrideStatus] = useState<HealthStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState<AdminUserFilter>('all');
  const [sortBy, setSortBy] = useState<AdminUserSort>('last_active');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchOverview = useCallback(
    async (forceRefresh: boolean) => {
      const res = await authFetch(`/api/admin/stats${forceRefresh ? '?refresh=1' : ''}`);
      if (res.status === 401) {
        router.replace('/auth?next=/admin');
        return null;
      }
      if (res.status === 403) {
        router.replace('/');
        return null;
      }
      if (!res.ok) {
        throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
      }
      return (await res.json()) as AdminStatsResponse;
    },
    [router],
  );

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      // Hydrate cached data inside effect (never in useState initializer) to avoid React #418
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as AdminStatsResponse;
          if (parsed?.success && Array.isArray(parsed.users)) {
            setData(parsed);
            setIsLoading(false);
          }
        }
        const wd = readCachedWatchdogStatus();
        if (wd && !cancelled) {
          setWatchdogOverrideStatus(wd);
        }
      } catch {
        /* ignore */
      }

      try {
        const json = await fetchOverview(false);
        if (!cancelled && json?.success) {
          setData(json);
          setErrorMsg(null);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
          } catch {
            /* ignore */
          }
          const wdCached = readCachedWatchdogStatus();
          const effectiveStatus = wdCached ?? json.summary?.health?.overallStatus;
          if (effectiveStatus) {
            setWatchdogOverrideStatus(effectiveStatus);
            window.dispatchEvent(
              new CustomEvent('lp-admin-health-updated', {
                detail: {
                  overallStatus: effectiveStatus,
                  openCount: json.summary?.health?.openErrors ?? 0,
                },
              }),
            );
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được dữ liệu tổng quan.');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [fetchOverview]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const json = await fetchOverview(true);
      if (json?.success) {
        setData(json);
        setErrorMsg(null);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
        } catch {
          /* ignore */
        }
        if (json.summary?.health) {
          const nextStatus = readCachedWatchdogStatus() ?? json.summary.health.overallStatus;
          setWatchdogOverrideStatus(nextStatus);
          window.dispatchEvent(
            new CustomEvent('lp-admin-health-updated', {
              detail: {
                overallStatus: nextStatus,
                openCount: json.summary.health.openErrors,
              },
            }),
          );
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được dữ liệu tổng quan.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const users = useMemo(() => data?.users ?? [], [data?.users]);
  const summary = data?.summary;

  const totalUsers = summary?.totalUsers ?? users.length;
  const activeUsers =
    summary?.activeUsers ??
    users.filter((u) => u.wordCount > 0 || u.quizCount > 0 || (u.srsReviews ?? 0) > 0).length;
  const new7dUsers = summary?.new7dUsers ?? 0;
  const proUsers = summary?.proUsers ?? 0;
  const totalWords = data?.totalWords ?? 0;
  const wordsToday = data?.wordsToday ?? users.reduce((s, u) => s + (u.wordsToday || 0), 0);
  const totalQuizzes = data?.totalQuizzes ?? 0;
  const paidRevenue = summary?.paidRevenue ?? 0;
  const pendingOrders = summary?.pendingOrders ?? 0;
  const vnu7d = summary?.vnu7d ?? {
    totalViews: 0,
    practiceViews: 0,
    examViews: 0,
    starts: 0,
    completes: 0,
    authUsers: 0,
    guestSessions: 0,
  };
  const health = summary?.health ?? {
    tableReady: false,
    openErrors: 0,
    openWarnings: 0,
    resolvedOrMuted: 0,
    lastPatrolAt: null,
    overallStatus: 'ok' as const,
  };

  // Single consistent health status synced with navbar dot & /admin/health cache
  const effectiveHealthStatus: HealthStatus = watchdogOverrideStatus ?? health.overallStatus;
  const healthDotClass =
    effectiveHealthStatus === 'err'
      ? 'bg-[#B91C1C]'
      : effectiveHealthStatus === 'warn'
        ? 'bg-[#B45309]'
        : 'bg-[#15803D]';
  const healthLabelClass =
    effectiveHealthStatus === 'err'
      ? 'text-[#B91C1C] dark:text-[#F87171]'
      : effectiveHealthStatus === 'warn'
        ? 'text-[#B45309] dark:text-[#FBBF24]'
        : 'text-[#15803D] dark:text-[#4ADE80]';
  const healthText =
    effectiveHealthStatus === 'err'
      ? health.openErrors > 0
        ? `${health.openErrors} lỗi`
        : 'Cần sửa'
      : effectiveHealthStatus === 'warn'
        ? health.openWarnings > 0
          ? `${health.openWarnings} lưu ý`
          : 'Chờ rà lại'
        : 'Ổn định';
  const healthSubText =
    effectiveHealthStatus === 'err'
      ? 'Mở bảng sự cố ngay'
      : effectiveHealthStatus === 'warn'
        ? 'Có mục phản hồi chậm'
        : health.tableReady
          ? '4 vai trò đang êm'
          : 'Bấm để quét trực tiếp';

  const filteredUsers = useMemo(
    () => filterAndSortAdminUsers(users, { search: debouncedSearch, filter, sortBy }),
    [users, debouncedSearch, filter, sortBy],
  );
  const paged = useMemo(
    () => paginateAdminUsers(filteredUsers, page, PAGE_SIZE),
    [filteredUsers, page],
  );

  const metaTag = data?.meta
    ? data.meta.cached
      ? data.meta.stale
        ? 'SWR đang đồng bộ'
        : 'SWR'
      : `${data.meta.engine === 'rpc' ? 'RPC' : 'REST'} ${data.meta.tookMs.toLocaleString('vi-VN')} ms`
    : null;

  return (
    <main className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4 overflow-x-clip">
      {/* Compact 1-row command header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold leading-[1.3] tracking-[-0.018em] text-balance overflow-visible py-0.5">
            Tổng quan
          </h1>
          <span className="text-xs font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
            {data
              ? `${totalUsers.toLocaleString('vi-VN')} tài khoản${metaTag ? ` · ${metaTag}` : ''}`
              : 'Đang đồng bộ...'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleManualRefresh()}
          disabled={isRefreshing}
          className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-3 text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1] dark:hover:bg-[#232320] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-[4px] border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#2A1515] px-3.5 py-2.5 text-xs text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading && !data ? (
        <div className="space-y-4">
          <div className="h-24 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
          <div className="h-80 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
        </div>
      ) : (
        <>
          {/* Unified 1px hairline KPI ledger (Keisen) */}
          <section
            aria-label="Chỉ số tổng quan"
            className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28] border border-[#D8D5CC] dark:border-[#2C2C28] rounded-[6px] overflow-hidden"
          >
            <Link
              href="/admin/crm"
              className="group bg-white dark:bg-[#181816] hover:bg-[#FAF9F5] dark:hover:bg-[#1E1E1B] p-3 sm:p-3.5 transition-colors flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                  Học viên
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A3A096] group-hover:text-[#141413] dark:group-hover:text-[#F4F3EE] shrink-0 transition-colors" />
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums leading-[1.2] text-[#141413] dark:text-[#F4F3EE]">
                {totalUsers.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                +{new7dUsers.toLocaleString('vi-VN')} mới 7d · {activeUsers.toLocaleString('vi-VN')} đã học
              </div>
            </Link>

            <Link
              href="/admin/health"
              className="group bg-white dark:bg-[#181816] hover:bg-[#FAF9F5] dark:hover:bg-[#1E1E1B] p-3 sm:p-3.5 transition-colors flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                  Sức khỏe Web
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A3A096] group-hover:text-[#141413] dark:group-hover:text-[#F4F3EE] shrink-0 transition-colors" />
              </div>
              <div className={`inline-flex items-center gap-2 text-xl sm:text-2xl font-bold leading-[1.2] ${healthLabelClass}`}>
                <span className={`h-2 w-2 rounded-full shrink-0 ${healthDotClass}`} aria-hidden="true" />
                <span>{healthText}</span>
              </div>
              <div className="text-[11px] font-mono text-[#57554E] dark:text-[#A3A096]">
                {healthSubText}
              </div>
            </Link>

            <Link
              href="/admin/analytics"
              className="group bg-white dark:bg-[#181816] hover:bg-[#FAF9F5] dark:hover:bg-[#1E1E1B] p-3 sm:p-3.5 transition-colors flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                  VNU Bậc 3 (7d)
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A3A096] group-hover:text-[#141413] dark:group-hover:text-[#F4F3EE] shrink-0 transition-colors" />
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums leading-[1.2] text-[#0F4C81] dark:text-[#60A5FA]">
                {vnu7d.totalViews.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {vnu7d.starts} bắt đầu · {vnu7d.completes} xong · {vnu7d.guestSessions} khách
              </div>
            </Link>

            <div className="bg-white dark:bg-[#181816] p-3 sm:p-3.5 flex flex-col justify-between gap-1.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                Từ vựng &amp; Quiz
              </span>
              <div className="text-xl sm:text-2xl font-bold tabular-nums leading-[1.2] text-[#141413] dark:text-[#F4F3EE]">
                {totalWords.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                +{wordsToday.toLocaleString('vi-VN')} hôm nay · {totalQuizzes.toLocaleString('vi-VN')} quiz
              </div>
            </div>

            <Link
              href="/admin/billing"
              className="group col-span-2 lg:col-span-1 bg-white dark:bg-[#181816] hover:bg-[#FAF9F5] dark:hover:bg-[#1E1E1B] p-3 sm:p-3.5 transition-colors flex flex-col justify-between gap-1.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                  Doanh thu &amp; Pro
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A3A096] group-hover:text-[#141413] dark:group-hover:text-[#F4F3EE] shrink-0 transition-colors" />
              </div>
              <div className="text-xl sm:text-2xl font-bold tabular-nums leading-[1.2] text-[#141413] dark:text-[#F4F3EE] truncate">
                {formatAdminVnd(paidRevenue)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {proUsers.toLocaleString('vi-VN')} Pro · {pendingOrders.toLocaleString('vi-VN')} chờ duyệt
              </div>
            </Link>
          </section>

          {/* Compact User Activity Ledger */}
          <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <div className="px-3.5 sm:px-4 py-3 border-b border-[#D8D5CC] dark:border-[#2C2C28] space-y-2.5">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h2 className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                    Hoạt động người dùng
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                    {paged.startIndex.toLocaleString('vi-VN')}–{paged.endIndex.toLocaleString('vi-VN')} / {paged.totalItems.toLocaleString('vi-VN')}
                    {data?.totalSrsReviews
                      ? ` · ${data.totalSrsReviews.toLocaleString('vi-VN')} lượt ôn SRS`
                      : ''}
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative min-w-0 sm:w-52">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7A776D]" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Tìm tên hoặc email..."
                      className="w-full min-h-[44px] sm:min-h-[34px] rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#FAF9F5] dark:bg-[#111110] pl-8 pr-2.5 text-base sm:text-xs text-[#141413] dark:text-[#F4F3EE] placeholder:text-[#7A776D] focus:outline-none focus:border-[#0F4C81]"
                    />
                  </div>
                  <select
                    aria-label="Sắp xếp người dùng"
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value as AdminUserSort);
                      setPage(1);
                    }}
                    className="min-h-[44px] sm:min-h-[34px] rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#FAF9F5] dark:bg-[#111110] px-2.5 text-base sm:text-xs font-medium text-[#141413] dark:text-[#F4F3EE] focus:outline-none focus:border-[#0F4C81]"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {FILTER_OPTIONS.map((opt) => {
                  const active = filter === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setFilter(opt.key);
                        setPage(1);
                      }}
                      className={`min-h-[44px] sm:min-h-[30px] px-2.5 rounded-[4px] text-xs font-medium border transition-colors ${
                        active
                          ? 'bg-[#141413] text-[#F4F3EE] border-[#141413] dark:bg-[#F4F3EE] dark:text-[#141413] dark:border-[#F4F3EE]'
                          : 'bg-white dark:bg-[#181816] text-[#57554E] dark:text-[#A3A096] border-[#D8D5CC] dark:border-[#2C2C28] hover:text-[#141413] dark:hover:text-[#F4F3EE]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop dense ledger table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#D8D5CC] dark:border-[#2C2C28] bg-[#EAE8E1]/65 dark:bg-[#1F1F1D] text-[11px] uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                    <th className="text-left px-4 py-2 font-medium">Người dùng</th>
                    <th className="text-right px-3 py-2 font-medium">Từ lưu</th>
                    <th className="text-right px-3 py-2 font-medium">Hôm nay</th>
                    <th className="text-right px-3 py-2 font-medium">Quiz</th>
                    <th className="text-right px-3 py-2 font-medium">Chính xác</th>
                    <th className="text-right px-4 py-2 font-medium whitespace-nowrap">Gần nhất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                  {paged.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-[#57554E] dark:text-[#A3A096]"
                      >
                        Không tìm thấy tài khoản phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    paged.rows.map((u) => {
                      const accPct = u.quizCount > 0 ? normalizeAccuracyPct(u.avgAccuracy) : 0;
                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D] transition-colors"
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-[#141413] dark:text-[#F4F3EE] truncate max-w-[240px]">
                                {u.full_name || 'Chưa đặt tên'}
                              </span>
                              {u.plan && u.plan !== 'free' && (
                                <span className="px-1.5 py-px rounded-[2px] border border-[#0F4C81]/30 bg-[#0F4C81]/8 text-[#0F4C81] dark:text-[#60A5FA] text-[10px] font-mono font-semibold uppercase shrink-0">
                                  {u.plan}
                                </span>
                              )}
                              {(u.role === 'admin' || u.role === 'teacher') && (
                                <span className="px-1.5 py-px rounded-[2px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#F2F1EC] dark:bg-[#232320] text-[#57554E] dark:text-[#A3A096] text-[10px] font-mono font-medium shrink-0">
                                  {u.role === 'admin' ? 'Admin' : 'GV'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[#7A776D] dark:text-[#78756C] truncate max-w-[300px]">
                              {u.email}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#141413] dark:text-[#F4F3EE]">
                            {u.wordCount.toLocaleString('vi-VN')}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {u.wordsToday > 0 ? (
                              <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                                +{u.wordsToday.toLocaleString('vi-VN')}
                              </span>
                            ) : (
                              <span className="text-[#A3A096]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                            {u.quizCount > 0 ? u.quizCount.toLocaleString('vi-VN') : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {u.quizCount > 0 ? (
                              <span className={`font-semibold ${getAccuracyBadgeClass(accPct)}`}>
                                {accPct}%
                              </span>
                            ) : (
                              <span className="text-[#A3A096]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-[11px] tabular-nums text-[#57554E] dark:text-[#A3A096] whitespace-nowrap">
                            {formatDateVi(u.lastActive)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked ledger rows (zero horizontal scroll at 390x844) */}
            <div className="md:hidden divide-y divide-[#E3E0D8] dark:divide-[#262623]">
              {paged.rows.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-[#57554E] dark:text-[#A3A096]">
                  Không tìm thấy tài khoản phù hợp với bộ lọc hiện tại.
                </div>
              ) : (
                paged.rows.map((u) => {
                  const accPct = u.quizCount > 0 ? normalizeAccuracyPct(u.avgAccuracy) : 0;
                  return (
                    <div key={u.id} className="px-3.5 py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                          <span className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EE] truncate max-w-[200px]">
                            {u.full_name || 'Chưa đặt tên'}
                          </span>
                          {u.plan && u.plan !== 'free' && (
                            <span className="px-1.5 py-px rounded-[2px] border border-[#0F4C81]/30 bg-[#0F4C81]/8 text-[#0F4C81] dark:text-[#60A5FA] text-[10px] font-mono font-semibold uppercase">
                              {u.plan}
                            </span>
                          )}
                          {(u.role === 'admin' || u.role === 'teacher') && (
                            <span className="px-1.5 py-px rounded-[2px] border border-[#D8D5CC] bg-[#F2F1EC] dark:bg-[#232320] text-[#57554E] text-[10px] font-mono">
                              {u.role === 'admin' ? 'Admin' : 'GV'}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#7A776D] shrink-0">
                          {formatDateVi(u.lastActive)}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-[#7A776D] dark:text-[#78756C] truncate">
                        {u.email}
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                        <div>
                          Từ:{' '}
                          <strong className="text-[#141413] dark:text-[#F4F3EE]">
                            {u.wordCount.toLocaleString('vi-VN')}
                          </strong>
                          {u.wordsToday > 0 && (
                            <span className="text-[#15803D] dark:text-[#4ADE80]">
                              {' '}
                              (+{u.wordsToday})
                            </span>
                          )}
                        </div>
                        <div>
                          Quiz:{' '}
                          <strong className="text-[#141413] dark:text-[#F4F3EE]">
                            {u.quizCount > 0 ? u.quizCount.toLocaleString('vi-VN') : '—'}
                          </strong>
                        </div>
                        <div className="text-right">
                          {u.quizCount > 0 ? (
                            <strong className={getAccuracyBadgeClass(accPct)}>{accPct}%</strong>
                          ) : (
                            '—'
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {paged.totalPages > 1 && (
              <div className="px-3.5 sm:px-4 py-2.5 border-t border-[#D8D5CC] dark:border-[#2C2C28] bg-[#FAF9F5] dark:bg-[#141413] flex items-center justify-between gap-2 text-xs">
                <span className="font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                  Trang {paged.currentPage} / {paged.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={paged.currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-2.5 font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1] disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Trước</span>
                  </button>
                  <button
                    type="button"
                    disabled={paged.currentPage >= paged.totalPages}
                    onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                    className="inline-flex min-h-[44px] sm:min-h-[30px] items-center gap-1 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-2.5 font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1] disabled:opacity-40 transition-colors"
                  >
                    <span>Sau</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
