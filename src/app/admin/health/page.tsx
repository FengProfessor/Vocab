'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCopy,
  RefreshCw,
  SearchCheck,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import { authFetch } from '@/lib/auth-fetch';
import type {
  WatchdogErrorGroup,
  WatchdogOverviewPayload,
  WatchdogRoleBucket,
} from '@/lib/health-watchdog';

const CACHE_KEY = 'lp:admin:health-watchdog:v1';

function readCachedWatchdog(): WatchdogOverviewPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WatchdogOverviewPayload;
    if (parsed?.success) return parsed;
  } catch {
    /* ignore */
  }
  return null;
}

function broadcastHealthStatus(payload: WatchdogOverviewPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('lp-admin-health-updated', {
      detail: {
        overallStatus: payload.overallStatus,
        openCount: payload.counts.openCriticalAndError,
      },
    }),
  );
}

function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Chưa quét lần nào';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Vừa xong';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

export default function AdminHealthWatchdogPage() {
  const router = useRouter();
  const [data, setData] = useState<WatchdogOverviewPayload | null>(() => readCachedWatchdog());
  const [isLoading, setIsLoading] = useState<boolean>(() => readCachedWatchdog() === null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPatrolling, setIsPatrolling] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [busyFingerprint, setBusyFingerprint] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedRole, setSelectedRole] = useState<'all' | WatchdogRoleBucket>('all');
  const [selectedTab, setSelectedTab] = useState<'open' | 'warning' | 'resolved'>('open');
  const [previewPrompt, setPreviewPrompt] = useState<{ title: string; text: string } | null>(null);

  const loadOverview = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setIsRefreshing(true);

      try {
        const res = await authFetch(`/api/admin/health-watchdog/overview${forceRefresh ? '?refresh=1' : ''}`);
        if (res.status === 401) {
          router.replace('/auth?next=/admin/health');
          return;
        }
        if (res.status === 403) {
          router.replace('/');
          return;
        }
        if (!res.ok) {
          throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
        }
        const json = (await res.json()) as WatchdogOverviewPayload;
        if (json?.success) {
          setData(json);
          setErrorMsg(null);
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
          } catch {
            /* ignore */
          }
          broadcastHealthStatus(json);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được Bảng Sức Khỏe Web.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [router],
  );

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadOverview(true);
    }, 60_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadOverview]);

  const handleRunPatrol = async () => {
    setIsPatrolling(true);
    try {
      const res = await authFetch('/api/admin/health-watchdog/patrol', { method: 'POST' });
      const json = (await res.json()) as WatchdogOverviewPayload & { message?: string };
      if (!res.ok || !json?.success) {
        throw new Error('Chưa hoàn tất lượt quét kiểm tra.');
      }
      setData(json);
      setErrorMsg(null);
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
      } catch {
        /* ignore */
      }
      broadcastHealthStatus(json);
      toast.success(json.message || 'Đã quét xong các trang chính và dữ liệu hệ thống.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không quét được lúc này.');
    } finally {
      setIsPatrolling(false);
    }
  };

  const handleGroupAction = async (
    action: 'resolve' | 'mute' | 'reopen' | 'repair',
    group: WatchdogErrorGroup,
  ) => {
    setBusyFingerprint(group.fingerprint);
    try {
      const res = await authFetch('/api/admin/health-watchdog/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, fingerprint: group.fingerprint }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json?.success) {
        throw new Error(json?.message || 'Chưa xử lý được thao tác này.');
      }
      toast.success(json.message || 'Đã cập nhật trạng thái sự cố.');
      await loadOverview(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lỗi thao tác.');
    } finally {
      setBusyFingerprint(null);
    }
  };

  const handleCopyPrompt = async (group: WatchdogErrorGroup) => {
    const text = group.aiPrompt || `${group.plainTitle}\n${group.plainReason}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Đã chép sẵn mô tả chi tiết để bạn dán thẳng cho AI sửa.');
    } catch {
      setPreviewPrompt({ title: group.plainTitle, text });
      toast.info('Trình duyệt chưa cho tự chép — bạn hãy bôi đen trong khung bên dưới.');
    }
  };

  const allGroups = data?.groups ?? [];
  const roleFiltered =
    selectedRole === 'all'
      ? allGroups
      : allGroups.filter((g) => g.roleBucket === selectedRole);

  const openList = roleFiltered.filter(
    (g) => g.status === 'open' && (g.severity === 'critical' || g.severity === 'error'),
  );
  const warningList = roleFiltered.filter(
    (g) => g.status === 'open' && g.severity === 'warning',
  );
  const doneList = roleFiltered.filter((g) => g.status === 'resolved' || g.status === 'muted');
  const visibleGroups =
    selectedTab === 'open' ? openList : selectedTab === 'warning' ? warningList : doneList;

  const overallClass =
    data?.overallStatus === 'err'
      ? 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-100'
      : data?.overallStatus === 'warn'
        ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
        : 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100';

  const overallDotClass =
    data?.overallStatus === 'err'
      ? 'bg-rose-600'
      : data?.overallStatus === 'warn'
        ? 'bg-amber-500'
        : 'bg-emerald-600';

  const overallHeadline =
    data?.overallStatus === 'err'
      ? `Đang có ${data.counts.openCriticalAndError} vấn đề cần bạn xem`
      : data?.overallStatus === 'warn'
        ? 'Các chức năng chính đang ổn định'
        : 'Toàn bộ hệ thống đang chạy êm';

  const overallSubline =
    data?.overallStatus === 'err'
      ? data.counts.openWarning > 0
        ? `Kèm ${data.counts.openWarning} cảnh báo nhẹ do mạng hoặc thiết bị.`
        : 'Các lỗi giống nhau đã được gom nhóm gọn để bạn xử lý nhanh.'
      : data?.overallStatus === 'warn'
        ? data.counts.openWarning > 0
          ? `Có ${data.counts.openWarning} cảnh báo nhẹ (rớt mạng tạm thời hoặc cấu hình phụ cần rà lại).`
          : 'Một số hạng mục phụ đang ở trạng thái cần lưu ý.'
        : 'Cả 4 nhóm người dùng đều hoạt động ổn định, chưa ghi nhận sự cố tồn đọng.';

  return (
    <main className="max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-clip">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4" />
            <span>Bảng Sức Khỏe Web · Giám sát nội bộ</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Theo dõi lỗi toàn bộ vai trò &amp; hạn mức
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>Kiểm tra tự động gần nhất: {formatVnDateTime(data?.lastPatrolAt)}</span>
            {data && (
              <span className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {data.cached ? (data.stale ? 'Cache SWR (đang cập nhật)' : 'Cache SWR') : 'Trực tiếp'}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunPatrol()}
            disabled={isPatrolling}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors disabled:opacity-60"
          >
            <SearchCheck className="h-4 w-4" />
            <span>{isPatrolling ? 'Đang quét...' : 'Quét kiểm tra ngay'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              autoRefresh
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}
            />
            <span>Tự cập nhật (60s)</span>
          </button>

          <button
            type="button"
            onClick={() => void loadOverview(true)}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <Link
            href="/admin/analytics"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <BarChart3 className="h-4 w-4 text-indigo-600" />
            <span>Thống kê tính năng</span>
          </Link>
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isLoading && !data ? (
        <div className="h-56 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : data ? (
        <>
          {/* Overall Banner */}
          <section className={`rounded-2xl border p-4 flex items-center gap-3 ${overallClass}`}>
            <span className={`h-3 w-3 rounded-full shrink-0 ${overallDotClass}`} />
            <div className="min-w-0">
              <p className="font-bold text-sm sm:text-base">{overallHeadline}</p>
              <p className="text-xs sm:text-sm opacity-90">{overallSubline}</p>
            </div>
          </section>

          {!data.tableReady && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50/90 dark:border-amber-900 dark:bg-amber-950/30 p-3.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Kho lưu nhóm sự cố mới chưa được tạo trên cơ sở dữ liệu. Đèn hạ tầng, nhịp đập VNU Bậc 3 và thanh hạn mức vẫn đang đọc trực tiếp; khi phát hành kèm cập nhật cơ sở dữ liệu, phần gom lỗi sẽ tự hoạt động đầy đủ.
              </span>
            </section>
          )}

          {/* 4 Role Lights */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Bảng đèn 4 vai trò người dùng
              </h2>
              {selectedRole !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedRole('all')}
                  className="text-xs font-semibold text-indigo-600 hover:underline min-h-[36px] px-2"
                >
                  Xem tất cả vai trò
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {data.roleLights.map((role) => {
                const isSelected = selectedRole === role.key;
                const badgeClass =
                  role.status === 'err'
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    : role.status === 'warn'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
                const dotClass =
                  role.status === 'err'
                    ? 'bg-rose-600'
                    : role.status === 'warn'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';
                const labelText =
                  role.actionableCount > 0
                    ? `${role.actionableCount} lỗi cần sửa`
                    : role.warningCount > 0
                      ? `${role.warningCount} cảnh báo nhẹ`
                      : 'Đang êm';
                return (
                  <button
                    key={role.key}
                    type="button"
                    onClick={() => setSelectedRole(isSelected ? 'all' : role.key)}
                    className={`min-h-[78px] rounded-2xl border p-3.5 text-left transition-all flex flex-col justify-between bg-white dark:bg-slate-900 ${
                      isSelected
                        ? 'border-indigo-600 ring-2 ring-indigo-600/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {role.label}
                    </span>
                    <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
                      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                      {labelText}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4 Infrastructure Lights */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              4 đèn hạ tầng cốt lõi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {data.infraLights.map((item) => {
                const pillClass =
                  item.status === 'down'
                    ? 'bg-rose-100 text-rose-800'
                    : item.status === 'degraded'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800';
                const statusText =
                  item.status === 'down'
                    ? 'Đang trục trặc'
                    : item.status === 'degraded'
                      ? 'Chờ rà lại'
                      : 'Ổn định';
                return (
                  <div
                    key={item.key}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.label}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${pillClass}`}>
                        {statusText}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4 Quota Meters */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Hạn mức lưu trữ &amp; tải hôm nay
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.quotaMeters.map((m) => {
                const fillClass =
                  m.status === 'danger'
                    ? 'bg-rose-600'
                    : m.status === 'warn'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600';
                const badgeClass =
                  m.status === 'danger'
                    ? 'bg-rose-100 text-rose-800'
                    : m.status === 'warn'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800';
                return (
                  <div
                    key={m.key}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {m.label}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${badgeClass}`}>
                        {m.percent}%
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-1 text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100">
                        {m.usedLabel}
                      </span>
                      <span className="text-slate-500">Trần: {m.limitLabel}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${fillClass}`}
                        style={{ width: `${Math.min(100, Math.max(m.used > 0 ? 2 : 0, m.percent))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.detail}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* VNU Bậc 3 Pulse */}
          <section className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  🎓 Nhịp đập VNU Bậc 3 ({data.vnuPulse.days} ngày gần nhất)
                </h2>
                <p className="text-xs text-slate-500">
                  {data.vnuPulse.authUsers} học viên đăng nhập · {data.vnuPulse.guestSessions} phiên khách ({data.vnuPulse.guestSharePct}% lượt từ khách chưa đăng nhập)
                </p>
              </div>
              <Link
                href="/admin/analytics"
                className="inline-flex min-h-[38px] items-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
              >
                Xem chi tiết phễu →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
              {[
                { label: 'Lượt xem', val: data.vnuPulse.totalViews },
                { label: 'Mở Luyện tập', val: data.vnuPulse.practiceViews },
                { label: 'Mở Thi thử', val: data.vnuPulse.examViews },
                { label: 'Bắt đầu làm', val: data.vnuPulse.starts },
                { label: 'Nộp bài xong', val: data.vnuPulse.completes },
                { label: 'Lưu điểm DB', val: data.vnuPulse.dbAssessments },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-2.5"
                >
                  <p className="text-[11px] text-slate-500">{stat.label}</p>
                  <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
                    {stat.val.toLocaleString('vi-VN')}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Prompt preview fallback if clipboard blocked */}
          {previewPrompt && (
            <section className="rounded-2xl border border-slate-300 bg-slate-50 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-900">
                  Mô tả lỗi cho AI: {previewPrompt.title}
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewPrompt(null)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2 py-1"
                >
                  Đóng
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-words text-[11px] font-mono bg-white border rounded-xl p-3 text-slate-700">
                {previewPrompt.text}
              </pre>
            </section>
          )}

          {/* Error Groups Tabs & List */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'open', label: `Đang cần xử lý (${openList.length})` },
                  { id: 'warning', label: `Lỗi nhẹ / Mạng (${warningList.length})` },
                  { id: 'resolved', label: `Đã xong / Tạm ẩn (${doneList.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedTab(tab.id)}
                  className={`min-h-[40px] rounded-full px-4 py-1.5 text-xs font-bold border transition-colors ${
                    selectedTab === tab.id
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {visibleGroups.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
                Mục này đang trống — chưa ghi nhận sự cố nào phù hợp bộ lọc.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleGroups.map((g) => {
                  const sevClass =
                    g.severity === 'critical'
                      ? 'bg-rose-100 text-rose-800'
                      : g.severity === 'error'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700';
                  const sevLabel =
                    g.severity === 'critical'
                      ? 'Nghiêm trọng'
                      : g.severity === 'error'
                        ? 'Cần sửa'
                        : 'Lỗi nhẹ';
                  const isBusy = busyFingerprint === g.fingerprint;

                  return (
                    <article
                      key={g.fingerprint}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${sevClass}`}>
                            {sevLabel}
                          </span>
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {g.roleLabel}
                          </span>
                          {g.status === 'muted' && (
                            <span className="rounded-full bg-amber-100 text-amber-800 px-2.5 py-0.5 text-[11px] font-semibold">
                              Đang tạm ẩn
                            </span>
                          )}
                          {g.status === 'resolved' && (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-semibold">
                              Đã xong
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 tabular-nums">
                          Xảy ra {g.count} lần · {g.affectedUsersCount} người gặp
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white break-words">
                          {g.plainTitle}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 break-words">
                          {g.plainReason}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                        <span>Ai gặp: {g.lastActorLabel}</span>
                        <span>Màn hình: {g.plainScreen}</span>
                        {g.deviceLabel && <span>Thiết bị: {g.deviceLabel}</span>}
                        <span>Gần nhất: {formatVnDateTime(g.lastSeenAt)}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {g.repairKind && g.status !== 'resolved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleGroupAction('repair', g)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            <span>{g.repairLabel || 'Tự kiểm tra lại'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(g)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100"
                        >
                          <ClipboardCopy className="h-3.5 w-3.5" />
                          <span>Chép gửi AI sửa</span>
                        </button>

                        {g.status !== 'resolved' ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleGroupAction('resolve', g)}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Đã xong</span>
                            </button>
                            {g.status !== 'muted' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleGroupAction('mute', g)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-60"
                              >
                                Tạm ẩn 24h
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleGroupAction('reopen', g)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 disabled:opacity-60"
                          >
                            Mở lại theo dõi
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* System Limits & Retention Rules */}
          <section className="space-y-2.5 pt-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Giới hạn thao tác &amp; Quy tắc tự dọn đang áp trên web
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.systemLimits.map((lg) => (
                <div
                  key={lg.key}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
                >
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">{lg.title}</h3>
                  <ul className="space-y-2 divide-y divide-dashed divide-slate-200 dark:divide-slate-800">
                    {lg.items.map((item) => (
                      <li key={item.label} className="pt-2 first:pt-0 text-xs space-y-0.5">
                        <p className="text-slate-500 dark:text-slate-400">{item.label}</p>
                        <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                          {item.limit}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
