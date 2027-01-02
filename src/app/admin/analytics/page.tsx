'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { formatCompletionRatio, humanizePopupAction } from '@/lib/admin-overview-utils';
import type { FeatureCategory } from '@/lib/feature-analytics';
import type { StudyFunnelReport } from '@/lib/study-funnel-truth';

interface FeatureUsageStat {
  key: string;
  label: string;
  emoji: string;
  category: FeatureCategory;
  events: number;
  views: number;
  clicks: number;
  starts: number;
  completes: number;
  uniqueUsers: number;
  uniqueSessions: number;
  lastUsedAt: string | null;
  sharePct: number;
  startRatePct?: number | null;
  completionRatePct?: number | null;
}

interface ReviewModeStat {
  mode: string;
  events: number;
  starts: number;
  completes: number;
  uniqueUsers: number;
}

interface PopupActionStat {
  mode: string;
  clicks: number;
  uniqueUsers: number;
}

interface HistoricalTableStat {
  key: string;
  label: string;
  table: string;
  totalRows: number;
  recentRows: number;
  recentUsers: number;
  recentCapped?: boolean;
  totalEstimated?: boolean;
  ok: boolean;
}

interface DailySeriesPoint {
  date: string;
  events: number;
  users: number;
}

interface VnuInsightsStat {
  totalViews: number;
  catalogViews: number;
  practiceViews: number;
  examViews: number;
  starts: number;
  completes: number;
  explainClicks: number;
  writingEvalClicks: number;
  authUsers: number;
  guestSessions: number;
  topExams: Array<{
    examId: string;
    totalViews: number;
    practiceViews: number;
    examViews: number;
  }>;
}

interface FeatureUsageResponse {
  success: boolean;
  days: 7 | 30 | 90;
  includeInternal?: boolean;
  generatedAt: string;
  cached?: boolean;
  stale?: boolean;
  eventsTableAvailable: boolean;
  summary: {
    totalEvents: number;
    productEvents: number;
    popupClicks: number;
    uniqueUsers: number;
    uniqueSessions: number;
    anonymousSessions?: number;
    realLearnerEvents?: number;
    anonymousEvents?: number;
    excludedInternalEvents?: number;
    excludedAccountsCount?: number;
    activeFeaturesCount: number;
    totalProductFeatures: number;
    unusedProductFeaturesCount: number;
  };
  features: FeatureUsageStat[];
  unusedFeatures: Array<{
    key: string;
    label: string;
    emoji: string;
    category: FeatureCategory;
  }>;
  reviewModes: ReviewModeStat[];
  popupActions: PopupActionStat[];
  dailySeries: DailySeriesPoint[];
  historicalAdoption: HistoricalTableStat[];
  studyFunnel?: StudyFunnelReport;
  vnuInsights?: VnuInsightsStat;
}

const CACHE_KEY_PREFIX = 'lp:admin:feature-usage:v1:';

const CATEGORY_LABEL: Record<FeatureCategory, string> = {
  core: 'Cốt lõi',
  practice: 'Luyện tập',
  exam: 'Luyện thi',
  vault: 'Kho từ',
};

const REVIEW_MODE_LABEL: Record<string, string> = {
  flashcard: 'Flashcard',
  mixed: 'Hỗn hợp',
  cloze: 'Điền từ (Cloze)',
  listen: 'Nghe viết',
  mcq_en_vi: 'Trắc nghiệm Anh–Việt',
  mcq_vi_en: 'Trắc nghiệm Việt–Anh',
  typing: 'Gõ từ',
  custom: 'Tùy chọn',
};

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return 'Chưa có';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getFunnelPctClass(pct: number | null): string {
  if (pct === null) return 'text-[#7A776D]';
  if (pct >= 60) return 'text-[#15803D] dark:text-[#4ADE80]';
  if (pct >= 30) return 'text-[#B45309] dark:text-[#FBBF24]';
  return 'text-[#B91C1C] dark:text-[#F87171]';
}

