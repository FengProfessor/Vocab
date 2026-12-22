'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Crown,
  Globe,
  Loader2,
  Scale,
  School,
  Swords,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { authFetch } from '@/lib/auth-fetch';
import { ALL_DIFFICULTY_TIERS } from '@/lib/arena/difficulty-engine';
import { LEADERBOARD_PERIODS, formatResetCountdown } from '@/lib/arena/periods';
import type {
  ArenaLeaderboardResponse,
  ArenaLeaderboardRow,
  LeaderboardPeriod,
  LeaderboardScope,
  LeaderboardTrack,
} from '@/lib/arena/types';

interface ClassroomOption {
  id: string;
  name: string;
}

interface ArenaLeaderboardPanelProps {
  classrooms?: ClassroomOption[];
  defaultPeriod?: LeaderboardPeriod;
  compactHeader?: boolean;
  onStartDuel?: () => void;
}

function hashColor(userId: string): string {
  const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#ef4444', '#14b8a6'];
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = userId.charCodeAt(i) + ((h << 5) - h);
  return colors[Math.abs(h) % colors.length]!;
}

export function ArenaLeaderboardPanel({
  classrooms = [],
  defaultPeriod = 'week',
  compactHeader = false,
  onStartDuel,
}: ArenaLeaderboardPanelProps) {
  const [period, setPeriod] = useState<LeaderboardPeriod>(defaultPeriod);
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const [classroomId, setClassroomId] = useState<string>(classrooms[0]?.id ?? '');
  const [track, setTrack] = useState<LeaderboardTrack>('overall');
  const [data, setData] = useState<ArenaLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showFairRules, setShowFairRules] = useState(false);

  useEffect(() => {
    if (classrooms.length > 0 && !classroomId) {
      setClassroomId(classrooms[0]!.id);
    }
  }, [classrooms, classroomId]);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        period,
        scope,
        track,
        limit: '50',
      });
      if (scope === 'classroom' && classroomId) {
        qs.set('classroomId', classroomId);
      }
      const res = await authFetch(`/api/arena/leaderboard?${qs.toString()}`);
      const json = (await res.json()) as ArenaLeaderboardResponse;
      if (json && json.success) {
        setData(json);
      }
    } catch {
      // keep previous view on transient error
    } finally {
      setLoading(false);
    }
  }, [period, scope, classroomId, track]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const entries = data?.entries ?? [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const podiumOrder: Array<ArenaLeaderboardRow | undefined> =
    top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;

  return (
    <div className="space-y-4">
      {/* Header & Fair Rules CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-4 text-white shadow-lg sm:p-5">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className={compactHeader ? 'text-base font-black sm:text-lg' : 'text-lg font-black sm:text-xl'}>
              Bảng Xếp Hạng Sân Chơi Online
            </h2>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span>{data?.window.labelVi ?? 'BXH'} ({data?.window.subLabelVi ?? '...'})</span>
            {data?.window && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-amber-300">
                <Clock className="h-3 w-3" /> Làm mới sau {formatResetCountdown(data.window.resetInMs)}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFairRules(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
          >
            <Scale className="h-3.5 w-3.5" /> Luật tính điểm công bằng
          </button>
          {onStartDuel && (
            <button
              type="button"
              onClick={onStartDuel}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-1.5 text-xs font-black text-slate-950 shadow hover:brightness-110"
            >
              <Swords className="h-3.5 w-3.5" /> Đấu WordCrush VS
            </button>
          )}
        </div>
      </div>

      {/* Period Tabs: Ngày · Tuần · Tháng · Quý · Năm */}
      <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {LEADERBOARD_PERIODS.map((p) => {
          const active = period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              aria-pressed={active}
              className={`min-h-[40px] rounded-xl px-2 py-2 text-xs font-extrabold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <span className="sm:hidden">{p.shortLabel}</span>
              <span className="hidden sm:inline">{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Scope & Track Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {[
            { id: 'overall' as const, label: 'Điểm Sân Chơi', icon: Trophy },
            { id: 'pvp' as const, label: 'Elo PvP', icon: Swords },
            { id: 'solo' as const, label: 'Tự Luyện', icon: Target },
          ].map((t) => {
            const Icon = t.icon;
            const active = track === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrack(t.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setScope('global')}
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                scope === 'global' ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Globe className="h-3.5 w-3.5" /> Toàn hệ thống
            </button>
            {classrooms.length > 0 && (
              <button
                type="button"
                onClick={() => setScope('classroom')}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                  scope === 'classroom' ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <School className="h-3.5 w-3.5" /> Lớp học
              </button>
            )}
          </div>

          {scope === 'classroom' && classrooms.length > 1 && (
            <select
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Leaderboard Body */}
      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Trophy className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-2 text-sm font-bold text-slate-600 dark:text-slate-300">
            Chưa có điểm ghi nhận trong kỳ này
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Hãy chơi một ván WordCrush hoặc Tự luyện để trở thành người dẫn đầu!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top 3 Podium */}
          {top3.length >= 2 && (
            <div className="grid grid-cols-3 items-end gap-2 rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900 to-indigo-950 p-4 pt-6 text-white shadow-xl sm:gap-4 sm:p-6">
              {podiumOrder.map((entry, idx) => {
                if (!entry) return <div key={idx} />;
                const isFirst = entry.rank === 1;
                return (
                  <div
                    key={entry.userId}
                    className={`flex flex-col items-center text-center ${
                      isFirst ? 'order-2' : entry.rank === 2 ? 'order-1' : 'order-3'
                    }`}
                  >
                    {isFirst && <Crown className="mb-1 h-6 w-6 text-amber-400 animate-bounce" />}
                    <div
                      className={`flex items-center justify-center rounded-2xl font-black text-white shadow-lg border-2 ${
                        isFirst ? 'h-14 w-14 text-lg border-amber-400' : 'h-11 w-11 text-sm border-white/20'
                      } ${entry.isMe ? 'ring-2 ring-cyan-400' : ''}`}
                      style={{ backgroundColor: hashColor(entry.userId) }}
                    >
                      {entry.avatarInitials}
                    </div>
                    <p className="mt-2 max-w-full truncate text-xs font-black">
                      {entry.displayName}
                    </p>
                    <span className={`mt-1 inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${entry.rankTier.badgeClass}`}>
                      {entry.rankTier.emoji} {entry.rankTier.name}
                    </span>
                    <p className="mt-1.5 font-mono text-xs font-black text-amber-300">
                      {track === 'pvp' ? `${entry.mmr} MMR` : `${entry.arenaPoints.toLocaleString()} AP`}
                    </p>
                    <div
                      className={`mt-2 flex w-full items-start justify-center rounded-t-xl pt-2 font-mono text-sm font-black ${
                        isFirst
                          ? 'h-20 bg-amber-500/25 text-amber-300 border-t border-amber-400/40'
                          : entry.rank === 2
                            ? 'h-14 bg-slate-400/20 text-slate-200 border-t border-slate-400/30'
                            : 'h-12 bg-orange-700/25 text-orange-300 border-t border-orange-500/30'
                      }`}
                    >
                      #{entry.rank}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Rank List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {(top3.length < 2 ? entries : rest).map((entry) => (
              <div
                key={entry.userId}
                className={`flex items-center gap-3 border-b border-slate-100 px-3.5 py-3 last:border-0 sm:px-5 dark:border-slate-800 ${
                  entry.isMe ? 'bg-indigo-50/80 dark:bg-indigo-950/40' : ''
                }`}
              >
                <span className="w-7 text-center font-mono text-xs font-black text-slate-500">
                  #{entry.rank}
                </span>
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white shadow-xs"
                  style={{ backgroundColor: hashColor(entry.userId) }}
                >
                  {entry.avatarInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {entry.displayName}
                      {entry.isMe && <span className="ml-1 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">(Bạn)</span>}
                    </p>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {entry.rankTier.emoji} {entry.mmr} MMR
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{entry.gamesPlayed} ván</span>
                    <span>PvP: {entry.pvpWins}T–{entry.pvpLosses}B ({entry.winRate}%)</span>
                    <span>Đỉnh Tầng {entry.bestDifficulty}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-black text-amber-600 dark:text-amber-400">
                    {track === 'pvp' ? entry.mmr.toLocaleString() : entry.arenaPoints.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-bold uppercase text-slate-400">
                    {track === 'pvp' ? 'MMR' : 'AP'}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Current user pinned summary if available */}
          {data?.me && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
              <span className="font-bold text-indigo-900 dark:text-indigo-200">
                Vị trí của bạn: <strong>#{data.me.rank}</strong> / {data.totalPlayers} · {data.me.rankTier.emoji} {data.me.rankTier.name} ({data.me.mmr} MMR)
              </span>
              <span className="font-mono font-black text-indigo-700 dark:text-indigo-300">
                {data.me.arenaPoints.toLocaleString()} AP kỳ này
              </span>
            </div>
          )}
        </div>
      )}

      {/* Fair Scoring Transparency Modal */}
      {showFairRules && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Luật tính điểm công bằng"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-black">
                  <Scale className="h-5 w-5 text-indigo-500" /> Hệ Thống Tính Điểm Công Bằng LingoPro
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Thiết kế theo chuẩn Glicko-2 MMR, Độ khó 5 Tầng CEFR & Cơ chế Chống cày cuốc
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFairRules(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs leading-relaxed">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white mb-2">1. Hệ số 5 Tầng Độ Khó Nhận Thức</h4>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 dark:bg-slate-800/80">
                      <tr>
                        <th className="px-3 py-2 font-bold">Tầng</th>
                        <th className="px-3 py-2 font-bold">CEFR</th>
                        <th className="px-3 py-2 font-bold">Hệ số AP</th>
                        <th className="px-3 py-2 font-bold">Đặc điểm thử thách</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {ALL_DIFFICULTY_TIERS.map((d) => (
                        <tr key={d.tier}>
                          <td className="px-3 py-2 font-bold">{d.emoji} Tầng {d.tier}: {d.name}</td>
                          <td className="px-3 py-2 font-mono">{d.cefr}</td>
                          <td className="px-3 py-2 font-mono font-black text-indigo-600 dark:text-indigo-400">×{d.apMultiplier}</td>
                          <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{d.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                  <h4 className="font-bold text-emerald-900 dark:text-emerald-300">2. Tự luyện (10 Trò chơi)</h4>
                  <ul className="mt-1.5 space-y-1 text-emerald-900/80 dark:text-emerald-200/80">
                    <li>• Chuẩn hóa mọi game về cùng thang điểm gốc (44–52 AP).</li>
                    <li>• <strong>Độ chính xác &lt; 50% = 0 AP</strong> (chống bấm bừa).</li>
                    <li>• <strong>Chống cày (Fatigue)</strong>: Ván 1–10 nhận 100%, 11–20 nhận 60%, 21–30 nhận 30%, 31+ nhận 10%.</li>
                    <li>• <strong>Chống cày cấp dễ</strong>: MMR cao chơi lại tầng quá thấp giảm còn 45% AP.</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 dark:border-rose-900/40 dark:bg-rose-950/20">
                  <h4 className="font-bold text-rose-900 dark:text-rose-300">3. Đối kháng WordCrush PvP</h4>
                  <ul className="mt-1.5 space-y-1 text-rose-900/80 dark:text-rose-200/80">
                    <li>• <strong>Thắng:</strong> Cộng AP + Cộng MMR (thắng đối thủ mạnh được thưởng tới 1.35×).</li>
                    <li>• <strong>Thua:</strong> Trừ AP trực tiếp trên BXH + Trừ MMR (bỏ trận phạt 1.25×, thua sát nút ≥85% điểm được giảm 25% mức phạt).</li>
                    <li>• <strong>Đấu Bot AI:</strong> Nhận 85% AP so với đấu Người thật.</li>
                    <li>• <strong>Luật Chống Bắt Nạt:</strong> Chênh &gt;400 MMR thắng chỉ nhận +2 MMR.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
