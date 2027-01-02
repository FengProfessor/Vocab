'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  RefreshCw,
  Search,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { formatVND } from '@/lib/billing';
import {
  filterAndSortAdminUsers,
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
const PAGE_SIZE = 25;

const FILTER_OPTIONS: readonly { key: AdminUserFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'active', label: 'Đang học' },
  { key: 'today', label: 'Thêm từ hôm nay' },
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

function readInitialOverview(): AdminStatsResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminStatsResponse;
    if (parsed?.success && Array.isArray(parsed.users)) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function formatDateVi(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminStatsResponse | null>(() => readInitialOverview());
  const [isLoading, setIsLoading] = useState<boolean>(() => readInitialOverview() === null);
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
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filter, sortBy]);

  const loadStats = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setIsRefreshing(true);

      try {
        const res = await authFetch(`/api/admin/stats${forceRefresh ? '?refresh=1' : ''}`);
        if (res.status === 401) {
          router.replace('/auth?next=/admin');
          return;
        }
        if (res.status === 403) {
          router.replace('/');
          return;
        }
        if (!res.ok) {
          throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
        }
        const json = (await res.json()) as AdminStatsResponse;
        if (json?.success) {
          setData(json);
          setErrorMsg(null);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
          } catch {
            /* ignore */
          }
          if (json.summary?.health) {
            window.dispatchEvent(
              new CustomEvent('lp-admin-health-updated', {
                detail: {
                  overallStatus: json.summary.health.overallStatus,
                  openCount: json.summary.health.openErrors,
                },
              }),
            );
          }
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được dữ liệu tổng quan.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    void loadStats(false);
  }, [loadStats]);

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
  const newPilotLeads = summary?.newPilotLeads ?? 0;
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

  const filteredUsers = useMemo(
    () => filterAndSortAdminUsers(users, { search: debouncedSearch, filter, sortBy }),
    [users, debouncedSearch, filter, sortBy],
  );
  const paged = useMemo(
    () => paginateAdminUsers(filteredUsers, page, PAGE_SIZE),
    [filteredUsers, page],
  );

  const healthCardTone =
    health.overallStatus === 'err'
      ? 'border-rose-300 bg-rose-50/70 dark:border-rose-900 dark:bg-rose-950/30'
      : health.overallStatus === 'warn'
        ? 'border-amber-300 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
        : 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/25';

  const healthValueText =
    health.overallStatus === 'err'
      ? `${health.openErrors} lỗi`
      : health.overallStatus === 'warn'
        ? `${health.openWarnings} lưu ý`
        : 'Ổn định';

  const healthValueClass =
    health.overallStatus === 'err'
      ? 'text-rose-700 dark:text-rose-400'
      : health.overallStatus === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : 'text-emerald-700 dark:text-emerald-400';

  const launchpadModules = [
    {
      href: '/admin/health',
      title: 'Sức khỏe Web',
      desc: '4 đèn vai trò, quota & AI fix prompt',
      icon: ShieldCheck,
      tone: 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-400',
      badge:
        health.openErrors > 0
          ? { text: `${health.openErrors} lỗi`, cls: 'bg-rose-600 text-white' }
          : health.openWarnings > 0
            ? { text: `${health.openWarnings} lưu ý`, cls: 'bg-amber-500 text-white' }
            : { text: 'Êm', cls: 'bg-emerald-600 text-white' },
    },
    {
      href: '/admin/analytics',
      title: 'Thống kê & Phễu',
      desc: 'Lượt dùng tính năng & phễu VNU Bậc 3',
      icon: BarChart3,
      tone: 'text-indigo-700 bg-indigo-500/10 dark:text-indigo-400',
      badge: vnu7d.totalViews > 0 ? { text: `${vnu7d.totalViews} VNU/7d`, cls: 'bg-indigo-600 text-white' } : null,
    },
    {
      href: '/admin/crm',
      title: 'CRM Học viên',
      desc: 'Vòng đời, đa kỹ năng & lọc học viên thật',
      icon: Users,
      tone: 'text-blue-700 bg-blue-500/10 dark:text-blue-400',
      badge: new7dUsers > 0 ? { text: `+${new7dUsers} / 7d`, cls: 'bg-blue-600 text-white' } : null,
    },
    {
      href: '/admin/billing',
      title: 'Đơn hàng & Doanh thu',
      desc: 'Duyệt chuyển khoản, mã giảm giá & MRR',
      icon: CreditCard,
      tone: 'text-violet-700 bg-violet-500/10 dark:text-violet-400',
      badge: pendingOrders > 0 ? { text: `${pendingOrders} chờ`, cls: 'bg-amber-500 text-white' } : null,
    },
    {
      href: '/admin/challenges',
      title: 'Thử thách',
      desc: 'Quản lý chiến dịch & cam kết học tập',
      icon: Trophy,
      tone: 'text-amber-700 bg-amber-500/10 dark:text-amber-400',
      badge: null,
    },
    {
      href: '/admin/pilot-leads',
      title: 'Lead thử nghiệm',
      desc: 'Khách hàng giáo viên & trường học',
      icon: Building2,
      tone: 'text-sky-700 bg-sky-500/10 dark:text-sky-400',
      badge: newPilotLeads > 0 ? { text: `${newPilotLeads} mới`, cls: 'bg-sky-600 text-white' } : null,
    },
  ];

  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-clip">
      {/* In-page command header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Trung tâm điều hành LingoPro
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Theo dõi nhanh người học, sức khỏe hệ thống, phễu VNU Bậc 3 và doanh thu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data?.meta && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] font-mono text-slate-600 dark:text-slate-300">
              <Zap
                className={`h-3.5 w-3.5 shrink-0 ${
                  isRefreshing ? 'text-indigo-500 animate-spin' : 'text-amber-500'
                }`}
              />
              <span>
                {isRefreshing
                  ? 'Đang làm mới...'
                  : data.meta.cached
                    ? data.meta.stale
                      ? 'Cache SWR (đồng bộ ngầm)'
                      : 'Cache SWR (<5ms)'
                    : `${data.meta.engine === 'rpc' ? 'RPC' : 'Song song'} (${data.meta.tookMs}ms)`}
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={() => void loadStats(true)}
            disabled={isRefreshing}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <Link
            href="/admin/health"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Sức khỏe Web</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading && !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
          <div className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      ) : (
        <>
          {/* 5 Executive KPI Cards */}
          <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tổng học viên
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
                {totalUsers.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                +{new7dUsers} mới 7d · {activeUsers.toLocaleString('vi-VN')} đã học
              </div>
            </div>

            <Link
              href="/admin/health"
              className={`rounded-2xl border p-4 shadow-xs transition-colors hover:brightness-[0.98] ${healthCardTone}`}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Sức khỏe Web
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/70 dark:bg-slate-900/60">
                  <ShieldCheck className={`h-4 w-4 ${healthValueClass}`} />
                </span>
              </div>
              <div className={`text-2xl font-black tabular-nums ${healthValueClass}`}>
                {healthValueText}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                {health.tableReady ? 'Bấm để quét & xem chi tiết' : 'Sẵn sàng kiểm tra trực tiếp'}
              </div>
            </Link>

            <Link
              href="/admin/analytics"
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Phễu VNU 7 ngày
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                  <Target className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
                {vnu7d.totalViews.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {vnu7d.starts} bắt đầu · {vnu7d.completes} xong · {vnu7d.guestSessions} khách
              </div>
            </Link>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Từ vựng &amp; Quiz
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
                  <BookOpen className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
                {totalWords.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                +{wordsToday} hôm nay · {totalQuizzes.toLocaleString('vi-VN')} quiz
              </div>
            </div>

            <Link
              href="/admin/billing"
              className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs hover:border-violet-300 dark:hover:border-violet-700 transition-colors"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Doanh thu &amp; Pro
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CreditCard className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums text-slate-900 dark:text-white truncate">
                {formatVND(paidRevenue)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {proUsers} Pro · {pendingOrders} đơn chờ duyệt
              </div>
            </Link>
          </section>

          {/* 6-Module Quick Launchpad */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {launchpadModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.href}
                  href={mod.href}
                  className="group flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${mod.tone}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 truncate">
                        {mod.title}
                      </span>
                      {mod.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${mod.badge.cls}`}
                        >
                          {mod.badge.text}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {mod.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </section>

          {/* Paginated, searchable & sortable User Activity Table */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Hoạt động người dùng
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hiển thị {paged.startIndex}–{paged.endIndex} / {paged.totalItems} tài khoản
                    {data?.totalSrsReviews
                      ? ` · ${data.totalSrsReviews.toLocaleString('vi-VN')} lượt ôn SRS tích lũy`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative min-w-0 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Tìm tên hoặc email..."
                      className="w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <select
                    aria-label="Sắp xếp người dùng"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as AdminUserSort)}
                    className="min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setFilter(opt.key)}
                    className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors border ${
                      filter === opt.key
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-xs">
                    <th className="text-left px-4 sm:px-5 py-2.5 font-semibold text-slate-500 dark:text-slate-400">
                      Người dùng
                    </th>
                    <th className="text-right px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400">
                      Từ lưu
                    </th>
                    <th className="text-right px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400">
                      Hôm nay
                    </th>
                    <th className="text-right px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400">
                      Quiz
                    </th>
                    <th className="text-right px-3 py-2.5 font-semibold text-slate-500 dark:text-slate-400">
                      Chính xác
                    </th>
                    <th className="text-right px-4 sm:px-5 py-2.5 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      Gần nhất
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paged.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-10 text-center text-slate-500 dark:text-slate-400 text-xs sm:text-sm"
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
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-4 sm:px-5 py-3 min-w-[180px]">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[200px]">
                                {u.full_name || 'Chưa đặt tên'}
                              </span>
                              {u.plan && u.plan !== 'free' && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-bold uppercase shrink-0">
                                  {u.plan}
                                </span>
                              )}
                              {(u.role === 'admin' || u.role === 'teacher') && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-[10px] font-semibold shrink-0">
                                  {u.role === 'admin' ? 'Admin' : 'GV'}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                              {u.email}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                            {u.wordCount}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            <span
                              className={`font-semibold ${
                                u.wordsToday > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            >
                              {u.wordsToday > 0 ? `+${u.wordsToday}` : '—'}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                            {u.quizCount || '—'}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums">
                            {u.quizCount > 0 ? (
                              <span className={`font-bold ${getAccuracyBadgeClass(accPct)}`}>
                                {accPct}%
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 sm:px-5 py-3 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {formatDateVi(u.lastActive)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {paged.totalPages > 1 && (
              <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                  Trang {paged.currentPage} / {paged.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={paged.currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Trước</span>
                  </button>
                  <button
                    type="button"
                    disabled={paged.currentPage >= paged.totalPages}
                    onClick={() => setPage((p) => Math.min(paged.totalPages, p + 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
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
