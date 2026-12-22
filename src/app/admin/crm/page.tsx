'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft, Users, UserPlus, Crown, Activity, AlertTriangle,
  Search, Download, X, Mail, Calendar, BookOpen, Target,
  CreditCard, TrendingUp, Building2, Brain, RotateCcw,
  RefreshCw, Zap, Flame, FileText,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { formatVND } from '@/lib/billing';
import type { MultiSkillStats } from '@/lib/activity/universal-activity';
import type {
  CustomerTruthAnnotation,
  RealUserTruthReport,
  TruthSegmentFilter,
} from '@/lib/real-user-truth';
import type { StudyFunnelReport } from '@/lib/study-funnel-truth';

const CrmSignupChart = dynamic(
  () => import('@/components/charts/CrmSignupChart').then((m) => m.CrmSignupChart),
  { ssr: false, loading: () => <div className="h-[240px] animate-pulse rounded-xl bg-muted/40" /> }
);

// ─── Types (khớp /api/admin/crm) ───
type Lifecycle = 'new' | 'active' | 'at_risk' | 'churned';
type Source = 'group_owner' | 'group_member' | 'classroom' | 'teacher' | 'direct';
/** Preset lọc theo ngày ôn tập (chăm sóc) */
type ReviewFilter = '' | 'today' | 'yesterday' | '7d' | 'never' | 'due' | 'stale3';

interface Customer {
  id: string; email: string; full_name: string | null; role: string;
  created_at: string; plan: string; rawPlan: string; planExpiresAt: string | null;
  paying: boolean; source: Source; lifecycle: Lifecycle;
  lastActive: string | null;
  trueLastActive?: string | null;
  wordCount: number;       // từ đã lưu
  learnedCount: number;    // từ đã ôn SRS
  reviewTotal: number;     // tổng lượt ôn
  lapsesTotal: number;     // lần quên
  lastReviewedAt: string | null; // ôn SRS cuối
  dueCount: number;        // từ đang due
  quizCount: number;
  totalPaid: number; groupId: string | null;
  // Multi-skill telemetry
  grammarCount?: number;
  lastGrammarAt?: string | null;
  readingCount?: number;
  lastReadingAt?: string | null;
  toeicCount?: number;
  toeicCorrectCount?: number;
  lastToeicAt?: string | null;
  toeicAccuracy?: number;
  assessmentCount?: number;
  lastAssessmentAt?: string | null;
  vocabPackCount?: number;
  lastVocabPackAt?: string | null;
  currentStreak?: number;
  lastStreakAt?: string | null;
  lastStreakDate?: string | null;
  multiSkill?: MultiSkillStats;
  truth?: CustomerTruthAnnotation;
}
interface CrmData {
  customers: Customer[];
  funnel: { date: string; count: number }[];
  segments: {
    byPlan: Record<string, number>;
    byRole: Record<string, number>;
    byLifecycle: Record<string, number>;
    bySource: Record<string, number>;
  };
  kpis: {
    totalUsers: number; newThisWeek: number; payingUsers: number;
    activeUsers: number; learners: number; churnedUsers: number;
    totalRevenue: number; activeGroups: number;
    freeHot150?: number;
    freeHot200?: number;
    reviewedToday?: number;
    withDue?: number;
    neverReviewed?: number;
  };
  realUserTruth?: RealUserTruthReport;
  studyFunnel7d?: StudyFunnelReport;
  meta?: {
    cached?: boolean;
    cachedAt?: string;
    tookMs?: number;
    engine?: 'rpc' | 'rest_parallel';
    stale?: boolean;
    ageMs?: number;
  };
}

// ─── Nhãn tiếng Việt ───
const LIFECYCLE_LABEL: Record<Lifecycle, string> = {
  new: 'Mới', active: 'Hoạt động', at_risk: 'Nguy cơ', churned: 'Đã rời',
};
const LIFECYCLE_STYLE: Record<Lifecycle, string> = {
  new: 'bg-sky-500/10 text-sky-600 border-sky-500/20',
  active: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
  at_risk: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  churned: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
};
const SOURCE_LABEL: Record<Source, string> = {
  group_owner: 'Chủ nhóm', group_member: 'TV nhóm', classroom: 'Lớp học',
  teacher: 'Giáo viên', direct: 'Trực tiếp',
};
const PLAN_STYLE: Record<string, string> = {
  free: 'bg-slate-100 text-slate-500 border-slate-200',
  pro: 'bg-violet-500/10 text-violet-600 border-violet-500/20',
  premium: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
};

const fmtDate = (s: string | null | undefined) => s ? new Date(s).toLocaleDateString('vi-VN') : '—';
const daysAgo = (s: string | null | undefined) => {
  if (!s) return '—';
  const d = Math.floor((Date.now() - new Date(s).getTime()) / 86400000);
  if (d <= 0) return 'hôm nay';
  if (d === 1) return 'hôm qua';
  return `${d} ngày trước`;
};

/** YYYY-MM-DD theo giờ VN (UTC+7) — khớp ngày ôn chăm sóc */
const toVNDateKey = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
};

const vnTodayKey = (): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

/** Trừ n ngày lịch (chuỗi YYYY-MM-DD), timezone-agnostic */
const shiftDateKey = (key: string, days: number): string => {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
};

const CRM_CACHE_KEY = 'crm_dashboard_client_cache_v2';
const TABLE_PAGE = 50; // Progressive rendering — tránh paint 500+ rows cùng lúc

