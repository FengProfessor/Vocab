'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BookOpen, Crown, Flame, Loader2, School, Swords, Trophy } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { StudentShell } from '@/components/student/StudentShell';
import { ArenaLeaderboardPanel } from '@/components/arena/ArenaLeaderboardPanel';

interface ClassroomOption {
  id: string;
  name: string;
}

interface ClassroomXpEntry {
  rank: number;
  userId: string;
  name: string;
  avatarInitials: string;
  xp: number;
  streak: number;
  wordsLearned: number;
  accuracy: number;
}

type XpPeriod = 'week' | 'month' | 'all';
type LeaderboardBoardTab = 'arena' | 'classroom_xp';

function hashColor(userId: string): string {
  const colors = [
    '#6366f1',
    '#8b5cf6',
    '#ec4899',
    '#f59e0b',
    '#10b981',
    '#3b82f6',
    '#ef4444',
    '#14b8a6',
  ];
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length]!;
}

function LeaderboardContent() {
  const searchParams = useSearchParams();
  const preselectedClass = searchParams.get('class') ?? '';
  const [boardTab, setBoardTab] = useState<LeaderboardBoardTab>(
    preselectedClass ? 'classroom_xp' : 'arena',
  );
  const [classrooms, setClassrooms] = useState<ClassroomOption[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>(preselectedClass);
  const [xpPeriod, setXpPeriod] = useState<XpPeriod>('week');
  const [xpEntries, setXpEntries] = useState<ClassroomXpEntry[]>([]);
  const [classroomName, setClassroomName] = useState('');
  const [xpLoading, setXpLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>('');

  useEffect(() => {
    const load = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUserId(user.id);
      const { data: enrollments } = await supabase
        .from('enrollments')
        .select('classroom:classrooms(id, name)')
        .eq('student_id', user.id);

      const list: ClassroomOption[] = [];
      for (const e of enrollments ?? []) {
        const cls = e.classroom as unknown as { id: string; name: string } | null;
        if (cls) list.push(cls);
      }
      setClassrooms(list);
      if (list.length > 0 && !preselectedClass) {
        setSelectedClassId(list[0]!.id);
      }
    };
    void load();
  }, [preselectedClass]);

  const loadClassroomXp = useCallback(async () => {
    if (!selectedClassId) return;
    setXpLoading(true);
    try {
      const res = await fetch(
        `/api/classrooms/${selectedClassId}/leaderboard?period=${xpPeriod}`,
        { headers: { 'X-LingoPro-Request': '1' } },
      );
      const data = (await res.json()) as {
        success: boolean;
        data?: ClassroomXpEntry[];
        classroomName?: string;
      };
      if (data.success) {
        setXpEntries(data.data ?? []);
        setClassroomName(data.classroomName ?? '');
      }
    } catch {
      // non-fatal
    } finally {
      setXpLoading(false);
    }
  }, [selectedClassId, xpPeriod]);

  useEffect(() => {
    if (boardTab === 'classroom_xp' && selectedClassId) {
      void loadClassroomXp();
    }
  }, [boardTab, selectedClassId, loadClassroomXp]);

  const top3 = xpEntries.slice(0, 3);
  const rest = xpEntries.slice(3);
  const podiumOrder = top3.length >= 3 ? [top3[1], top3[0], top3[2]] : top3;
  const periodLabels: Record<XpPeriod, string> = {
    week: 'Tuần này',
    month: 'Tháng này',
    all: 'Tất cả',
  };

  return (
    <div className="min-h-dvh bg-slate-50 px-3 py-4 pb-24 dark:bg-slate-950 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setBoardTab('arena')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                boardTab === 'arena'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" /> BXH Đấu Trường Online
            </button>
            {classrooms.length > 0 && (
              <button
                type="button"
                onClick={() => setBoardTab('classroom_xp')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  boardTab === 'classroom_xp'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <School className="h-3.5 w-3.5" /> BXH XP Lớp Học
              </button>
            )}
          </div>

          <Link
            href="/practice/games"
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
          >
            <Swords className="h-3.5 w-3.5" /> Vào Đấu Trường & Sân Chơi (10 Trò)
          </Link>
        </div>

        {boardTab === 'arena' ? (
          <ArenaLeaderboardPanel classrooms={classrooms} defaultPeriod="week" />
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-indigo-950 via-slate-900 to-purple-950 p-4 text-white sm:p-6">
            <div className="mx-auto max-w-lg space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                    <Trophy className="h-5 w-5 text-amber-400" /> Bảng Xếp Hạng XP Lớp Học
                  </h2>
                  {classroomName && <p className="mt-0.5 text-xs text-slate-400">{classroomName}</p>}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {classrooms.length > 1 && (
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <div className="flex overflow-hidden rounded-xl border border-white/10 bg-white/5">
                  {(['week', 'month', 'all'] as XpPeriod[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setXpPeriod(p)}
                      className={`px-3 py-2 text-xs font-bold transition-colors ${
                        xpPeriod === p
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {periodLabels[p]}
                    </button>
                  ))}
                </div>
              </div>

              {xpLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
                </div>
              ) : xpEntries.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
                  <Trophy className="mx-auto mb-3 h-10 w-10 text-slate-500" />
                  <p className="text-sm text-slate-300">Chưa có dữ liệu xếp hạng trong kỳ này</p>
                </div>
              ) : (
                <>
                  {top3.length >= 2 && (
                    <div className="flex items-end justify-center gap-3 py-3">
                      {podiumOrder.map((entry, podiumIdx) => {
                        if (!entry) return null;
                        const isFirst = entry.rank === 1;
                        const podiumHeight = isFirst ? 'h-24' : 'h-16';
                        const avatarSize = isFirst ? 'w-14 h-14 text-lg' : 'w-11 h-11 text-sm';
                        const isMe = entry.userId === currentUserId;
                        return (
                          <div
                            key={entry.userId}
                            className={`flex flex-col items-center gap-1 ${
                              podiumIdx === 1 ? 'order-2' : podiumIdx === 0 ? 'order-1' : 'order-3'
                            }`}
                          >
                            {isFirst && <Crown className="mb-0.5 h-5 w-5 text-amber-400" />}
                            <div
                              className={`${avatarSize} flex items-center justify-center rounded-2xl border-2 font-black text-white shadow-lg ${
                                isMe ? 'border-indigo-400' : 'border-white/10'
                              }`}
                              style={{ backgroundColor: hashColor(entry.userId) }}
                            >
                              {entry.avatarInitials}
                            </div>
                            <p
                              className={`max-w-16 truncate text-center text-xs font-bold ${
                                isMe ? 'text-indigo-300' : 'text-white'
                              }`}
                            >
                              {entry.name.split(' ')[0]}
                            </p>
                            <p className="text-[10px] font-bold text-amber-400">
                              {entry.xp.toLocaleString()} XP
                            </p>
                            <div
                              className={`${podiumHeight} flex w-14 items-start justify-center rounded-t-xl pt-2`}
                              style={{
                                backgroundColor:
                                  entry.rank === 1
                                    ? '#f59e0b33'
                                    : entry.rank === 2
                                      ? '#94a3b833'
                                      : '#b45c2033',
                              }}
                            >
                              <span
                                className={`text-sm font-black ${
                                  entry.rank === 1
                                    ? 'text-amber-400'
                                    : entry.rank === 2
                                      ? 'text-slate-300'
                                      : 'text-amber-700'
                                }`}
                              >
                                #{entry.rank}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {rest.length > 0 && (
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5">
                      {rest.map((entry) => {
                        const isMe = entry.userId === currentUserId;
                        return (
                          <div
                            key={entry.userId}
                            className={`flex items-center gap-3 border-b border-white/5 px-4 py-3 last:border-0 ${
                              isMe ? 'border-indigo-500/20 bg-indigo-500/10' : ''
                            }`}
                          >
                            <span className="w-6 text-center text-xs font-black text-slate-400">
                              #{entry.rank}
                            </span>
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black text-white"
                              style={{ backgroundColor: hashColor(entry.userId) }}
                            >
                              {entry.avatarInitials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate text-sm font-bold ${
                                  isMe ? 'text-indigo-300' : 'text-white'
                                }`}
                              >
                                {entry.name}
                                {isMe && (
                                  <span className="ml-1 text-[10px] text-indigo-400">(bạn)</span>
                                )}
                              </p>
                              <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                <span>
                                  <BookOpen className="inline h-2.5 w-2.5" /> {entry.wordsLearned}{' '}
                                  từ
                                </span>
                                {entry.streak > 0 && (
                                  <span>
                                    <Flame className="inline h-2.5 w-2.5 text-orange-400" />{' '}
                                    {entry.streak}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="text-sm font-black text-amber-400">
                                {entry.xp.toLocaleString()}
                              </p>
                              <p className="text-[10px] text-slate-400">XP</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <StudentShell title="Bảng xếp hạng Online" requireAuth={false} contentClassName="p-0">
      <Suspense
        fallback={
          <div className="flex min-h-[calc(100dvh-var(--header-h)-var(--safe-top))] items-center justify-center bg-slate-950">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        }
      >
        <LeaderboardContent />
      </Suspense>
    </StudentShell>
  );
}
