'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCopy,
  RefreshCw,
  SearchCheck,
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

export default function AdminHealthWatchdogPage() {
  const router = useRouter();
  const [data, setData] = useState<WatchdogOverviewPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPatrolling, setIsPatrolling] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [busyFingerprint, setBusyFingerprint] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedRole, setSelectedRole] = useState<'all' | WatchdogRoleBucket>('all');
  const [selectedTab, setSelectedTab] = useState<'open' | 'warning' | 'resolved'>('open');
  const [previewPrompt, setPreviewPrompt] = useState<{ title: string; text: string } | null>(null);

  const fetchOverview = useCallback(
    async (forceRefresh: boolean) => {
      const res = await authFetch(
        `/api/admin/health-watchdog/overview${forceRefresh ? '?refresh=1' : ''}`,
      );
      if (res.status === 401) {
        router.replace('/auth?next=/admin/health');
        return null;
      }
      if (res.status === 403) {
        router.replace('/');
        return null;
      }
      if (!res.ok) {
        throw new Error(`Không tải được dữ liệu (mã ${res.status})`);
      }
      return (await res.json()) as WatchdogOverviewPayload;
    },
    [router],
  );

  const applyPayload = useCallback((json: WatchdogOverviewPayload) => {
    setData(json);
    setErrorMsg(null);
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify(json));
    } catch {
      /* ignore */
    }
    broadcastHealthStatus(json);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      // Hydrate inside effect (never in useState initializer) to avoid React #418
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as WatchdogOverviewPayload;
          if (parsed?.success) {
            setData(parsed);
            setIsLoading(false);
          }
        }
      } catch {
        /* ignore */
      }

      try {
        const json = await fetchOverview(false);
        if (!cancelled && json?.success) {
          applyPayload(json);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được Bảng Sức Khỏe Web.');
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
  }, [fetchOverview, applyPayload]);

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const json = await fetchOverview(true);
      if (json?.success) {
        applyPayload(json);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Chưa tải được Bảng Sức Khỏe Web.');
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchOverview, applyPayload]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void handleManualRefresh();
    }, 60_000);
    return () => clearInterval(timer);
  }, [autoRefresh, handleManualRefresh]);

  const handleRunPatrol = async () => {
    setIsPatrolling(true);
    try {
      const res = await authFetch('/api/admin/health-watchdog/patrol', { method: 'POST' });
      const json = (await res.json()) as WatchdogOverviewPayload & { message?: string };
      if (!res.ok || !json?.success) {
        throw new Error('Chưa hoàn tất lượt quét kiểm tra.');
      }
      applyPayload(json);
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
      await handleManualRefresh();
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
      toast.success('Đã chép mô tả chi tiết để dán thẳng cho AI sửa.');
    } catch {
      setPreviewPrompt({ title: group.plainTitle, text });
      toast.info('Trình duyệt chưa cho tự chép — hãy bôi đen trong khung bên dưới.');
    }
  };

  const allGroups = data?.groups ?? [];
  const roleFiltered =
    selectedRole === 'all' ? allGroups : allGroups.filter((g) => g.roleBucket === selectedRole);

  const openList = roleFiltered.filter(
    (g) => g.status === 'open' && (g.severity === 'critical' || g.severity === 'error'),
  );
  const warningList = roleFiltered.filter(
    (g) => g.status === 'open' && g.severity === 'warning',
  );
  const doneList = roleFiltered.filter((g) => g.status === 'resolved' || g.status === 'muted');
  const visibleGroups =
    selectedTab === 'open' ? openList : selectedTab === 'warning' ? warningList : doneList;

  const overallBannerStyle =
    data?.overallStatus === 'err'
      ? 'border-[#B91C1C]/35 bg-[#FEF2F2] text-[#7F1D1D] dark:border-[#7F1D1D] dark:bg-[#2A1515] dark:text-[#FCA5A5]'
      : data?.overallStatus === 'warn'
        ? 'border-[#B45309]/35 bg-[#FFFBEB] text-[#78350F] dark:border-[#78350F] dark:bg-[#261D0D] dark:text-[#FCD34D]'
        : 'border-[#15803D]/30 bg-[#F0FDF4] text-[#14532D] dark:border-[#14532D] dark:bg-[#112419] dark:text-[#86EFAC]';

  const overallDot =
    data?.overallStatus === 'err'
      ? 'bg-[#B91C1C]'
      : data?.overallStatus === 'warn'
        ? 'bg-[#B45309]'
        : 'bg-[#15803D]';

  const overallHeadline =
    data?.overallStatus === 'err'
      ? `Đang có ${data.counts.openCriticalAndError} vấn đề cần xem`
      : data?.overallStatus === 'warn'
        ? 'Các chức năng chính hoạt động — có hạng mục chậm hoặc cần rà lại'
        : 'Toàn bộ hệ thống đang chạy êm';

  const overallSubline =
    data?.overallStatus === 'err'
      ? data.counts.openWarning > 0
        ? `Kèm ${data.counts.openWarning} cảnh báo nhẹ do mạng hoặc thiết bị.`
        : 'Các lỗi giống nhau đã được gom nhóm gọn để xử lý nhanh.'
      : data?.overallStatus === 'warn'
        ? data.counts.openWarning > 0
          ? `Ghi nhận ${data.counts.openWarning} cảnh báo nhẹ.`
          : 'Xem chi tiết từng đèn hạ tầng bên dưới.'
        : 'Cả 4 nhóm người dùng hoạt động bình thường, chưa có sự cố tồn đọng.';

  return (
    <main className="max-w-[1240px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4 overflow-x-clip">
      {/* Compact 1-row header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold leading-[1.3] tracking-[-0.018em] text-balance overflow-visible py-0.5">
            Sức khỏe hệ thống
          </h1>
          <span className="text-xs font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
            {formatVnDateTime(data?.lastPatrolAt)}
            {data ? ` · ${data.cached ? (data.stale ? 'SWR cũ' : 'SWR') : 'Trực tiếp'}` : ''}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleRunPatrol()}
            disabled={isPatrolling}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-[4px] bg-[#141413] text-[#F4F3EE] hover:bg-[#2A2A28] dark:bg-[#F4F3EE] dark:text-[#141413] dark:hover:bg-[#E3E0D8] px-3.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <SearchCheck className="h-3.5 w-3.5" />
            <span>{isPatrolling ? 'Đang quét...' : 'Quét kiểm tra'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={isRefreshing}
            className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-3 text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1] dark:hover:bg-[#232320] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center gap-1.5 rounded-[4px] border px-3 text-xs font-mono font-medium transition-colors whitespace-nowrap ${
              autoRefresh
                ? 'border-[#15803D] bg-[#F0FDF4] text-[#14532D] dark:bg-[#112419] dark:text-[#86EFAC]'
                : 'border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] text-[#57554E] dark:text-[#A3A096] hover:text-[#141413]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? 'bg-[#15803D]' : 'bg-[#A3A096]'}`}
              aria-hidden="true"
            />
            <span>60s</span>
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
          <div className="h-14 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
          <div className="h-24 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
          <div className="h-48 rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816]" />
        </div>
      ) : data ? (
        <>
          {/* Compact Status Strip */}
          <section className={`rounded-[6px] border px-4 py-3 flex items-start gap-2.5 ${overallBannerStyle}`}>
            <span className={`h-2 w-2 rounded-full shrink-0 mt-1.5 ${overallDot}`} aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-[1.35]">{overallHeadline}</p>
              <p className="text-xs opacity-90">{overallSubline}</p>
            </div>
          </section>

          {!data.tableReady && (
            <section className="rounded-[4px] border border-[#B45309]/35 bg-[#FFFBEB] dark:bg-[#261D0D] px-3.5 py-2.5 text-xs text-[#78350F] dark:text-[#FCD34D] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Kho lưu nhóm sự cố chưa sẵn sàng trên cơ sở dữ liệu. Đèn hạ tầng, nhịp tim VNU và hạn mức vẫn đang đọc trực tiếp.
              </span>
            </section>
          )}

          {/* 4 Role Lights — unified 1px hairline ledger */}
          <section className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
                4 vai trò người dùng
              </h2>
              {selectedRole !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedRole('all')}
                  className="text-xs font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline min-h-[36px] px-1"
                >
                  Hiện tất cả vai trò
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28] border border-[#D8D5CC] dark:border-[#2C2C28] rounded-[6px] overflow-hidden">
              {data.roleLights.map((role) => {
                const isSelected = selectedRole === role.key;
                const dotClass =
                  role.status === 'err'
                    ? 'bg-[#B91C1C]'
                    : role.status === 'warn'
                      ? 'bg-[#B45309]'
                      : 'bg-[#15803D]';
                const statusColor =
                  role.status === 'err'
                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                    : role.status === 'warn'
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : 'text-[#15803D] dark:text-[#4ADE80]';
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
                    onClick={() => setSelectedRole((prev) => (prev === role.key ? 'all' : role.key))}
                    className={`min-h-[68px] text-left p-3 sm:p-3.5 transition-colors flex flex-col justify-between gap-1 ${
                      isSelected
                        ? 'bg-[#EAE8E1] dark:bg-[#262623]'
                        : 'bg-white dark:bg-[#181816] hover:bg-[#FAF9F5] dark:hover:bg-[#1E1E1B]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
                      {role.label}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-xs font-mono font-medium ${statusColor}`}>
                      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
                      <span>{labelText}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4 Core Infra Lights */}
          <section className="space-y-1.5">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
              Hạ tầng cốt lõi
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28] border border-[#D8D5CC] dark:border-[#2C2C28] rounded-[6px] overflow-hidden">
              {data.infraLights.map((item) => {
                const stampClass =
                  item.status === 'down'
                    ? 'border-[#B91C1C]/35 bg-[#FEF2F2] text-[#991B1B] dark:bg-[#2A1515] dark:text-[#FCA5A5]'
                    : item.status === 'degraded'
                      ? 'border-[#B45309]/35 bg-[#FFFBEB] text-[#92400E] dark:bg-[#261D0D] dark:text-[#FCD34D]'
                      : 'border-[#15803D]/30 bg-[#F0FDF4] text-[#166534] dark:bg-[#112419] dark:text-[#86EFAC]';
                const statusText =
                  item.status === 'down'
                    ? 'Trục trặc'
                    : item.status === 'degraded'
                      ? 'Chậm'
                      : 'Ổn định';
                return (
                  <div
                    key={item.key}
                    className="bg-white dark:bg-[#181816] p-3 sm:p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
                        {item.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-[2px] border px-1.5 py-px text-[10px] font-mono font-semibold uppercase ${stampClass}`}
                      >
                        {statusText}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4 Quota Meters */}
          <section className="space-y-1.5">
            <h2 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#57554E] dark:text-[#A3A096]">
              Hạn mức lưu trữ &amp; tải hôm nay
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28] border border-[#D8D5CC] dark:border-[#2C2C28] rounded-[6px] overflow-hidden">
              {data.quotaMeters.map((m) => {
                const fillClass =
                  m.status === 'danger'
                    ? 'bg-[#B91C1C]'
                    : m.status === 'warn'
                      ? 'bg-[#B45309]'
                      : 'bg-[#0F4C81]';
                const pctClass =
                  m.status === 'danger'
                    ? 'text-[#B91C1C] dark:text-[#F87171]'
                    : m.status === 'warn'
                      ? 'text-[#B45309] dark:text-[#FBBF24]'
                      : 'text-[#141413] dark:text-[#F4F3EE]';
                return (
                  <div key={m.key} className="bg-white dark:bg-[#181816] p-3.5 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
                        {m.label}
                      </span>
                      <span className={`text-xs font-mono font-bold tabular-nums ${pctClass}`}>
                        {m.percent.toLocaleString('vi-VN')}%
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-1 text-[11px] font-mono tabular-nums">
                      <span className="font-semibold text-[#141413] dark:text-[#F4F3EE]">
                        {m.usedLabel}
                      </span>
                      <span className="text-[#7A776D] dark:text-[#78756C]">Trần: {m.limitLabel}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-[2px] bg-[#EAE8E1] dark:bg-[#262623] overflow-hidden">
                      <div
                        className={`h-full rounded-[2px] transition-[width] duration-300 ${fillClass}`}
                        style={{
                          width: `${Math.min(100, Math.max(m.used > 0 ? 2 : 0, m.percent))}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[#57554E] dark:text-[#A3A096]">{m.detail}</p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* VNU Bậc 3 Pulse — single hairline strip */}
          <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <div className="px-3.5 sm:px-4 py-2.5 border-b border-[#D8D5CC] dark:border-[#2C2C28] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#141413] dark:text-[#F4F3EE]">
                  Nhịp VNU Bậc 3 ({data.vnuPulse.days}d)
                </h2>
                <span className="text-[11px] font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                  {data.vnuPulse.authUsers.toLocaleString('vi-VN')} đăng nhập ·{' '}
                  {data.vnuPulse.guestSessions.toLocaleString('vi-VN')} phiên khách (
                  {data.vnuPulse.guestSharePct.toLocaleString('vi-VN')}%)
                </span>
              </div>
              <Link
                href="/admin/analytics"
                className="inline-flex min-h-[36px] sm:min-h-0 items-center gap-1 text-xs font-medium text-[#0F4C81] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
              >
                <span>Phễu chi tiết</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-px bg-[#E3E0D8] dark:bg-[#262623]">
              {[
                { label: 'Lượt xem', value: data.vnuPulse.totalViews },
                { label: 'Luyện tập', value: data.vnuPulse.practiceViews },
                { label: 'Thi thử', value: data.vnuPulse.examViews },
                { label: 'Bắt đầu', value: data.vnuPulse.starts },
                { label: 'Nộp xong', value: data.vnuPulse.completes },
                { label: 'Lưu DB', value: data.vnuPulse.dbAssessments },
              ].map((cell) => (
                <div key={cell.label} className="bg-white dark:bg-[#181816] px-3 py-2.5">
                  <div className="text-[10px] font-medium uppercase tracking-[0.05em] text-[#7A776D] dark:text-[#78756C]">
                    {cell.label}
                  </div>
                  <div className="text-base sm:text-lg font-bold font-mono tabular-nums text-[#141413] dark:text-[#F4F3EE] mt-0.5">
                    {cell.value.toLocaleString('vi-VN')}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Incident Queue */}
          <section className="rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <div className="px-3.5 sm:px-4 border-b border-[#D8D5CC] dark:border-[#2C2C28] flex flex-wrap items-center gap-4">
              {[
                { key: 'open' as const, label: 'Đang cần xử lý', count: openList.length },
                { key: 'warning' as const, label: 'Lỗi nhẹ / Mạng', count: warningList.length },
                { key: 'resolved' as const, label: 'Đã xong / Tạm ẩn', count: doneList.length },
              ].map((tab) => {
                const active = selectedTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedTab(tab.key)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 border-b-2 text-xs whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#141413] text-[#141413] font-semibold dark:border-[#F4F3EE] dark:text-[#F4F3EE]'
                        : 'border-transparent text-[#57554E] dark:text-[#A3A096] font-medium hover:text-[#141413]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono tabular-nums text-[11px] text-[#7A776D]">
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {previewPrompt && (
              <div className="m-3.5 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#FAF9F5] dark:bg-[#141413] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#141413] dark:text-[#F4F3EE]">
                    Nội dung gửi AI sửa: {previewPrompt.title}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPreviewPrompt(null)}
                    className="min-h-[36px] px-2 text-xs font-medium text-[#57554E] hover:text-[#141413]"
                  >
                    Đóng
                  </button>
                </div>
                <textarea
                  readOnly
                  value={previewPrompt.text}
                  rows={8}
                  className="w-full rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] p-2.5 font-mono text-base sm:text-xs text-[#141413] dark:text-[#F4F3EE]"
                />
              </div>
            )}

            {visibleGroups.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#57554E] dark:text-[#A3A096]">
                {selectedTab === 'open'
                  ? 'Chưa ghi nhận lỗi cần xử lý.'
                  : selectedTab === 'warning'
                    ? 'Không có cảnh báo nhẹ nào đang mở.'
                    : 'Chưa có mục nào được đánh dấu đã xong hoặc tạm ẩn.'}
              </div>
            ) : (
              <div className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                {visibleGroups.map((g) => {
                  const isBusy = busyFingerprint === g.fingerprint;
                  const sevClass =
                    g.severity === 'critical'
                      ? 'border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B]'
                      : g.severity === 'error'
                        ? 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#B45309]/35 bg-[#FFFBEB] text-[#92400E]';
                  const sevText =
                    g.severity === 'critical'
                      ? 'Khẩn'
                      : g.severity === 'error'
                        ? 'Cần sửa'
                        : 'Nhẹ';

                  return (
                    <article key={g.id} className="p-3.5 sm:p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className={`rounded-[2px] border px-1.5 py-px font-mono font-semibold uppercase ${sevClass}`}>
                          {sevText}
                        </span>
                        <span className="rounded-[2px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#F2F1EC] dark:bg-[#232320] px-1.5 py-px font-medium text-[#57554E] dark:text-[#A3A096]">
                          {g.roleLabel}
                        </span>
                        <span className="font-mono tabular-nums text-[#57554E] dark:text-[#A3A096]">
                          {g.count.toLocaleString('vi-VN')} lần · {g.affectedUsersCount} người ·{' '}
                          {formatVnDateTime(g.lastSeenAt)}
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <h3 className="text-sm font-semibold text-[#141413] dark:text-[#F4F3EE]">
                          {g.plainTitle}
                        </h3>
                        <p className="text-xs text-[#57554E] dark:text-[#A3A096] leading-relaxed">
                          {g.plainReason}
                        </p>
                      </div>

                      <div className="text-[11px] font-mono text-[#7A776D] dark:text-[#78756C]">
                        Vị trí: {g.plainScreen}
                        {g.lastActionLabel ? ` · Thao tác: ${g.lastActionLabel}` : ''}
                        {g.deviceLabel ? ` · ${g.deviceLabel}` : ''}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {g.repairKind && g.status !== 'resolved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleGroupAction('repair', g)}
                            className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-[4px] bg-[#141413] text-[#F4F3EE] hover:bg-[#2A2A28] px-3 text-xs font-semibold disabled:opacity-50"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                            <span>{g.repairLabel || 'Tự kiểm tra lại'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(g)}
                          className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-[#FAF9F5] dark:bg-[#1F1F1D] px-3 text-xs font-medium text-[#141413] dark:text-[#F4F3EE] hover:bg-[#EAE8E1]"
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
                              className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 rounded-[4px] border border-[#15803D]/35 bg-[#F0FDF4] px-3 text-xs font-medium text-[#166534] hover:bg-[#DCFCE7] disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Đã xong</span>
                            </button>
                            {g.status !== 'muted' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleGroupAction('mute', g)}
                                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-3 text-xs font-medium text-[#57554E] dark:text-[#A3A096] hover:text-[#141413] disabled:opacity-50"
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
                            className="inline-flex min-h-[44px] sm:min-h-[32px] items-center rounded-[4px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] px-3 text-xs font-medium text-[#57554E] hover:text-[#141413] disabled:opacity-50"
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

          {/* Collapsible System Limits (closed by default to keep ops view compact) */}
          <details className="group rounded-[6px] border border-[#D8D5CC] dark:border-[#2C2C28] bg-white dark:bg-[#181816] overflow-hidden">
            <summary className="list-none cursor-pointer px-4 py-3 flex items-center justify-between gap-2 text-xs font-semibold text-[#141413] dark:text-[#F4F3EE] hover:bg-[#FAF9F5] dark:hover:bg-[#1F1F1D] transition-colors min-h-[44px]">
              <span>Giới hạn thao tác &amp; Quy tắc tự dọn ({data.systemLimits.length} nhóm)</span>
              <ChevronDown className="h-4 w-4 text-[#57554E] transition-transform group-open:rotate-180 shrink-0" />
            </summary>
            <div className="border-t border-[#D8D5CC] dark:border-[#2C2C28] grid grid-cols-1 md:grid-cols-2 gap-px bg-[#D8D5CC] dark:bg-[#2C2C28]">
              {data.systemLimits.map((lg) => (
                <div key={lg.key} className="bg-white dark:bg-[#181816] p-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-[#57554E] dark:text-[#A3A096]">
                    {lg.title}
                  </h3>
                  <ul className="divide-y divide-[#E3E0D8] dark:divide-[#262623]">
                    {lg.items.map((item) => (
                      <li key={item.label} className="py-1.5 first:pt-0 last:pb-0 text-xs space-y-0.5">
                        <p className="text-[#57554E] dark:text-[#A3A096]">{item.label}</p>
                        <p className="font-mono text-[11px] font-medium text-[#141413] dark:text-[#F4F3EE]">
                          {item.limit}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
        </>
      ) : null}
    </main>
  );
}