export default function CrmDashboard() {
  const router = useRouter();
  // Hydrate tức thì từ sessionStorage/localStorage: trang hiện ngay trong 0ms không đợi skeleton
  const [data, setData] = useState<CrmData | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem(CRM_CACHE_KEY) || localStorage.getItem(CRM_CACHE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [isLoading, setIsLoading] = useState(!data);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [lifeFilter, setLifeFilter] = useState<Lifecycle | ''>('');
  const [sourceFilter, setSourceFilter] = useState<Source | ''>('');
  /** Mặc định bật: chỉ hiển thị học viên thật (tự động loại test/bot/GV/admin) */
  const [realOnly, setRealOnly] = useState(true);
  const [truthFilter, setTruthFilter] = useState<TruthSegmentFilter>('');
  /** Free ≥150 từ — lead upsell Pro */
  const [upsellHot, setUpsellHot] = useState(false);
  /** Lọc chăm sóc theo ngày ôn SRS */
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('');
  const [reviewDate, setReviewDate] = useState(''); // YYYY-MM-DD — ôn cuối đúng ngày
  const [selected, setSelected] = useState<Customer | null>(null);
  /** Progressive table: chỉ render TABLE_PAGE rows đầu, bấm "Xem thêm" để mở rộng */
  const [visibleCount, setVisibleCount] = useState(TABLE_PAGE);

  // Debounce tìm kiếm để tránh render lại bảng liên tục khi gõ phím
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 150);
    return () => clearTimeout(timer);
  }, [query]);

  const loadData = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) {
      setIsRefreshing(true);
    }
    setError('');
    try {
      // getSession() → trả cả user + token, tránh gọi getUser() riêng + getSession() trong authFetch
      const { data: { session }, error: authErr } = await supabase.auth.getSession();
      if (authErr && !session?.user) {
        setError('Máy chủ xác thực đang bận tạm thời. Nhấn Làm mới để thử lại.');
        return;
      }
      if (!session?.user) { router.push('/auth'); return; }
      const url = forceRefresh ? '/api/admin/crm?refresh=1' : '/api/admin/crm';
      const res = await fetch(url, {
        headers: { 'X-LingoPro-Request': '1' },
      });
      const json = await res.json().catch(() => null);

      if (res.status === 403) {
        setError(json?.error || 'Cần quyền admin (Email của bạn chưa được cấp quyền trong ADMIN_EMAILS).');
        return;
      }
      if (!res.ok) {
        setError(json?.error || `Lỗi tải dữ liệu (Mã lỗi ${res.status})`);
        return;
      }
      if (json?.success) {
        setData(json);
        try {
          const serialized = JSON.stringify(json);
          sessionStorage.setItem(CRM_CACHE_KEY, serialized);
          localStorage.setItem(CRM_CACHE_KEY, serialized);
        } catch {}
      } else {
        setError(json?.error || 'Không thể lấy dữ liệu CRM.');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reset visible rows khi filter thay đổi
  useEffect(() => {
    setVisibleCount(TABLE_PAGE);
  }, [debouncedQuery, planFilter, lifeFilter, sourceFilter, upsellHot, reviewFilter, reviewDate, realOnly, truthFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = debouncedQuery.trim().toLowerCase();
    const today = vnTodayKey();
    const yesterday = shiftDateKey(today, -1);
    const weekStart = shiftDateKey(today, -6); // 7 ngày lịch (hôm nay + 6 trước)
    const staleBefore = shiftDateKey(today, -3); // ôn cuối ≤ 3 ngày trước

    let list = data.customers.filter(c => {
      if (realOnly && c.truth && !c.truth.isRealLearner) return false;
      if (truthFilter === 'unactivated_zero' && !c.truth?.isUnactivatedZero) return false;
      if (truthFilter === 'saved_words_never_studied' && !c.truth?.isSavedWordsNeverStudied) return false;
      if (truthFilter === 'studied_today_vn' && !c.truth?.studiedTodayVN) return false;
      if (truthFilter === 'studied_last_7d' && !c.truth?.studiedLast7d) return false;
      if (truthFilter === 'at_risk_due_backlog' && !c.truth?.isAtRiskWithDueBacklog) return false;
      if (planFilter && c.plan !== planFilter) return false;
      if (lifeFilter && c.lifecycle !== lifeFilter) return false;
      if (sourceFilter && c.source !== sourceFilter) return false;
      if (upsellHot && !(c.plan === 'free' && c.wordCount >= 150)) return false;

      const revKey = toVNDateKey(c.lastReviewedAt);
      if (reviewDate) {
        if (revKey !== reviewDate) return false;
      } else if (reviewFilter === 'today') {
        if (revKey !== today) return false;
      } else if (reviewFilter === 'yesterday') {
        if (revKey !== yesterday) return false;
      } else if (reviewFilter === '7d') {
        if (!revKey || revKey < weekStart || revKey > today) return false;
      } else if (reviewFilter === 'never') {
        // Có từ nhưng chưa ôn SRS lần nào
        if (c.lastReviewedAt || c.wordCount <= 0) return false;
      } else if (reviewFilter === 'due') {
        if ((c.dueCount ?? 0) <= 0) return false;
      } else if (reviewFilter === 'stale3') {
        // Đã từng ôn nhưng im ≥3 ngày — cần chăm
        if (!revKey || revKey > staleBefore) return false;
      }

      if (q && !(c.email?.toLowerCase().includes(q) || c.full_name?.toLowerCase().includes(q))) return false;
      return true;
    });

    // Upsell / ôn tập: sort hữu ích cho chăm sóc
    if (upsellHot) {
      list = [...list].sort((a, b) => b.wordCount - a.wordCount);
    } else if (reviewFilter === 'due' || reviewFilter === 'stale3') {
      list = [...list].sort((a, b) => (b.dueCount ?? 0) - (a.dueCount ?? 0));
    } else if (reviewFilter || reviewDate) {
      list = [...list].sort((a, b) => {
        const ta = a.lastReviewedAt ? new Date(a.lastReviewedAt).getTime() : 0;
        const tb = b.lastReviewedAt ? new Date(b.lastReviewedAt).getTime() : 0;
        return tb - ta;
      });
    }
    return list;
  }, [data, debouncedQuery, planFilter, lifeFilter, sourceFilter, upsellHot, reviewFilter, reviewDate, realOnly, truthFilter]);

  const clearFilters = useCallback(() => {
    setPlanFilter('');
    setLifeFilter('');
    setSourceFilter('');
    setUpsellHot(false);
    setReviewFilter('');
    setReviewDate('');
    setTruthFilter('');
  }, []);

  const exportCsv = useCallback(() => {
    const head = [
      'Tên', 'Email', 'Vai trò', 'Gói', 'Nguồn', 'Vòng đời', 'Ngày ký', 'Hoạt động cuối',
      'Ôn cuối', 'Từ due', 'Từ đã lưu', 'Từ đã ôn', 'Lượt ôn', 'Lần quên', 'Quiz',
      'TOEIC đã làm', 'Độ chính xác TOEIC', 'Ngữ pháp', 'Bài đọc', 'Streak', 'Đã trả (VNĐ)',
    ];
    const rows = filtered.map(c => [
      c.full_name ?? '', c.email, c.role, c.plan, SOURCE_LABEL[c.source],
      LIFECYCLE_LABEL[c.lifecycle], fmtDate(c.created_at), fmtDate(c.lastActive),
      fmtDate(c.lastReviewedAt), c.dueCount ?? 0,
      c.wordCount, c.learnedCount, c.reviewTotal, c.lapsesTotal, c.quizCount,
      c.toeicCount ?? 0, `${c.toeicAccuracy ?? 0}%`, c.grammarCount ?? 0, c.readingCount ?? 0,
      c.currentStreak ?? 0, c.totalPaid,
    ]);
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [head, ...rows].map(r => r.map(esc).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `crm-khach-hang-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filtered]);

  if (isLoading && !data) {
    return <CrmSkeleton />;
  }
  if (error) {
    const is403 = error.toLowerCase().includes('admin') || error.toLowerCase().includes('403');
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 bg-muted/40 text-center px-6 py-12">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-600">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <div className="max-w-md space-y-2">
          <h2 className="text-lg font-bold">Không thể truy cập CRM</h2>
          <p className="text-sm text-muted-foreground">{error}</p>
          {is403 && (
            <p className="text-xs text-muted-foreground/80 bg-background border rounded-xl p-3 text-left font-mono mt-2">
              💡 <strong>Hướng dẫn:</strong> Thêm email của bạn vào biến môi trường <code className="text-primary font-bold">ADMIN_EMAILS</code> trong file <code className="text-primary font-bold">.env.local</code> trên server (ví dụ: <code className="text-primary font-bold">ADMIN_EMAILS=&quot;email_cua_ban@gmail.com&quot;</code>) sau đó khởi động lại app.
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 mt-2">
          <button
            onClick={() => { void loadData(); }}
            className="flex items-center gap-1.5 text-sm font-semibold bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-xl transition-colors shadow-sm"
          >
            <RotateCcw className="h-4 w-4" /> Thử lại
          </button>
          <Link href="/admin" className="text-sm font-semibold bg-muted hover:bg-muted/80 text-foreground px-4 py-2 rounded-xl transition-colors border">
            Về Admin
          </Link>
        </div>
      </div>
    );
  }
  if (!data) return null;

  const { kpis, segments, funnel } = data;
  const applyReview = (f: ReviewFilter) => {
    setReviewDate('');
    setReviewFilter((cur) => (cur === f ? '' : f));
  };
  const kpiCards = [
    { label: 'Tổng người dùng', value: kpis.totalUsers, icon: Users, color: 'text-blue-600', bg: 'bg-blue-500/10', sub: 'đã đăng ký', onClick: undefined as (() => void) | undefined, active: false },
    { label: 'Mới tuần này', value: kpis.newThisWeek, icon: UserPlus, color: 'text-sky-600', bg: 'bg-sky-500/10', sub: '7 ngày qua', onClick: undefined as (() => void) | undefined, active: false },
    {
      label: 'Học viên active',
      value: kpis.activeUsers,
      icon: Activity,
      color: 'text-emerald-600',
      bg: 'bg-emerald-500/10',
      sub: `${kpis.learners} người học · lọc`,
      onClick: () => setLifeFilter((cur) => (cur === 'active' ? '' : 'active')),
      active: lifeFilter === 'active',
    },
    { label: 'Đang trả tiền', value: kpis.payingUsers, icon: Crown, color: 'text-violet-600', bg: 'bg-violet-500/10', sub: `${kpis.activeGroups} nhóm active`, onClick: undefined as (() => void) | undefined, active: false },
    {
      label: 'Ôn hôm nay',
      value: kpis.reviewedToday ?? 0,
      icon: RotateCcw,
      color: 'text-teal-600',
      bg: 'bg-teal-500/10',
      sub: 'bấm lọc chăm sóc',
      onClick: () => applyReview('today'),
      active: reviewFilter === 'today' && !reviewDate,
    },
    {
      label: 'Có từ due',
      value: kpis.withDue ?? 0,
      icon: Activity,
      color: 'text-indigo-600',
      bg: 'bg-indigo-500/10',
      sub: 'cần ôn · bấm lọc',
      onClick: () => applyReview('due'),
      active: reviewFilter === 'due',
    },
    {
      label: 'Chưa từng ôn',
      value: kpis.neverReviewed ?? 0,
      icon: AlertTriangle,
      color: 'text-rose-600',
      bg: 'bg-rose-500/10',
      sub: 'có từ · chưa SRS',
      onClick: () => applyReview('never'),
      active: reviewFilter === 'never',
    },
    {
      label: 'Free ≥150 từ',
      value: kpis.freeHot150 ?? 0,
      icon: Target,
      color: 'text-orange-600',
      bg: 'bg-orange-500/10',
      sub: `${kpis.freeHot200 ?? 0} đã ≥200 — bấm lọc`,
      onClick: () => {
        setUpsellHot(true);
        setPlanFilter('free');
        setLifeFilter('');
        setSourceFilter('');
        setReviewFilter('');
        setReviewDate('');
      },
      active: upsellHot,
    },
    { label: 'Doanh thu', value: formatVND(kpis.totalRevenue), icon: CreditCard, color: 'text-amber-600', bg: 'bg-amber-500/10', sub: 'đã thu', onClick: undefined as (() => void) | undefined, active: false },
  ];

  return (
    <div className="min-h-dvh bg-muted/40 font-sans">
      <header className="border-b bg-background/80 backdrop-blur px-4 sm:px-6 flex h-14 items-center gap-3 sm:gap-4">
        <Link href="/admin" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="h-4 w-4" /> Admin
        </Link>
        <div className="flex items-center gap-2 font-bold text-primary">
          <Users className="h-5 w-5" /> CRM Khách hàng
        </div>
        {data?.meta && (
          <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/60 border border-border/60 px-2.5 py-1 rounded-xl">
            <Zap className={`h-3.5 w-3.5 ${isRefreshing ? 'text-blue-500 animate-spin' : 'text-amber-500'} shrink-0`} />
            <span className="font-mono text-[11px]">
              {isRefreshing
                ? 'Đang đồng bộ ngầm...'
                : data.meta.cached
                ? `Cache SWR (<5ms)`
                : `${data.meta.engine === 'rpc' ? 'RPC' : 'Song song'} (${data.meta.tookMs}ms)`}
            </span>
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          {data.realUserTruth && (
            <button
              type="button"
              onClick={() => setRealOnly((v) => !v)}
              className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                realOnly
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-background text-muted-foreground border-border hover:text-foreground'
              }`}
              title={`Tự động loại ${data.realUserTruth.excludedBreakdown.testOrBot} tài khoản test/bot và ${data.realUserTruth.excludedBreakdown.teachersAndAdmins} giáo viên/admin khỏi danh sách bên dưới`}
            >
              <span>{realOnly ? 'Chỉ học viên thật' : 'Hiện cả test/GV'}</span>
              <span className={`px-1.5 py-0.5 rounded-md text-[10px] ${
                realOnly ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
              }`}>
                -{data.realUserTruth.excludedInternalOrTestCount}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => loadData(true)}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 text-sm font-semibold bg-muted hover:bg-muted/80 text-foreground px-3 py-1.5 rounded-xl transition-colors border disabled:opacity-50"
            title="Lấy dữ liệu mới nhất (bỏ qua cache)"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-primary' : 'text-muted-foreground'}`} />
            <span className="hidden sm:inline">{isRefreshing ? 'Đang tải...' : 'Làm mới'}</span>
          </button>
          <Link href="/admin/billing" className="flex items-center gap-1.5 text-sm font-semibold bg-primary/10 text-primary hover:bg-primary/20 px-3 py-1.5 rounded-xl transition-colors">
            <CreditCard className="h-4 w-4" /> Billing
          </Link>
          <button onClick={exportCsv} className="flex items-center gap-1.5 text-sm font-semibold bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 px-3 py-1.5 rounded-xl transition-colors">
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Real-User Truth & Mature Cohort Retention Card */}
        {data.realUserTruth && (
          <section className="bg-background border-2 border-emerald-500/25 rounded-2xl shadow-sm p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  <h2 className="font-extrabold text-sm sm:text-base tracking-tight">
                    Sự Thật Người Học Thật (Đã lọc {data.realUserTruth.excludedInternalOrTestCount} tài khoản test/GV/admin)
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Chỉ tính hành động học hoàn tất thật (Ôn SRS, Flashcard Learn, Ngữ pháp, Bài đọc, Luyện nói AI, Đấu trường Arena, TOEIC) theo múi giờ Việt Nam ({data.realUserTruth.todayVNDate}) — không cộng ảo người mới đăng ký 0 bài.
                </p>
              </div>
              {truthFilter && (
                <button
                  type="button"
                  onClick={() => setTruthFilter('')}
                  className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <X className="h-3.5 w-3.5" /> Bỏ lọc phễu thật
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="rounded-xl border bg-muted/20 p-3">
                <div className="text-[11px] text-muted-foreground font-medium">Tổng học viên thật</div>
                <div className="text-xl font-extrabold mt-0.5 tabular-nums">{data.realUserTruth.realLearnersTotal}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Loại {data.realUserTruth.excludedBreakdown.testOrBot} test/bot · {data.realUserTruth.excludedBreakdown.teachersAndAdmins} GV/admin
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRealOnly(true);
                  setTruthFilter((cur) => (cur === 'studied_today_vn' ? '' : 'studied_today_vn'));
                }}
                className={`text-left rounded-xl border p-3 transition ${
                  truthFilter === 'studied_today_vn'
                    ? 'ring-2 ring-emerald-600 border-emerald-500 bg-emerald-500/10'
                    : 'bg-emerald-500/[0.04] border-emerald-500/20 hover:border-emerald-500/50'
                }`}
              >
                <div className="text-[11px] text-emerald-700 font-semibold">Học thật hôm nay</div>
                <div className="text-xl font-extrabold text-emerald-700 mt-0.5 tabular-nums">
                  {data.realUserTruth.currentActivityTruth.studiedTodayVN}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {data.realUserTruth.currentActivityTruth.reviewedSrsTodayVN} ôn SRS · bấm lọc
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRealOnly(true);
                  setTruthFilter((cur) => (cur === 'studied_last_7d' ? '' : 'studied_last_7d'));
                }}
                className={`text-left rounded-xl border p-3 transition ${
                  truthFilter === 'studied_last_7d'
                    ? 'ring-2 ring-primary border-primary bg-primary/10'
                    : 'bg-background hover:border-primary/40'
                }`}
              >
                <div className="text-[11px] text-muted-foreground font-semibold">Học thật 7 ngày qua</div>
                <div className="text-xl font-extrabold text-primary mt-0.5 tabular-nums">
                  {data.realUserTruth.currentActivityTruth.studiedLast7d}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  30 ngày: {data.realUserTruth.currentActivityTruth.studiedLast30d} người · bấm lọc
                </div>
              </button>

              <div className="rounded-xl border bg-background p-3">
                <div className="text-[11px] text-muted-foreground font-medium">Đã kích hoạt học (≥1 bài)</div>
                <div className="text-xl font-extrabold mt-0.5 tabular-nums">
                  {data.realUserTruth.activationFunnel.activatedLearners}{' '}
                  <span className="text-xs font-bold text-emerald-600">
                    ({data.realUserTruth.activationFunnel.activationRatePct}%)
                  </span>
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Trên tổng học viên thật</div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRealOnly(true);
                  setTruthFilter((cur) => (cur === 'saved_words_never_studied' ? '' : 'saved_words_never_studied'));
                }}
                className={`text-left rounded-xl border p-3 transition ${
                  truthFilter === 'saved_words_never_studied'
                    ? 'ring-2 ring-amber-500 border-amber-500 bg-amber-500/10'
                    : 'bg-amber-500/[0.04] border-amber-500/20 hover:border-amber-500/50'
                }`}
              >
                <div className="text-[11px] text-amber-700 font-semibold">Có từ · Chưa học bài nào</div>
                <div className="text-xl font-extrabold text-amber-700 mt-0.5 tabular-nums">
                  {data.realUserTruth.activationFunnel.savedWordsNeverStudied}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">Lưu/được giao từ nhưng 0 ôn</div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRealOnly(true);
                  setTruthFilter((cur) => (cur === 'unactivated_zero' ? '' : 'unactivated_zero'));
                }}
                className={`text-left rounded-xl border p-3 transition ${
                  truthFilter === 'unactivated_zero'
                    ? 'ring-2 ring-rose-500 border-rose-500 bg-rose-500/10'
                    : 'bg-rose-500/[0.03] border-rose-500/20 hover:border-rose-500/50'
                }`}
              >
                <div className="text-[11px] text-rose-700 font-semibold">Đăng ký bỏ trắng (0 từ, 0 bài)</div>
                <div className="text-xl font-extrabold text-rose-700 mt-0.5 tabular-nums">
                  {data.realUserTruth.activationFunnel.signedUpZeroWordsZeroStudy}
                </div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  Tồn due ≥3d: {data.realUserTruth.currentActivityTruth.atRiskWithDueBacklog}
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-xl border bg-muted/20 px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-foreground">Tỷ lệ quay lại D1+ (Cohort trưởng thành)</div>
                  <div className="text-[11px] text-muted-foreground">
                    Đăng ký trước {data.realUserTruth.matureCohortRetention.d1Plus.cutoffVNDate} · quay lại học ở ngày tiếp theo
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div className="text-base font-extrabold text-indigo-600 tabular-nums">
                    {data.realUserTruth.matureCohortRetention.d1Plus.ratePct}%
                  </div>
                  <div className="text-[10px] text-muted-foreground tabular-nums">
                    {data.realUserTruth.matureCohortRetention.d1Plus.numerator}/{data.realUserTruth.matureCohortRetention.d1Plus.denominator}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/20 px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-foreground">Giữ chân D7+ / Còn học 7d qua</div>
                  <div className="text-[11px] text-muted-foreground">
                    Nhóm đăng ký ≥7 ngày ({data.realUserTruth.matureCohortRetention.d7Plus.denominator} người)
                  </div>
                </div>
                <div className="text-right shrink-0 ml-3">
                  <div className="text-base font-extrabold text-emerald-600 tabular-nums">
                    {data.realUserTruth.matureCohortRetention.d7Plus.retainedRatePct}% / {data.realUserTruth.matureCohortRetention.d7Plus.activeInLast7dRatePct}%
                  </div>
                  <div className="text-[10px] text-muted-foreground tabular-nums">
                    D7+: {data.realUserTruth.matureCohortRetention.d7Plus.retainedNumerator} · 7d: {data.realUserTruth.matureCohortRetention.d7Plus.activeInLast7dNumerator}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border bg-muted/20 px-3.5 py-2.5 flex items-center justify-between">
                <div>
                  <div className="font-bold text-foreground">So sánh kênh: Lớp học vs Tự đăng ký</div>
                  <div className="text-[11px] text-muted-foreground">Kích hoạt / Giữ chân D7+ thực tế</div>
                </div>
                <div className="text-right shrink-0 ml-3 tabular-nums">
                  <div className="text-[11px] font-bold text-primary">
                    Lớp: {data.realUserTruth.channelComparison.classroomGroup.activationRatePct}% · D7 {data.realUserTruth.channelComparison.classroomGroup.d7RetainedRatePct}%
                  </div>
                  <div className="text-[11px] font-semibold text-muted-foreground">
                    Lẻ: {data.realUserTruth.channelComparison.directSelfServe.activationRatePct}% · D7 {data.realUserTruth.channelComparison.directSelfServe.d7RetainedRatePct}%
                  </div>
                </div>
              </div>
            </div>

            {data.studyFunnel7d && (
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.03] px-3.5 py-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-800 dark:text-indigo-300">
                    <TrendingUp className="h-3.5 w-3.5 text-indigo-600" />
                    <span>
                      Phễu Hoàn Thành Bài Học 7 Ngày Qua: Mở bài{' '}
                      <strong>{data.studyFunnel7d.totalViewActors}</strong> → Bắt đầu{' '}
                      <strong>{data.studyFunnel7d.totalStartActors}</strong> → Học xong{' '}
                      <strong className="text-emerald-700">{data.studyFunnel7d.totalCompleteActors}</strong>
                      {data.studyFunnel7d.overallStartToCompletePct !== null &&
                        ` (${data.studyFunnel7d.overallStartToCompletePct}%)`}
                      {data.studyFunnel7d.totalDropOffActors > 0 &&
                        ` · Bỏ dở ${data.studyFunnel7d.totalDropOffActors}`}
                    </span>
                  </div>
                  <Link
                    href="/admin/analytics"
                    className="text-[11px] font-bold text-indigo-600 hover:underline"
                  >
                    Xem chi tiết 10 module trên Analytics →
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
                  {data.studyFunnel7d.modules.slice(0, 6).map((m) => (
                    <div
                      key={m.key}
                      className="rounded-lg border bg-background px-2.5 py-1.5 flex items-center justify-between gap-1.5 tabular-nums"
                    >
                      <span className="truncate font-medium" title={m.label}>
                        {m.emoji} {m.label.split(' (')[0]}
                      </span>
                      <span className="shrink-0 font-bold text-muted-foreground">
                        {m.startActors}→<span className="text-emerald-700">{m.completeActors}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* KPI */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-9 gap-3">
          {kpiCards.map(k => (
            <div
              key={k.label}
              role={k.onClick ? 'button' : undefined}
              tabIndex={k.onClick ? 0 : undefined}
              onClick={k.onClick}
              onKeyDown={k.onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') k.onClick?.(); } : undefined}
              className={`bg-background border rounded-2xl p-4 shadow-sm ${
                k.onClick ? 'cursor-pointer transition hover:border-primary/40 hover:shadow-md' : ''
              } ${k.active ? 'ring-2 ring-primary border-primary/40' : ''}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${k.bg}`}>
                <k.icon className={`h-4 w-4 ${k.color}`} />
              </div>
              <div className="text-xl font-extrabold tracking-tight">{k.value}</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">{k.label}</div>
              <div className="text-[10px] text-muted-foreground/70">{k.sub}</div>
            </div>
          ))}
        </div>

        {/* Signup chart + segments */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-background border rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-4 w-4 text-primary" />
              <h2 className="font-bold">Đăng ký theo ngày</h2>
              <span className="text-xs text-muted-foreground ml-auto">90 ngày gần nhất</span>
            </div>
            {funnel.length === 0 ? (
              <p className="text-sm text-muted-foreground py-12 text-center">Chưa có dữ liệu đăng ký.</p>
            ) : (
              <CrmSignupChart data={funnel} />
            )}
          </div>

          {/* Segment breakdown */}
          <div className="bg-background border rounded-2xl shadow-sm p-6 space-y-5">
            <SegmentBlock title="Theo gói" entries={[
              { key: 'free', label: 'Free', n: segments.byPlan.free ?? 0, active: planFilter === 'free', on: () => setPlanFilter(planFilter === 'free' ? '' : 'free') },
              { key: 'pro', label: 'Pro', n: segments.byPlan.pro ?? 0, active: planFilter === 'pro', on: () => setPlanFilter(planFilter === 'pro' ? '' : 'pro') },
              { key: 'premium', label: 'Premium', n: segments.byPlan.premium ?? 0, active: planFilter === 'premium', on: () => setPlanFilter(planFilter === 'premium' ? '' : 'premium') },
            ]} />
            <SegmentBlock title="Vòng đời" entries={(['new', 'active', 'at_risk', 'churned'] as Lifecycle[]).map(l => ({
              key: l, label: LIFECYCLE_LABEL[l], n: segments.byLifecycle[l] ?? 0,
              active: lifeFilter === l, on: () => setLifeFilter(lifeFilter === l ? '' : l),
            }))} />
            <SegmentBlock title="Nguồn" entries={(Object.keys(SOURCE_LABEL) as Source[]).map(s => ({
              key: s, label: SOURCE_LABEL[s], n: segments.bySource[s] ?? 0,
              active: sourceFilter === s, on: () => setSourceFilter(sourceFilter === s ? '' : s),
            }))} />
          </div>
        </div>

        {/* Customer table */}
        <div className="bg-background border rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <h2 className="font-bold">Khách hàng</h2>
                <p className="text-sm text-muted-foreground">{filtered.length} / {data.customers.length} người</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUpsellHot((v) => !v);
                    if (!upsellHot) setPlanFilter('free');
                  }}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                    upsellHot
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-orange-500/10 text-orange-700 border-orange-200 hover:bg-orange-500/20'
                  }`}
                >
                  Upsell Free ≥150
                  {typeof kpis.freeHot150 === 'number' ? ` (${kpis.freeHot150})` : ''}
                </button>
                {(planFilter || lifeFilter || sourceFilter || upsellHot || reviewFilter || reviewDate || truthFilter) && (
                  <button onClick={clearFilters}
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
                    <X className="h-3 w-3" /> Xóa lọc
                  </button>
                )}
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm tên / email…"
                    className="pl-8 pr-3 py-2 text-sm border rounded-xl bg-muted/30 focus:outline-none focus:ring-2 focus:ring-primary/20 w-56" />
                </div>
              </div>
            </div>

            {/* Lọc theo ngày ôn tập — chăm sóc */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground flex items-center gap-1 mr-1">
                <Calendar className="h-3.5 w-3.5" /> Ngày ôn
              </span>
              {([
                { key: 'today' as const, label: 'Hôm nay' },
                { key: 'yesterday' as const, label: 'Hôm qua' },
                { key: '7d' as const, label: '7 ngày' },
                { key: 'stale3' as const, label: 'Im ≥3 ngày' },
                { key: 'due' as const, label: 'Có due' },
                { key: 'never' as const, label: 'Chưa ôn' },
              ]).map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => applyReview(chip.key)}
                  className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                    reviewFilter === chip.key && !reviewDate
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/40 text-muted-foreground border-transparent hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground ml-1">
                <span className="font-semibold">Đúng ngày</span>
                <input
                  type="date"
                  value={reviewDate}
                  onChange={(e) => {
                    setReviewDate(e.target.value);
                    if (e.target.value) setReviewFilter('');
                  }}
                  className="px-2 py-1 text-sm border rounded-lg bg-muted/30 focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-muted-foreground">
                  <th className="text-left px-5 py-3 font-semibold">Người dùng</th>
                  <th className="text-center px-3 py-3 font-semibold">Gói</th>
                  <th className="text-center px-3 py-3 font-semibold">Nguồn</th>
                  <th className="text-center px-3 py-3 font-semibold">Vòng đời</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Lần ôn SRS cuối (giờ VN)">Ôn cuối</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Số từ đang đến hạn ôn">Đến hạn</th>
                  <th className="text-right px-3 py-3 font-semibold">Hoạt động</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Từ đã lưu (added_by)">Đã lưu</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Từ đã ôn (SRS review ≥ 1)">Đã học</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Tổng lượt ôn SRS">Lượt ôn</th>
                  <th className="text-right px-3 py-3 font-semibold" title="Lần quên (Again)">Hay quên</th>
                  <th className="text-right px-5 py-3 font-semibold">Đã thanh toán</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.length === 0 ? (
                  <tr><td colSpan={12} className="px-5 py-10 text-center text-muted-foreground">Không có khách phù hợp.</td></tr>
                ) : filtered.slice(0, visibleCount).map(c => (
                  <tr key={c.id} onClick={() => setSelected(c)}
                    className={`hover:bg-muted/20 transition-colors cursor-pointer ${
                      c.plan === 'free' && c.wordCount >= 150 ? 'bg-orange-500/[0.04]' : ''
                    }`}>
                    <td className="px-5 py-3">
                      <div className="font-semibold flex items-center gap-1.5">
                        <span>{c.full_name || 'Chưa đặt tên'}</span>
                        {(c.currentStreak ?? 0) > 0 && (
                          <span className="inline-flex items-center text-[10px] font-bold text-orange-600 bg-orange-500/10 border border-orange-500/20 px-1 py-0.5 rounded" title={`Chuỗi học ${c.currentStreak} ngày`}>
                            🔥{c.currentStreak}d
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">{c.email}</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {c.plan === 'free' && c.wordCount >= 200 && (
                          <span className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 px-1 rounded">Upsell · ≥200 từ</span>
                        )}
                        {c.plan === 'free' && c.wordCount >= 150 && c.wordCount < 200 && (
                          <span className="text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-1 rounded">Upsell · ≥150 từ</span>
                        )}
                        {(c.toeicCount ?? 0) > 0 && (
                          <span className="text-[10px] font-medium text-indigo-600 bg-indigo-50 border border-indigo-200 px-1 rounded" title={`${c.toeicCount} câu TOEIC (${c.toeicAccuracy ?? 0}% đúng)`}>
                            TOEIC {c.toeicCount}
                          </span>
                        )}
                        {(c.readingCount ?? 0) > 0 && (
                          <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 px-1 rounded" title={`${c.readingCount} bài đọc hoàn thành`}>
                            Đọc {c.readingCount}
                          </span>
                        )}
                        {(c.grammarCount ?? 0) > 0 && (
                          <span className="text-[10px] font-medium text-violet-600 bg-violet-50 border border-violet-200 px-1 rounded" title={`${c.grammarCount} bài ngữ pháp`}>
                            Ngữ pháp {c.grammarCount}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${PLAN_STYLE[c.plan] ?? PLAN_STYLE.free}`}>{c.plan}</span>
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-muted-foreground">{SOURCE_LABEL[c.source]}</td>
                    <td className="px-3 py-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${LIFECYCLE_STYLE[c.lifecycle]}`}>{LIFECYCLE_LABEL[c.lifecycle]}</span>
                    </td>
                    <td className="px-3 py-3 text-right text-xs">
                      {c.lastReviewedAt ? (
                        <span className="tabular-nums text-foreground font-medium" title={c.lastReviewedAt}>
                          {daysAgo(c.lastReviewedAt)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {(c.dueCount ?? 0) > 0 ? (
                        <span className="font-bold tabular-nums text-indigo-600">{c.dueCount}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right text-xs text-muted-foreground" title={c.lastActive ? fmtDate(c.lastActive) : undefined}>
                      {daysAgo(c.lastActive)}
                    </td>
                    <td className={`px-3 py-3 text-right font-semibold tabular-nums ${
                      c.plan === 'free' && c.wordCount >= 150 ? 'text-orange-600' : 'text-muted-foreground'
                    }`}>{c.wordCount || '—'}</td>
                    <td className="px-3 py-3 text-right font-semibold text-primary">{c.learnedCount || '—'}</td>
                    <td className="px-3 py-3 text-right text-xs tabular-nums text-muted-foreground">{c.reviewTotal || '—'}</td>
                    <td className="px-3 py-3 text-right text-xs tabular-nums text-rose-600/80">{c.lapsesTotal || '—'}</td>
                    <td className="px-5 py-3 text-right font-bold">{c.totalPaid ? formatVND(c.totalPaid) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filtered.length > visibleCount && (
              <div className="flex items-center justify-center border-t px-4 py-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((v) => v + TABLE_PAGE)}
                  className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
                >
                  Xem thêm {Math.min(TABLE_PAGE, filtered.length - visibleCount)} người (đang hiện {visibleCount}/{filtered.length})
                </button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Detail drawer */}
      {selected && <CustomerDrawer c={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

// ─── Segment list block ───
function SegmentBlock({ title, entries }: {
  title: string;
  entries: { key: string; label: string; n: number; active: boolean; on: () => void }[];
}) {
  return (
    <div>
      <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-2">{title}</h3>
      <div className="space-y-1">
        {entries.map(e => (
          <button key={e.key} onClick={e.on}
            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-sm transition-colors border ${
              e.active ? 'bg-primary/10 border-primary/30 text-primary font-semibold' : 'border-transparent hover:bg-muted/50'
            }`}>
            <span>{e.label}</span>
            <span className="font-bold tabular-nums">{e.n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Detail drawer ───
function CustomerDrawer({ c, onClose }: { c: Customer; onClose: () => void }) {
  const currentStreak = c.currentStreak || c.multiSkill?.gamification.streakDays || 0;
  const toeicQuestions = c.toeicCount || c.multiSkill?.toeic.questionsAnswered || 0;
  const toeicAccuracy = c.toeicAccuracy ?? c.multiSkill?.toeic.accuracyPercent ?? 0;
  const grammarLessons = c.grammarCount || c.multiSkill?.grammar.lessonsCompleted || 0;
  const grammarMicro = c.multiSkill?.grammar.microLessonsPassed ?? grammarLessons;
  const readingArticles = c.readingCount || c.multiSkill?.reading.articlesRead || 0;
  const assessments = c.assessmentCount || 0;
  const vocabPacks = c.vocabPackCount || 0;
  const lastActiveIso = c.trueLastActive || c.lastActive;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div onClick={e => e.stopPropagation()}
        className="relative w-full max-w-lg bg-background h-full shadow-2xl overflow-y-auto">
        <div className="sticky top-0 bg-background/90 backdrop-blur border-b px-5 py-4 flex items-center gap-3 z-10">
          <div className="flex-1">
            <h3 className="font-bold text-lg">{c.full_name || 'Chưa đặt tên'}</h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" /> {c.email}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-lg transition-colors"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5 space-y-4">
          {/* Header Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-md text-[11px] font-black uppercase border ${PLAN_STYLE[c.plan] ?? PLAN_STYLE.free}`}>{c.plan}</span>
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${LIFECYCLE_STYLE[c.lifecycle]}`}>{LIFECYCLE_LABEL[c.lifecycle]}</span>
            <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold border bg-muted/50 text-muted-foreground capitalize">{c.role}</span>
            <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold border bg-muted/50 text-muted-foreground">{SOURCE_LABEL[c.source]}</span>
            {currentStreak > 0 && (
              <span className="px-2.5 py-1 rounded-md text-[11px] font-bold border bg-orange-500/10 text-orange-600 border-orange-500/20 flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                {currentStreak} ngày streak
              </span>
            )}
          </div>

          {/* 1. Từ vựng & Flashcards */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-primary font-bold text-sm">
              <span className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                Từ vựng & Flashcards (SRS)
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {c.learnedCount ? `${c.learnedCount} từ thành thạo` : 'Chưa học SRS'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <StatCompact label="Đã lưu" value={String(c.wordCount)} />
              <StatCompact label="Đã học" value={String(c.learnedCount ?? 0)} />
              <StatCompact label="Lượt ôn" value={String(c.reviewTotal ?? 0)} />
              <StatCompact label="Đang due" value={String(c.dueCount ?? 0)} highlight={Boolean((c.dueCount ?? 0) > 0)} />
              <StatCompact label="Lần quên" value={String(c.lapsesTotal ?? 0)} />
              <StatCompact label="Lượt quiz" value={String(c.quizCount ?? 0)} />
            </div>
            <div className="pt-2 border-t text-xs space-y-1">
              <RowCompact label="Ôn SRS cuối" value={c.lastReviewedAt ? `${fmtDate(c.lastReviewedAt)} (${daysAgo(c.lastReviewedAt)})` : 'Chưa ôn'} />
            </div>
          </div>

          {/* 2. Luyện đề TOEIC */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-indigo-600 font-bold text-sm">
              <span className="flex items-center gap-2">
                <Target className="h-4 w-4" />
                Luyện đề Sát thủ TOEIC
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {toeicQuestions > 0 ? `${toeicQuestions} câu đã làm` : 'Chưa làm đề'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatCompact label="Số câu đã luyện" value={String(toeicQuestions)} highlight={toeicQuestions > 0} />
              <StatCompact label="Độ chính xác" value={`${toeicAccuracy}%`} />
            </div>
            <div className="pt-2 border-t text-xs space-y-1">
              <RowCompact
                label="Luyện TOEIC cuối"
                value={c.lastToeicAt || c.multiSkill?.toeic.lastActive ? `${fmtDate(c.lastToeicAt || c.multiSkill?.toeic.lastActive)} (${daysAgo(c.lastToeicAt || c.multiSkill?.toeic.lastActive)})` : 'Chưa luyện đề'}
              />
            </div>
          </div>

          {/* 3. Ngữ pháp & Micro-lessons */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-violet-600 font-bold text-sm">
              <span className="flex items-center gap-2">
                <Brain className="h-4 w-4" />
                Ngữ pháp & Micro-lessons
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {grammarLessons > 0 ? `${grammarLessons} bài học` : 'Chưa học'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatCompact label="Bài học hoàn thành" value={String(grammarLessons)} highlight={grammarLessons > 0} />
              <StatCompact label="Micro-lessons" value={String(grammarMicro)} />
            </div>
            <div className="pt-2 border-t text-xs space-y-1">
              <RowCompact
                label="Học ngữ pháp cuối"
                value={c.lastGrammarAt || c.multiSkill?.grammar.lastActive ? `${fmtDate(c.lastGrammarAt || c.multiSkill?.grammar.lastActive)} (${daysAgo(c.lastGrammarAt || c.multiSkill?.grammar.lastActive)})` : 'Chưa học'}
              />
            </div>
          </div>

          {/* 4. Bài đọc hàng ngày */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-emerald-600 font-bold text-sm">
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Bài đọc hàng ngày (Daily Reading)
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {readingArticles > 0 ? `${readingArticles} bài đã đọc` : 'Chưa đọc bài'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatCompact label="Bài đọc hoàn thành" value={String(readingArticles)} highlight={readingArticles > 0} />
              <StatCompact label="Trạng thái" value={readingArticles > 0 ? 'Đang đọc đều' : 'Chưa đọc'} />
            </div>
            <div className="pt-2 border-t text-xs space-y-1">
              <RowCompact
                label="Đọc bài cuối"
                value={c.lastReadingAt || c.multiSkill?.reading.lastActive ? `${fmtDate(c.lastReadingAt || c.multiSkill?.reading.lastActive)} (${daysAgo(c.lastReadingAt || c.multiSkill?.reading.lastActive)})` : 'Chưa đọc'}
              />
            </div>
          </div>

          {/* 5. Chuỗi học tập & Đánh giá */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-amber-600 font-bold text-sm">
              <span className="flex items-center gap-2">
                <Flame className="h-4 w-4" />
                Chuỗi học & Đánh giá năng lực
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {currentStreak > 0 ? `${currentStreak} ngày liên tục` : 'Chưa duy trì chuỗi'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <StatCompact label="Chuỗi streak" value={`${currentStreak} ngày`} highlight={currentStreak > 0} />
              <StatCompact label="Thi đánh giá" value={String(assessments)} />
              <StatCompact label="Bộ từ chủ đề" value={String(vocabPacks)} />
            </div>
            <div className="pt-2 border-t text-xs space-y-1">
              <RowCompact
                label="Ngày streak cuối"
                value={c.lastStreakDate || c.multiSkill?.gamification.lastActiveDate ? `${c.lastStreakDate || c.multiSkill?.gamification.lastActiveDate}` : 'Chưa ghi nhận'}
              />
            </div>
          </div>

          {/* 6. Tài chính & Tài khoản */}
          <div className="bg-background border rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between text-slate-700 font-bold text-sm">
              <span className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                Tài chính & Tài khoản
              </span>
              <span className="text-xs font-normal text-muted-foreground">
                {c.groupId ? 'Nhóm active' : 'Cá nhân'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StatCompact label="Tổng đã trả" value={c.totalPaid ? formatVND(c.totalPaid) : '0₫'} highlight={Boolean(c.totalPaid > 0)} />
              <StatCompact label="Thuộc nhóm" value={c.groupId ? 'Có' : 'Không'} />
            </div>
            <div className="pt-2 border-t text-xs space-y-2">
              <RowCompact label="Ngày đăng ký" value={`${fmtDate(c.created_at)} (${daysAgo(c.created_at)})`} />
              <RowCompact label="Hoạt động cuối tổng hợp" value={lastActiveIso ? `${fmtDate(lastActiveIso)} (${daysAgo(lastActiveIso)})` : 'Chưa hoạt động'} />
              <RowCompact label="Gói ghi nhận" value={c.rawPlan + (c.planExpiresAt ? ` · hết hạn ${fmtDate(c.planExpiresAt)}` : '')} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCompact({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`p-2.5 rounded-xl border text-center ${highlight ? 'bg-primary/5 border-primary/20' : 'bg-muted/30 border-transparent'}`}>
      <div className={`text-base font-bold tabular-nums ${highlight ? 'text-primary' : 'text-foreground'}`}>{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5 truncate">{label}</div>
    </div>
  );
}

function RowCompact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-0.5 text-xs">
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function CrmSkeleton() {
  return (
    <div className="min-h-dvh bg-muted/40 font-sans animate-pulse">
      <header className="border-b bg-background/80 backdrop-blur px-4 sm:px-6 flex h-14 items-center gap-4">
        <div className="h-4 w-16 bg-muted rounded-md" />
        <div className="h-5 w-36 bg-muted rounded-md" />
        <div className="ml-auto flex items-center gap-2">
          <div className="h-8 w-20 bg-muted rounded-xl" />
          <div className="h-8 w-20 bg-muted rounded-xl" />
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* KPI Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-9 gap-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="bg-background border rounded-2xl p-4 shadow-sm space-y-2">
              <div className="w-9 h-9 rounded-xl bg-muted" />
              <div className="h-6 w-16 bg-muted rounded" />
              <div className="h-3 w-20 bg-muted/70 rounded" />
            </div>
          ))}
        </div>

        {/* Chart + Segment Skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-background border rounded-2xl shadow-sm p-6 space-y-4">
            <div className="h-5 w-40 bg-muted rounded" />
            <div className="h-[220px] bg-muted/30 rounded-xl" />
          </div>
          <div className="bg-background border rounded-2xl shadow-sm p-6 space-y-4">
            <div className="h-5 w-28 bg-muted rounded" />
            <div className="space-y-2">
              <div className="h-8 bg-muted/30 rounded-lg" />
              <div className="h-8 bg-muted/30 rounded-lg" />
              <div className="h-8 bg-muted/30 rounded-lg" />
            </div>
          </div>
        </div>

        {/* Table Skeleton */}
        <div className="bg-background border rounded-2xl shadow-sm overflow-hidden p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-32 bg-muted rounded" />
            <div className="h-9 w-48 bg-muted rounded-xl" />
          </div>
          <div className="space-y-3 pt-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-10 bg-muted/30 rounded-lg" />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
