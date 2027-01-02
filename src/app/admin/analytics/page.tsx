'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  BarChart3,
  Database,
  Layers,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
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

const CATEGORY_LABEL: Record<FeatureCategory, { name: string; badgeClass: string }> = {
  core: { name: 'Cốt lõi', badgeClass: 'bg-indigo-500/10 text-indigo-700' },
  practice: { name: 'Luyện tập', badgeClass: 'bg-emerald-500/10 text-emerald-700' },
  exam: { name: 'Luyện thi', badgeClass: 'bg-amber-500/10 text-amber-700' },
  vault: { name: 'Kho từ & Từ điển', badgeClass: 'bg-sky-500/10 text-sky-700' },
};

const REVIEW_MODE_LABEL: Record<string, string> = {
  flashcard: 'Flashcard',
  mixed: 'Hỗn hợp',
  cloze: 'Điền từ (Cloze)',
  listen: 'Nghe viết',
  mcq_en_vi: 'Trắc nghiệm Anh → Việt',
  mcq_vi_en: 'Trắc nghiệm Việt → Anh',
  typing: 'Gõ từ',
  custom: 'Tùy chọn (Custom)',
};

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return 'Chưa có';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function readCachedAnalytics(targetDays: 7 | 30 | 90, incInternal: boolean): FeatureUsageResponse | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`${CACHE_KEY_PREFIX}${targetDays}:${incInternal ? '1' : '0'}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FeatureUsageResponse;
    if (parsed?.success) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

export default function AdminFeatureAnalyticsPage() {
  const router = useRouter();
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [includeInternal, setIncludeInternal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | FeatureCategory>('all');
  const [data, setData] = useState<FeatureUsageResponse | null>(() => readCachedAnalytics(30, false));
  const [isLoading, setIsLoading] = useState<boolean>(() => readCachedAnalytics(30, false) === null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (targetDays: 7 | 30 | 90, incInternal: boolean, forceRefresh = false) => {
      const storageKey = `${CACHE_KEY_PREFIX}${targetDays}:${incInternal ? '1' : '0'}`;
      if (!forceRefresh) {
        const cached = readCachedAnalytics(targetDays, incInternal);
        if (cached) {
          setData(cached);
          setIsLoading(false);
        }
      }

      if (forceRefresh) setIsRefreshing(true);

      try {
        const qs = `days=${targetDays}${incInternal ? '&includeInternal=1' : ''}${forceRefresh ? '&refresh=1' : ''}`;
        const res = await authFetch(`/api/admin/feature-usage?${qs}`);
        if (res.status === 401) {
          router.replace('/auth?next=/admin/analytics');
          return;
        }
        if (res.status === 403) {
          router.replace('/');
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as FeatureUsageResponse;
        if (json?.success) {
          setData(json);
          setErrorMsg(null);
          if (typeof window !== 'undefined') {
            try {
              sessionStorage.setItem(storageKey, JSON.stringify(json));
            } catch {
              /* ignore */
            }
          }
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Không tải được dữ liệu thống kê');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    void loadAnalytics(days, includeInternal, false);
  }, [days, includeInternal, loadAnalytics]);

  const productFeatures = (data?.features ?? []).filter((f) => f.key !== 'popup_action');
  const filteredFeatures =
    categoryFilter === 'all'
      ? productFeatures
      : productFeatures.filter((f) => f.category === categoryFilter);
  const maxFeatureEvents = Math.max(1, ...productFeatures.map((f) => f.events));
  const recentDaily = (data?.dailySeries ?? []).slice(-14);
  const maxDailyEvents = Math.max(1, ...recentDaily.map((d) => d.events));

  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-clip font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <BarChart3 className="h-4 w-4" />
            <span>Thống kê sử dụng tính năng &amp; Phễu học tập</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Hành vi học viên thật &amp; VNU Bậc 3
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/health"
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 px-2.5 py-1.5 rounded-xl transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Sức khỏe Web</span>
          </Link>
          <button
            type="button"
            onClick={() => setIncludeInternal((v) => !v)}
            className={`inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-xl border transition-colors whitespace-nowrap ${
              !includeInternal
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-background text-muted-foreground hover:text-foreground'
            }`}
            title="Mặc định loại trừ tài khoản test, bot, giáo viên và admin để phản ánh hành vi học viên thật"
          >
            <span>{!includeInternal ? 'Chỉ học viên thật' : 'Gồm cả test/GV'}</span>
          </button>
          <div className="inline-flex rounded-xl border bg-background p-0.5 text-xs font-semibold">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                  days === d
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {d} ngày
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void loadAnalytics(days, includeInternal, true)}
            disabled={isRefreshing}
            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold border bg-background hover:bg-muted px-3 py-1.5 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {errorMsg && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Lỗi tải dữ liệu: {errorMsg}</span>
          </div>
        )}

        {isLoading && !data ? (
          <div className="h-64 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : data ? (
          <>
            {!data.eventsTableAvailable && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-800 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  Bảng telemetry mới chưa có dữ liệu hoặc chưa hoàn tất đồng bộ — đang hiển thị số liệu lịch sử từ các bảng gốc bên dưới.
                </span>
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-background rounded-2xl border p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Activity className="h-4 w-4 text-indigo-600" />
                  <span>Tổng lượt sử dụng ({data.days}d)</span>
                </div>
                <p className="text-2xl font-bold mt-1">{data.summary.totalEvents.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {data.summary.productEvents.toLocaleString()} tính năng · {data.summary.popupClicks.toLocaleString()} click pop-up
                </p>
              </div>

              <div className="bg-background rounded-2xl border p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-4 w-4 text-emerald-600" />
                  <span>Học viên đăng nhập & Phiên</span>
                </div>
                <p className="text-2xl font-bold mt-1">{data.summary.uniqueUsers.toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {data.summary.uniqueSessions.toLocaleString()} phiên ({(data.summary.anonymousSessions ?? 0).toLocaleString()} khách) · lọc {(data.summary.excludedInternalEvents ?? 0).toLocaleString()} lượt nội bộ
                </p>
              </div>

              <div className="bg-background rounded-2xl border p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Layers className="h-4 w-4 text-amber-600" />
                  <span>Tính năng đang có người dùng</span>
                </div>
                <p className="text-2xl font-bold mt-1">
                  {data.summary.activeFeaturesCount}/{data.summary.totalProductFeatures}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {data.summary.unusedProductFeaturesCount} tính năng chưa phát sinh lượt
                </p>
              </div>

              <div className="bg-background rounded-2xl border p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MousePointerClick className="h-4 w-4 text-sky-600" />
                  <span>Top tính năng</span>
                </div>
                <p className="text-base font-bold mt-1 truncate">
                  {productFeatures[0] && productFeatures[0].events > 0
                    ? `${productFeatures[0].emoji} ${productFeatures[0].label}`
                    : 'Chưa có sự kiện mới'}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Cập nhật {formatDateTimeVi(data.generatedAt)}
                  {data.cached ? (data.stale ? ' (cache cũ)' : ' (cache)') : ''}
                </p>
              </div>
            </div>

            {/* VNU Bậc 3 Dedicated Funnel & Top Exams */}
            {data.vnuInsights && (
              <div className="bg-background rounded-2xl border p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-sm">🎓 Phễu &amp; Chi tiết Thi Thử VNU Bậc 3 ({data.days}d)</h2>
                    <p className="text-xs text-muted-foreground">
                      Tách rõ khách vãng lai vs học viên đăng nhập, lượt mở đề Practice/Exam, bấm giải thích, chấm Writing AI và nộp bài.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-blue-500/10 text-blue-700 px-2.5 py-1">
                      {data.vnuInsights.authUsers} học viên đăng nhập
                    </span>
                    <span className="rounded-full bg-amber-500/10 text-amber-800 px-2.5 py-1">
                      {data.vnuInsights.guestSessions} phiên khách
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                  {[
                    { label: 'Danh mục đề', val: data.vnuInsights.catalogViews },
                    { label: 'Mở Luyện tập', val: data.vnuInsights.practiceViews },
                    { label: 'Mở Thi thử', val: data.vnuInsights.examViews },
                    { label: 'Bắt đầu làm', val: data.vnuInsights.starts },
                    { label: 'Nộp bài xong', val: data.vnuInsights.completes },
                    { label: 'Explain / Writing AI', val: `${data.vnuInsights.explainClicks} / ${data.vnuInsights.writingEvalClicks}` },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl border bg-muted/25 p-2.5">
                      <p className="text-[11px] text-muted-foreground">{item.label}</p>
                      <p className="text-base font-bold mt-0.5 tabular-nums">{item.val}</p>
                    </div>
                  ))}
                </div>

                {data.vnuInsights.topExams.length > 0 && (
                  <div className="overflow-x-auto border rounded-xl">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b bg-muted/30 text-muted-foreground">
                          <th className="text-left px-3 py-2 font-medium">Mã đề VNU Bậc 3</th>
                          <th className="text-right px-3 py-2 font-medium">Luyện tập</th>
                          <th className="text-right px-3 py-2 font-medium">Thi thử</th>
                          <th className="text-right px-3 py-2 font-medium">Tổng lượt mở</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.vnuInsights.topExams.map((ex) => (
                          <tr key={ex.examId} className="hover:bg-muted/20">
                            <td className="px-3 py-2 font-mono font-medium">{ex.examId}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{ex.practiceViews}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{ex.examViews}</td>
                            <td className="px-3 py-2 text-right tabular-nums font-bold">{ex.totalViews}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* 14-Day Trend Bars */}
            <div className="bg-background rounded-2xl border p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="font-semibold text-sm">Xu hướng 14 ngày gần nhất</h2>
                  <p className="text-xs text-muted-foreground">Tổng sự kiện view / click / start / complete mỗi ngày</p>
                </div>
              </div>
              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] gap-1.5 items-end h-24 pt-2">
                {recentDaily.map((d) => {
                  const pct = Math.max(4, Math.round((d.events / maxDailyEvents) * 100));
                  return (
                    <div key={d.date} className="flex flex-col items-center gap-1 h-full justify-end group">
                      <div
                        title={`${d.date}: ${d.events} sự kiện (${d.users} người/phiên)`}
                        className="w-full rounded-t-md bg-indigo-500/80 group-hover:bg-indigo-600 transition-colors"
                        style={{ height: `${d.events > 0 ? pct : 3}%`, opacity: d.events > 0 ? 1 : 0.2 }}
                      />
                      <span className="text-[10px] text-muted-foreground tabular-nums">
                        {d.date.slice(8)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Study Completion Funnel Card (View -> Start -> Complete) */}
            {data.studyFunnel && (
              <div className="bg-background rounded-2xl border-2 border-indigo-500/20 p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-2.5 w-2.5 rounded-full bg-indigo-600" />
                      <h2 className="font-extrabold text-sm sm:text-base tracking-tight">
                        Phễu Hoàn Thành Bài Học Thật (Mở trang → Bắt đầu → Học xong · {data.days}d)
                      </h2>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Đo tỷ lệ chuyển đổi theo từng người học/phiên duy nhất trên 12 module học tập chính — bóc tách rõ bao nhiêu người vào làm bài thật sự đi tới đích và bao nhiêu người bỏ dở giữa chừng.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {data.studyFunnel.highestCompletionModule && (
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700">
                        Hoàn thành cao nhất: {data.studyFunnel.highestCompletionModule.emoji} {data.studyFunnel.highestCompletionModule.label} ({data.studyFunnel.highestCompletionModule.startToCompletePct}%)
                      </span>
                    )}
                    {data.studyFunnel.biggestDropOffModule && (
                      <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-700">
                        Bỏ dở nhiều nhất: {data.studyFunnel.biggestDropOffModule.emoji} {data.studyFunnel.biggestDropOffModule.label} ({data.studyFunnel.biggestDropOffModule.dropOffActors} người · {data.studyFunnel.biggestDropOffModule.dropOffRatePct}%)
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="rounded-xl border bg-muted/20 p-3">
                    <div className="text-[11px] text-muted-foreground font-medium">1. Người mở bài học</div>
                    <div className="text-xl font-extrabold mt-0.5 tabular-nums">
                      {data.studyFunnel.totalViewActors.toLocaleString()}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">Unique học viên & phiên khách</div>
                  </div>
                  <div className="rounded-xl border bg-indigo-500/[0.04] border-indigo-500/20 p-3">
                    <div className="text-[11px] text-indigo-700 font-semibold">2. Người bắt đầu làm bài</div>
                    <div className="text-xl font-extrabold text-indigo-700 mt-0.5 tabular-nums">
                      {data.studyFunnel.totalStartActors.toLocaleString()}{' '}
                      {data.studyFunnel.overallViewToStartPct !== null && (
                        <span className="text-xs font-bold">({data.studyFunnel.overallViewToStartPct}%)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.studyFunnel.totalStarts.toLocaleString()} phiên bắt đầu
                    </div>
                  </div>
                  <div className="rounded-xl border bg-emerald-500/[0.05] border-emerald-500/25 p-3">
                    <div className="text-[11px] text-emerald-700 font-semibold">3. Người học xong trọn bài</div>
                    <div className="text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                      {data.studyFunnel.totalCompleteActors.toLocaleString()}{' '}
                      {data.studyFunnel.overallStartToCompletePct !== null && (
                        <span className="text-xs font-bold">({data.studyFunnel.overallStartToCompletePct}%)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">
                      {data.studyFunnel.totalLoggedInCompleters} học viên ĐN · {data.studyFunnel.totalGuestCompleters} khách ({data.studyFunnel.totalCompletes} bài xong)
                    </div>
                  </div>
                  <div className="rounded-xl border bg-amber-500/[0.05] border-amber-500/25 p-3">
                    <div className="text-[11px] text-amber-700 font-semibold">Bỏ dở giữa bài (Start → 0 Xong)</div>
                    <div className="text-xl font-extrabold text-amber-700 mt-0.5 tabular-nums">
                      {data.studyFunnel.totalDropOffActors.toLocaleString()}{' '}
                      {data.studyFunnel.overallDropOffRatePct !== null && (
                        <span className="text-xs font-bold">({data.studyFunnel.overallDropOffRatePct}%)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5">Điểm nghẽn UX cần rút ngắn bài</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {data.studyFunnel.modules.map((m) => {
                    const denom = Math.max(1, m.viewActors);
                    const startWidth = m.viewActors > 0 ? Math.max(4, Math.round((m.startActors / denom) * 100)) : 0;
                    const completeWidth = m.viewActors > 0 ? Math.max(m.completeActors > 0 ? 4 : 0, Math.round((m.completeActors / denom) * 100)) : 0;
                    const highDropOff = (m.dropOffRatePct ?? 0) >= 45 && m.startActors >= 2;
                    return (
                      <div key={m.key} className="rounded-xl border bg-muted/10 px-3.5 py-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold truncate">
                            <span className="mr-1.5">{m.emoji}</span>
                            {m.label}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                            {m.startToCompletePct !== null ? (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                                  highDropOff
                                    ? 'bg-rose-500/10 text-rose-700'
                                    : 'bg-emerald-500/10 text-emerald-700'
                                }`}
                              >
                                Xong {m.startToCompletePct}%
                              </span>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">Chưa có lượt start</span>
                            )}
                          </div>
                        </div>
                        <div className="relative h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-indigo-400/50"
                            style={{ width: `${startWidth}%` }}
                            title={`Bắt đầu: ${m.startActors}/${m.viewActors} người`}
                          />
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-emerald-600"
                            style={{ width: `${completeWidth}%` }}
                            title={`Hoàn thành: ${m.completeActors}/${m.startActors} người`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                          <span>
                            Mở <strong className="text-foreground">{m.viewActors}</strong> → Start{' '}
                            <strong className="text-indigo-700">{m.startActors}</strong> → Xong{' '}
                            <strong className="text-emerald-700">{m.completeActors}</strong>
                          </span>
                          <span>
                            {m.dropOffActors > 0 ? `Bỏ dở ${m.dropOffActors}` : `${m.completes} bài hoàn tất`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Feature Usage Ranking Table */}
            <div className="bg-background rounded-2xl border overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-sm">Bảng xếp hạng {productFeatures.length} tính năng sản phẩm</h2>
                  <p className="text-xs text-muted-foreground">
                    Giúp nhìn ngay học sinh đang dùng nhiều nhất module nào và tính năng nào đang bị bỏ phí
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 text-xs">
                  {(['all', 'core', 'practice', 'exam', 'vault'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                        categoryFilter === cat
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted/60 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cat === 'all' ? 'Tất cả' : CATEGORY_LABEL[cat].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground bg-muted/30">
                      <th className="text-left px-4 py-2.5 font-medium">Tính năng</th>
                      <th className="text-left px-3 py-2.5 font-medium">Nhóm</th>
                      <th className="text-left px-3 py-2.5 font-medium min-w-[160px]">Mức độ dùng</th>
                      <th className="text-right px-3 py-2.5 font-medium">Lượt</th>
                      <th className="text-right px-3 py-2.5 font-medium">Users</th>
                      <th className="text-right px-3 py-2.5 font-medium">Start / Xong</th>
                      <th className="text-right px-4 py-2.5 font-medium">Gần nhất</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredFeatures.map((f) => {
                      const barPct = f.events > 0 ? Math.max(4, Math.round((f.events / maxFeatureEvents) * 100)) : 0;
                      const cat = CATEGORY_LABEL[f.category];
                      return (
                        <tr key={f.key} className="hover:bg-muted/25">
                          <td className="px-4 py-2.5 font-medium">
                            <span className="mr-1.5">{f.emoji}</span>
                            {f.label}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${cat.badgeClass}`}>
                              {cat.name}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-indigo-500"
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-muted-foreground w-10 text-right tabular-nums">
                                {f.sharePct}%
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                            {f.events.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                            {f.uniqueUsers.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-xs text-muted-foreground">
                            {f.starts}/{f.completes}
                            {typeof f.completionRatePct === 'number' ? ` (${f.completionRatePct}%)` : ''}
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs text-muted-foreground whitespace-nowrap">
                            {formatDateTimeVi(f.lastUsedAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Review Modes + Popup Clicks + Unused Callout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-background rounded-2xl border p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-indigo-600" />
                  <h2 className="font-semibold text-sm">Chế độ Ôn tập (Review Modes) được chọn</h2>
                </div>
                {data.reviewModes.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4">
                    Chưa có lượt chọn chế độ ôn tập nào được ghi nhận trong {data.days} ngày qua.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {data.reviewModes.map((rm) => {
                      const base = rm.mode.split(':')[0];
                      const label = REVIEW_MODE_LABEL[base] ? `${REVIEW_MODE_LABEL[base]} (${rm.mode})` : rm.mode;
                      return (
                        <div key={rm.mode} className="flex items-center justify-between text-xs border-b last:border-b-0 pb-2 last:pb-0">
                          <span className="font-medium truncate pr-2">{label}</span>
                          <span className="text-muted-foreground tabular-nums shrink-0">
                            {rm.events} lượt · {rm.starts} bắt đầu · {rm.completes} hoàn thành · {rm.uniqueUsers} user
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-background rounded-2xl border p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <MousePointerClick className="h-4 w-4 text-emerald-600" />
                  <h2 className="font-semibold text-sm">Thẻ trong Pop-up được bấm nhiều nhất</h2>
                </div>
                {data.popupActions.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4">
                    Chưa có lượt bấm thẻ pop-up nào được ghi nhận trong {data.days} ngày qua.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {data.popupActions.map((pa) => (
                      <div key={pa.mode} className="flex items-center justify-between text-xs border-b last:border-b-0 pb-1.5 last:pb-0">
                        <code className="text-[11px] bg-muted px-1.5 py-0.5 rounded">{pa.mode}</code>
                        <span className="tabular-nums text-muted-foreground">
                          <strong className="text-foreground">{pa.clicks}</strong> click · {pa.uniqueUsers} user
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Unused Features Callout */}
            {data.unusedFeatures.length > 0 && (
              <div className="bg-amber-500/5 border border-amber-500/30 rounded-2xl p-4 sm:p-5">
                <h2 className="font-semibold text-sm text-amber-900 mb-2">
                  Tính năng chưa có lượt dùng trong {data.days} ngày ({data.unusedFeatures.length}/{data.summary.totalProductFeatures})
                </h2>
                <div className="flex flex-wrap gap-2">
                  {data.unusedFeatures.map((uf) => (
                    <span
                      key={uf.key}
                      className="inline-flex items-center gap-1 text-xs bg-background border border-amber-500/30 rounded-full px-3 py-1"
                    >
                      <span>{uf.emoji}</span>
                      <span>{uf.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Historical DB Adoption Snapshot */}
            <div className="bg-background rounded-2xl border overflow-hidden">
              <div className="px-4 sm:px-5 py-3.5 border-b flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                <div>
                  <h2 className="font-semibold text-sm">Dữ liệu lịch sử sẵn có trong Database (trước & sau khi bật tracking)</h2>
                  <p className="text-xs text-muted-foreground">
                    Tổng số bản ghi tích luỹ và số hoạt động trong {data.days} ngày gần nhất ở các bảng nghiệp vụ gốc
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-xs text-muted-foreground bg-muted/30">
                      <th className="text-left px-4 py-2.5 font-medium">Module / Bảng dữ liệu</th>
                      <th className="text-right px-3 py-2.5 font-medium">Tổng tích lũy</th>
                      <th className="text-right px-3 py-2.5 font-medium">Hoạt động {data.days}d</th>
                      <th className="text-right px-4 py-2.5 font-medium">Users {data.days}d</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.historicalAdoption.map((row) => (
                      <tr key={row.key} className="hover:bg-muted/25">
                        <td className="px-4 py-2.5">
                          <div className="font-medium">{row.label}</div>
                          <div className="text-[11px] text-muted-foreground">{row.table}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">
                          {row.ok ? `${row.totalEstimated ? '~' : ''}${row.totalRows.toLocaleString()}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700 font-medium">
                          {row.ok ? `${row.recentRows.toLocaleString()}${row.recentCapped ? '+' : ''}` : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                          {row.ok ? row.recentUsers.toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