export default function AdminFeatureAnalyticsPage() {
  const router = useRouter();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [includeInternal, setIncludeInternal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeatureCategory>('all');
  const [showEmptyFunnel, setShowEmptyFunnel] = useState(false);
  const [data, setData] = useState<FeatureUsageResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAnalytics = useCallback(
    async (targetDays: 7 | 30 | 90, incInternal: boolean, forceRefresh: boolean) => {
      const qs = `days=${targetDays}${incInternal ? '&includeInternal=1' : ''}${
        forceRefresh ? '&refresh=1' : ''
      }`;
      const res = await authFetch(`/api/admin/feature-usage?${qs}`);
      if (res.status === 401) {
        router.replace('/auth?next=/admin/analytics');
        return null;
      }
      if (res.status === 403) {
        router.replace('/');
        return null;
      }
      if (!res.ok) {
        throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
      }
      return (await res.json()) as FeatureUsageResponse;
    },
    [router],
  );

  useEffect(() => {
    let cancelled = false;
    const storageKey = `${CACHE_KEY_PREFIX}${days}:${includeInternal ? '1' : '0'}`;

    const run = async () => {
      // Hydrate inside effect (never in useState initializer) to avoid React #418
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as FeatureUsageResponse;
          if (parsed?.success) {
            setData(parsed);
            setIsLoading(false);
          }
        }
      } catch {
        /* ignore */
      }

      try {
        const json = await fetchAnalytics(days, includeInternal, false);
        if (!cancelled && json?.success) {
          setData(json);
          setErrorMsg(null);
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(json));
          } catch {
            /* ignore */
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Không tải được dữ liệu thống kê.');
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
  }, [days, includeInternal, fetchAnalytics]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    const storageKey = `${CACHE_KEY_PREFIX}${days}:${includeInternal ? '1' : '0'}`;
    try {
      const json = await fetchAnalytics(days, includeInternal, true);
      if (json?.success) {
        setData(json);
        setErrorMsg(null);
        try {
          sessionStorage.setItem(storageKey, JSON.stringify(json));
        } catch {
          /* ignore */
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không tải được dữ liệu thống kê.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const productFeatures = (data?.features ?? []).filter((f) => f.key !== 'popup_action');
  const filteredFeatures =
    categoryFilter === 'all'
      ? productFeatures
      : productFeatures.filter((f) => f.category === categoryFilter);
  const maxFeatureEvents = Math.max(1, ...productFeatures.map((f) => f.events));
  const recentDaily = (data?.dailySeries ?? []).slice(-14);
  const maxDailyEvents = Math.max(1, ...recentDaily.map((d) => d.events));

  const funnelModules = data?.studyFunnel?.modules ?? [];
  const activeFunnelModules = funnelModules.filter((m) => m.viewActors > 0 || m.startActors > 0);
  const emptyFunnelCount = funnelModules.length - activeFunnelModules.length;
  const visibleFunnelModules = showEmptyFunnel ? funnelModules : activeFunnelModules;

  return (
    <main className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4 overflow-x-clip">
      {/* Compact 1-row header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold leading-[1.3] tracking-[-0.018em] text-balance overflow-visible py-0.5">
            Thống kê tính năng
          </h1>
          {data && (
            <span className="text-xs font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
              {formatDateTimeVi(data.generatedAt)}
              {data.cached ? (data.stale ? ' · SWR cũ' : ' · SWR') : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            aria-pressed={!includeInternal}
            onClick={() => setIncludeInternal((v) => !v)}
            className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center rounded-[4px] border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              !includeInternal
                ? 'bg-[#141413] text-[#F4F3EE] border-[#141413] dark:bg-[#F4F3EE] dark:text-[#141413]'
                : 'bg-white dark:bg-[#181816] text-[#57554E] dark:text-[#A3A096] border-[#D8D5CC] dark:border-[#2C2C28]'
            }`}
          >
            {!includeInternal ? 'Chỉ học viên thật' : 'Gồm cả test / GV'}
          </button>

          <div className="inline-flex rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-mono font-medium transition-colors whitespace-nowrap ${
                  days === d
                    ? 'bg-[#141413] text-[#F4F3EE] dark:bg-[#F4F3EE] dark:text-[#141413]'
                    : 'text-[#57554E] dark:text-[#A3A096] hover:text-[#141413]'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-3 text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1] dark:hover:bg-[#232320] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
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
          <div className="h-64 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
        </div>
      ) : data ? (
        <>
          {!data.eventsTableAvailable && (
            <div className="rounded-[4px] border border-[#B45309]/35 bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#78350F] flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Bảng sự kiện mới chưa có dữ liệu — đang hiển thị số liệu lịch sử từ các bảng gốc.
              </span>
            </div>
          )}

          {/* Unified 4-cell KPI ledger */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28] border border-[#D8D5CC] dark:border-[#2C2C28] rounded-[6px] overflow-hidden">
            <div className="bg-white dark:bg-[#181816] p-3.5 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                Tổng lượt ({data.days}d)
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]">
                {data.summary.totalEvents.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {data.summary.productEvents.toLocaleString('vi-VN')} tính năng ·{' '}
                {data.summary.popupClicks.toLocaleString('vi-VN')} pop-up
              </div>
            </div>

            <div className="bg-white dark:bg-[#181816] p-3.5 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                Người học &amp; Phiên
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]">
                {data.summary.uniqueUsers.toLocaleString('vi-VN')}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {data.summary.uniqueSessions.toLocaleString('vi-VN')} phiên (
                {(data.summary.anonymousSessions ?? 0).toLocaleString('vi-VN')} khách) · lọc{' '}
                {(data.summary.excludedInternalEvents ?? 0).toLocaleString('vi-VN')}
              </div>
            </div>

            <div className="bg-white dark:bg-[#181816] p-3.5 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                Độ phủ tính năng
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE]">
                {data.summary.activeFeaturesCount}/{data.summary.totalProductFeatures}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {data.summary.unusedProductFeaturesCount} chưa phát sinh lượt
              </div>
            </div>

            <div className="bg-white dark:bg-[#181816] p-3.5 space-y-1">
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                Tính năng đứng đầu
              </div>
              <div className="text-base sm:text-lg font-bold leading-[1.3] text-[#0F4C81] dark:text-[#60A5FA] truncate">
                {productFeatures[0] && productFeatures[0].events > 0
                  ? productFeatures[0].label
                  : 'Chưa có dữ liệu'}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                {productFeatures[0] && productFeatures[0].events > 0
                  ? `${productFeatures[0].events.toLocaleString('vi-VN')} lượt (${productFeatures[0].sharePct.toLocaleString('vi-VN')}%)`
                  : '—'}
              </div>
            </div>
          </section>

          {/* VNU Bậc 3 Funnel & Top Exams */}
          {data.vnuInsights && (
            <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28] flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Phễu VNU Bậc 3 ({data.days}d)
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                  {data.vnuInsights.authUsers.toLocaleString('vi-VN')} học viên đăng nhập ·{' '}
                  {data.vnuInsights.guestSessions.toLocaleString('vi-VN')} phiên khách
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-px bg-[#E3E0D8] dark:bg-[#262623] border-b border-[#D8D5CC] dark:border-[#2C2C28]">
                {[
                  { label: 'Tổng xem', value: data.vnuInsights.totalViews.toLocaleString('vi-VN') },
                  { label: 'Luyện tập', value: data.vnuInsights.practiceViews.toLocaleString('vi-VN') },
                  { label: 'Thi thử', value: data.vnuInsights.examViews.toLocaleString('vi-VN') },
                  { label: 'Bắt đầu', value: data.vnuInsights.starts.toLocaleString('vi-VN') },
                  { label: 'Nộp xong', value: data.vnuInsights.completes.toLocaleString('vi-VN') },
                  {
                    label: 'Giải thích / AI',
                    value: `${data.vnuInsights.explainClicks} / ${data.vnuInsights.writingEvalClicks}`,
                  },
                ].map((c) => (
                  <div key={c.label} className="bg-white dark:bg-[#181816] px-3 py-2.5">
                    <div className="text-[10px] font-medium uppercase tracking-[0.05em] text-[#7A776D]">
                      {c.label}
                    </div>
                    <div className="text-base font-bold font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE] mt-0.5">
                      {c.value}
                    </div>
                  </div>
                ))}
              </div>

              {data.vnuInsights.topExams.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E3E0D8] dark:border-[#262623] bg-[#EAE8E1]/55 dark:bg-[#1F1F1D] text-[11px] uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                        <th className="text-left px-4 py-2 font-medium">Mã đề VNU Bậc 3</th>
                        <th className="text-right px-3 py-2 font-medium">Tổng xem</th>
                        <th className="text-right px-3 py-2 font-medium">Luyện tập</th>
                        <th className="text-right px-4 py-2 font-medium">Thi thử</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                      {data.vnuInsights.topExams.map((ex) => (
                        <tr key={ex.examId} className="hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D]">
                          <td className="px-4 py-2 font-mono text-[11px] font-medium text-[#141413] dark:text-[#F4F3EE]">
                            {ex.examId}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {ex.totalViews.toLocaleString('vi-VN')}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F4C81] dark:text-[#60A5FA]">
                            {ex.practiceViews.toLocaleString('vi-VN')}
                          </td>
                          <td className="px-4 py-2 text-right font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                            {ex.examViews.toLocaleString('vi-VN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* 14-day Trend Bar Chart */}
          {recentDaily.length > 0 && (
            <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] p-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Xu hướng 14 ngày gần nhất
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#7A776D]">
                  Đỉnh: {maxDailyEvents.toLocaleString('vi-VN')} lượt/ngày
                </span>
              </div>
              <div className="flex items-end gap-1.5 h-24 pt-2 border-b border-[#E3E0D8] dark:border-[#262623]">
                {recentDaily.map((pt) => {
                  const pct = Math.max(4, Math.round((pt.events / maxDailyEvents) * 100));
                  return (
                    <div
                      key={pt.date}
                      className="flex-1 flex flex-col items-center justify-end h-full gap-1 group"
                      title={`${pt.date}: ${pt.events.toLocaleString('vi-VN')} lượt · ${pt.users.toLocaleString('vi-VN')} người`}
                    >
                      <div
                        className="w-full rounded-t-[2px] bg-[#0F4C81]/80 group-hover:bg-[#0F4C81] transition-colors"
                        style={{ height: `${pt.events > 0 ? pct : 2}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#7A776D]">
                <span>{recentDaily[0]?.date.slice(5)}</span>
                <span>{recentDaily[recentDaily.length - 1]?.date.slice(5)}</span>
              </div>
            </section>
          )}

          {/* Compact Study Completion Funnel Ledger (replaces 12 tall empty cards) */}
          {data.studyFunnel && (
            <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Phễu hoàn thành bài học ({data.days}d)
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                  Mở: {data.studyFunnel.totalViewActors.toLocaleString('vi-VN')} · Bắt đầu:{' '}
                  {data.studyFunnel.totalStartActors.toLocaleString('vi-VN')} · Xong:{' '}
                  {data.studyFunnel.totalCompleteActors.toLocaleString('vi-VN')}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E3E0D8] dark:border-[#262623] bg-[#EAE8E1]/55 dark:bg-[#1F1F1D] text-[11px] uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                      <th className="text-left px-4 py-2 font-medium">Module học tập</th>
                      <th className="text-right px-3 py-2 font-medium">Mở</th>
                      <th className="text-right px-3 py-2 font-medium">Bắt đầu</th>
                      <th className="text-right px-3 py-2 font-medium">Xong</th>
                      <th className="text-right px-4 py-2 font-medium">Tỷ lệ xong</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                    {visibleFunnelModules.map((m) => (
                      <tr key={m.key} className="hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D]">
                        <td className="px-4 py-2 font-medium text-[#141413] dark:text-[#F4F3EE]">
                          {m.label}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#57554E]">
                          {m.viewActors.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#0F4C81] dark:text-[#60A5FA]">
                          {m.startActors.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          {m.completeActors.toLocaleString('vi-VN')}
                        </td>
                        <td className={`px-4 py-2 text-right font-mono tabular-nums font-semibold ${getFunnelPctClass(m.startToCompletePct)}`}>
                          {m.startToCompletePct !== null
                            ? `${m.startToCompletePct.toLocaleString('vi-VN')}%`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {emptyFunnelCount > 0 && (
                <div className="px-4 py-2 border-t border-[#E3E0D8] dark:border-[#262623] bg-[#FAF9F5] dark:bg-[#141413]">
                  <button
                    type="button"
                    onClick={() => setShowEmptyFunnel((v) => !v)}
                    className="min-h-[36px] sm:min-h-[28px] text-xs font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline"
                  >
                    {showEmptyFunnel
                      ? 'Thu gọn các module chưa có lượt'
                      : `Hiện thêm ${emptyFunnelCount} module chưa có lượt`}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Feature Ranking Table (single source of truth; duplicate unused banner removed) */}
          <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28] flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                Xếp hạng {productFeatures.length} tính năng
              </h2>
              <div className="flex flex-wrap items-center gap-1">
                {(['all', 'core', 'practice', 'exam', 'vault'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[38px] sm:min-h-[28px] px-2.5 rounded-[4px] border text-xs font-medium transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#141413] text-[#F4F3EE] border-[#141413] dark:bg-[#F4F3EE] dark:text-[#141413]'
                        : 'bg-white dark:bg-[#181816] text-[#57554E] border-[#D8D5CC] dark:border-[#2C2C28] hover:text-[#141413]'
                    }`}
                  >
                    {cat === 'all' ? 'Tất cả' : CATEGORY_LABEL[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E3E0D8] dark:border-[#262623] bg-[#EAE8E1]/55 dark:bg-[#1F1F1D] text-[11px] uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                    <th className="text-left px-4 py-2 font-medium">Tính năng</th>
                    <th className="text-left px-3 py-2 font-medium hidden sm:table-cell">Nhóm</th>
                    <th className="text-right px-3 py-2 font-medium">Lượt</th>
                    <th className="text-right px-3 py-2 font-medium hidden md:table-cell">Tỷ trọng</th>
                    <th className="text-right px-3 py-2 font-medium">Người dùng</th>
                    <th className="text-right px-4 py-2 font-medium whitespace-nowrap">Hoàn thành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                  {filteredFeatures.map((f) => {
                    const barPct = Math.round((f.events / maxFeatureEvents) * 100);
                    return (
                      <tr
                        key={f.key}
                        className={`hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D] ${
                          f.events === 0 ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="px-4 py-2">
                          <div className="font-medium text-[#141413] dark:text-[#F4F3EE]">
                            {f.label}
                          </div>
                          {f.events > 0 && (
                            <div className="mt-1 h-1 w-28 max-w-full rounded-[2px] bg-[#EAE8E1] dark:bg-[#262623] overflow-hidden">
                              <div
                                className="h-full bg-[#0F4C81] rounded-[2px]"
                                style={{ width: `${Math.max(3, barPct)}%` }}
                              />
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 hidden sm:table-cell text-[#57554E] dark:text-[#A3A096]">
                          <span className="rounded-[2px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#F2F1EC] dark:bg-[#232320] px-1.5 py-px text-[10px] font-medium">
                            {CATEGORY_LABEL[f.category]}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                          {f.events.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#57554E] hidden md:table-cell">
                          {f.sharePct.toLocaleString('vi-VN')}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-[#57554E]">
                          {f.uniqueUsers.toLocaleString('vi-VN')}
                        </td>
                        <td className="px-4 py-2 text-right font-mono tabular-nums whitespace-nowrap text-[#57554E]">
                          {f.starts > 0 ? (
                            <span>
                              {f.completes.toLocaleString('vi-VN')}/{f.starts.toLocaleString('vi-VN')}{' '}
                              <span className="text-[#141413] dark:text-[#F4F3EE] font-semibold">
                                ({formatCompletionRatio(f.completes, f.starts)})
                              </span>
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Review Modes & Popup Actions (humanized Vietnamese labels) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28]">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Chế độ ôn tập được chọn
                </h2>
              </div>
              {data.reviewModes.length === 0 ? (
                <p className="px-4 py-6 text-xs text-[#7A776D]">
                  Chưa có lượt chọn chế độ ôn tập trong {data.days} ngày qua.
                </p>
              ) : (
                <div className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                  {data.reviewModes.map((rm) => (
                    <div key={rm.mode} className="px-4 py-2 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#141413] dark:text-[#F4F3EE]">
                        {REVIEW_MODE_LABEL[rm.mode] ?? humanizePopupAction(rm.mode)}
                      </span>
                      <span className="font-mono tabular-nums text-[#57554E]">
                        <strong className="text-[#141413] dark:text-[#F4F3EE]">
                          {rm.events.toLocaleString('vi-VN')}
                        </strong>{' '}
                        lượt · {rm.uniqueUsers.toLocaleString('vi-VN')} user
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28]">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Thẻ Pop-up được bấm nhiều nhất
                </h2>
              </div>
              {data.popupActions.length === 0 ? (
                <p className="px-4 py-6 text-xs text-[#7A776D]">
                  Chưa có lượt bấm thẻ pop-up trong {data.days} ngày qua.
                </p>
              ) : (
                <div className="divide-y divide-[#E3E0D8] dark:divide-[#262623] max-h-60 overflow-y-auto">
                  {data.popupActions.map((pa) => (
                    <div key={pa.mode} className="px-4 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#141413] dark:text-[#F4F3EE] truncate">
                        {humanizePopupAction(pa.mode)}
                      </span>
                      <span className="font-mono tabular-nums text-[#57554E] shrink-0">
                        <strong className="text-[#141413] dark:text-[#F4F3EE]">
                          {pa.clicks.toLocaleString('vi-VN')}
                        </strong>{' '}
                        click · {pa.uniqueUsers.toLocaleString('vi-VN')} user
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Historical DB Adoption */}
          <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28]">
              <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                Dữ liệu tích lũy trong cơ sở dữ liệu
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E3E0D8] dark:border-[#262623] bg-[#EAE8E1]/55 dark:bg-[#1F1F1D] text-[11px] uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                    <th className="text-left px-4 py-2 font-medium">Module</th>
                    <th className="text-right px-3 py-2 font-medium">Tổng tích lũy</th>
                    <th className="text-right px-3 py-2 font-medium">Hoạt động {data.days}d</th>
                    <th className="text-right px-4 py-2 font-medium">Users {data.days}d</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                  {data.historicalAdoption.map((row) => (
                    <tr key={row.key} className="hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D]">
                      <td className="px-4 py-2 font-medium text-[#141413] dark:text-[#F4F3EE]">
                        {row.label}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                        {row.ok
                          ? `${row.totalEstimated ? '~' : ''}${row.totalRows.toLocaleString('vi-VN')}`
                          : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-[#15803D] dark:text-[#4ADE80] font-medium">
                        {row.ok
                          ? `${row.recentRows.toLocaleString('vi-VN')}${row.recentCapped ? '+' : ''}`
                          : '—'}
                      </td>
                      <td className="px-4 py-2 text-right font-mono tabular-nums text-[#57554E]">
                        {row.ok ? row.recentUsers.toLocaleString('vi-VN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
