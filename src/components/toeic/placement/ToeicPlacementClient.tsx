'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  useEncyclopediaProgress,
  type ToeicLearningTrack,
  type ToeicTargetBand,
} from '@/lib/use-toeic-encyclopedia';
import type {
  PlacementClientGroup,
  PlacementCorpusStats,
  PlacementDailyMinutes,
  PlacementMode,
  PlacementResultPayload,
  PlacementRoute,
  PlacementStage2Response,
  PlacementStartResponse,
  PlacementSubmitResponse,
} from '@/lib/toeic-placement-types';
import type { ToeicOptionKey } from '@/types/toeic';

type PlacementPhase = 'intro' | 'stage1' | 'transition' | 'stage2' | 'result';

function dedupeExplanationWithTranscript(
  transcript: string | undefined,
  explanationVi: string
): string {
  if (!transcript || !explanationVi) return explanationVi;
  const trimmedTranscript = transcript.trim();
  if (!trimmedTranscript) return explanationVi;
  if (explanationVi.includes(trimmedTranscript)) {
    return explanationVi
      .replace(trimmedTranscript, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  const dichIdx = trimmedTranscript.indexOf('DỊCH:');
  if (dichIdx > 0) {
    const dichPart = trimmedTranscript.slice(dichIdx).trim();
    if (dichPart && explanationVi.includes(dichPart)) {
      return explanationVi
        .replace(dichPart, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
  }
  return explanationVi;
}

const AUDIO_CHECK_URL =
  '/api/tts?q=Welcome%20to%20LingoPro.%20Can%20you%20hear%20this%20voice%20clearly%3F&accent=US';

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

interface KeyedPlacementAudioProps {
  src: string;
  maxPlays?: number;
  label?: string;
}

function KeyedPlacementAudio({ src, maxPlays = 2, label = 'Nghe đoạn audio' }: KeyedPlacementAudioProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playCount, setPlayCount] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const countedThisRunRef = useRef(false);

  const isLocked = maxPlays > 0 && playCount >= maxPlays && !isPlaying;

  useEffect(() => {
    const el = audioRef.current;
    return () => {
      if (el) {
        try {
          el.pause();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const handleToggle = async () => {
    const el = audioRef.current;
    if (!el) return;
    setErrorMsg(null);
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
      return;
    }
    if (isLocked) return;
    try {
      await el.play();
      setIsPlaying(true);
      if (!countedThisRunRef.current) {
        countedThisRunRef.current = true;
        setPlayCount((c) => c + 1);
      }
    } catch {
      setErrorMsg('Không phát được audio. Bấm thử lại hoặc kiểm tra âm lượng.');
      setIsPlaying(false);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const val = Number(e.target.value);
    el.currentTime = val;
    setCurrentTime(val);
  };

  return (
    <div className="rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-3 space-y-2 min-w-0 overflow-hidden">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onEnded={() => {
          setIsPlaying(false);
          countedThisRunRef.current = false;
        }}
        onError={() => {
          setIsPlaying(false);
          setErrorMsg('Không tải được file nghe. Bạn có thể bấm Bỏ qua để tiếp tục.');
        }}
      />
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={isLocked}
          aria-label={isPlaying ? 'Tạm dừng audio' : label}
          className={`h-9 w-9 shrink-0 rounded-xs flex items-center justify-center font-mono transition cursor-pointer ${
            isLocked
              ? 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
              : isPlaying
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 hover:opacity-90'
          }`}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 overflow-hidden space-y-1">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
            <span className="truncate font-semibold">{label}</span>
            <span className="tabular-nums shrink-0">
              {formatSec(currentTime)} / {formatSec(duration)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={duration > 0 ? duration : 1}
            step={0.1}
            value={duration > 0 ? Math.min(currentTime, duration) : 0}
            onChange={handleSeek}
            disabled={duration <= 0}
            aria-label="Thanh tiến trình audio"
            className="min-w-0 w-full accent-slate-900 dark:accent-amber-500 h-1.5 cursor-pointer"
          />
        </div>

        {maxPlays > 0 && (
          <span
            className={`px-2 py-1 rounded-xs border font-mono text-[10px] font-bold shrink-0 whitespace-nowrap tabular-nums ${
              isLocked
                ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {Math.max(0, maxPlays - playCount)}/{maxPlays} lượt
          </span>
        )}
      </div>
      {errorMsg && (
        <p className="font-mono text-[11px] text-rose-700 dark:text-rose-400">{errorMsg}</p>
      )}
    </div>
  );
}

const TARGET_BAND_OPTIONS: ReadonlyArray<{ value: ToeicTargetBand; label: string }> = [
  { value: '450', label: '450+' },
  { value: '600', label: '600+' },
  { value: '730', label: '730+' },
  { value: '860', label: '860+' },
  { value: '990', label: '900–990' },
];

const DAILY_MIN_OPTIONS: ReadonlyArray<PlacementDailyMinutes> = [15, 30, 45];

export function ToeicPlacementClient() {
  const { progress: encProgress, setPlacement } = useEncyclopediaProgress();

  const [phase, setPhase] = useState<PlacementPhase>('intro');
  const [mode, setMode] = useState<PlacementMode>('lr');
  const [targetBand, setTargetBand] = useState<ToeicTargetBand>('600');
  const [dailyMinutes, setDailyMinutes] = useState<PlacementDailyMinutes>(30);
  const [learningTrack, setLearningTrack] = useState<ToeicLearningTrack>('lr_only');

  const [audioChecked, setAudioChecked] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [sessionToken, setSessionToken] = useState<string>('');
  const [corpusStats, setCorpusStats] = useState<PlacementCorpusStats | null>(null);

  const [stage1Groups, setStage1Groups] = useState<PlacementClientGroup[]>([]);
  const [stage1Idx, setStage1Idx] = useState<number>(0);
  const [stage1Answers, setStage1Answers] = useState<Record<string, ToeicOptionKey | 'SKIP'>>({});

  const [routeMeta, setRouteMeta] = useState<{
    route: PlacementRoute;
    labelVi: string;
    reasonVi: string;
    summary: PlacementStage2Response['stage1Summary'];
  } | null>(null);

  const [stage2Groups, setStage2Groups] = useState<PlacementClientGroup[]>([]);
  const [stage2Idx, setStage2Idx] = useState<number>(0);
  const [stage2Answers, setStage2Answers] = useState<Record<string, ToeicOptionKey | 'SKIP'>>({});

  const [result, setResult] = useState<PlacementResultPayload | null>(null);
  const [showReview, setShowReview] = useState<boolean>(false);

  const activeGroups = phase === 'stage1' ? stage1Groups : stage2Groups;
  const activeIdx = phase === 'stage1' ? stage1Idx : stage2Idx;
  const currentGroup = activeGroups[activeIdx] || null;
  const activeAnswers = phase === 'stage1' ? stage1Answers : stage2Answers;

  const totalStage1Qs = useMemo(
    () => stage1Groups.reduce((s, g) => s + g.questions.length, 0),
    [stage1Groups]
  );
  const totalStage2Qs = useMemo(
    () => stage2Groups.reduce((s, g) => s + g.questions.length, 0),
    [stage2Groups]
  );

  const answeredInCurrentGroup = useMemo(() => {
    if (!currentGroup) return false;
    return currentGroup.questions.every((q) => Boolean(activeAnswers[q.id]));
  }, [currentGroup, activeAnswers]);

  const recentQuestionIds = encProgress.placement?.recentQuestionIds;

  const startTest = useCallback(
    async (chosenMode: PlacementMode) => {
      setBusy(true);
      setErrorBanner(null);
      try {
        const res = await fetch('/api/toeic/placement/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: chosenMode,
            targetBand,
            dailyMinutes,
            learningTrack,
            excludeIds: recentQuestionIds || [],
          }),
        });
        const json = (await res.json()) as PlacementStartResponse & { error?: string };
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Không khởi tạo được bài test.');
        }
        setMode(chosenMode);
        setSessionToken(json.sessionToken);
        setCorpusStats(json.corpusStats);
        setStage1Groups(json.stage1Groups);
        setStage1Idx(0);
        setStage1Answers({});
        setStage2Groups([]);
        setStage2Idx(0);
        setStage2Answers({});
        setRouteMeta(null);
        setResult(null);
        setShowReview(false);
        setPhase('stage1');
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại.');
      } finally {
        setBusy(false);
      }
    },
    [dailyMinutes, recentQuestionIds, learningTrack, targetBand]
  );

  const selectOption = (questionId: string, value: ToeicOptionKey | 'SKIP') => {
    if (phase === 'stage1') {
      setStage1Answers((prev) => ({ ...prev, [questionId]: value }));
    } else if (phase === 'stage2') {
      setStage2Answers((prev) => ({ ...prev, [questionId]: value }));
    }
  };

  const skipCurrentGroup = async () => {
    if (!currentGroup) return;
    const nextMap = { ...activeAnswers };
    for (const q of currentGroup.questions) {
      nextMap[q.id] = 'SKIP';
    }
    if (phase === 'stage1') {
      setStage1Answers(nextMap);
      if (stage1Idx < stage1Groups.length - 1) {
        setStage1Idx((i) => i + 1);
      } else {
        await proceedToStage2(nextMap);
      }
    } else if (phase === 'stage2') {
      setStage2Answers(nextMap);
      if (stage2Idx < stage2Groups.length - 1) {
        setStage2Idx((i) => i + 1);
      } else {
        await submitPlacement(nextMap);
      }
    }
  };

  const proceedToStage2 = async (overrideAnswers?: Record<string, ToeicOptionKey | 'SKIP'>) => {
    const finalS1 = overrideAnswers || stage1Answers;
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/toeic/placement/stage2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          stage1Answers: finalS1,
        }),
      });
      const json = (await res.json()) as PlacementStage2Response & { error?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không tạo được giai đoạn 2.');
      }
      setSessionToken(json.sessionToken);
      setRouteMeta({
        route: json.route,
        labelVi: json.routeLabelVi,
        reasonVi: json.routeReasonVi,
        summary: json.stage1Summary,
      });
      setStage2Groups(json.stage2Groups);
      setStage2Idx(0);
      setStage2Answers({});
      setPhase('transition');
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setBusy(false);
    }
  };

  const submitPlacement = async (overrideS2?: Record<string, ToeicOptionKey | 'SKIP'>) => {
    const finalS2 = overrideS2 || stage2Answers;
    setBusy(true);
    setErrorBanner(null);
    try {
      const res = await fetch('/api/toeic/placement/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          stage1Answers,
          stage2Answers: finalS2,
          targetBand,
          dailyMinutes,
          learningTrack,
        }),
      });
      const json = (await res.json()) as PlacementSubmitResponse & { error?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không chấm được bài test.');
      }
      const resPayload = json.result;
      setResult(resPayload);
      setPlacement(
        {
          takenAt: resPayload.takenAt,
          mode: resPayload.mode,
          estimatedTotal: resPayload.estimatedTotal,
          rangeMin: resPayload.rangeMin,
          rangeMax: resPayload.rangeMax,
          estimatedListening: resPayload.estimatedListening,
          estimatedReading: resPayload.estimatedReading,
          cefr: resPayload.cefr,
          route: resPayload.route,
          recommendedBand: resPayload.recommendedBand,
          weakAreas: resPayload.weakAreas.map((w) => w.key),
          dailyMinutes: resPayload.dailyMinutes,
          questionsCount: resPayload.questionsCount,
          skippedCount: resPayload.skippedCount,
          recentQuestionIds: resPayload.recentQuestionIds,
        },
        {
          targetBand: resPayload.estimatedTotal < 450 ? '350' : resPayload.recommendedBand,
          learningTrack: resPayload.learningTrack,
        }
      );
      setPhase('result');
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Có lỗi xảy ra khi chấm bài.');
    } finally {
      setBusy(false);
    }
  };

  const handleNext = async () => {
    if (!currentGroup) return;
    if (phase === 'stage1') {
      if (stage1Idx < stage1Groups.length - 1) {
        setStage1Idx((i) => i + 1);
      } else {
        await proceedToStage2();
      }
    } else if (phase === 'stage2') {
      if (stage2Idx < stage2Groups.length - 1) {
        setStage2Idx((i) => i + 1);
      } else {
        await submitPlacement();
      }
    }
  };

  const handlePrev = () => {
    if (phase === 'stage1' && stage1Idx > 0) setStage1Idx((i) => i - 1);
    if (phase === 'stage2' && stage2Idx > 0) setStage2Idx((i) => i - 1);
  };

  return (
    <div className="min-h-[100svh] bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased font-sans">
      {/* Minimal focused top bar (zero ad/nav clutter) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
        <div className="mx-auto max-w-3xl px-3 sm:px-6 h-13 flex items-center justify-between gap-2">
          <Link
            href="/toeic"
            className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Trạm TOEIC</span>
          </Link>

          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
            {phase === 'intro' && 'Test Đầu Vào Thích Ứng'}
            {phase === 'stage1' && `Giai đoạn 1/2 · Mục ${stage1Idx + 1}/${stage1Groups.length}`}
            {phase === 'transition' && 'Định Tuyến Thích Ứng'}
            {phase === 'stage2' && `Giai đoạn 2/2 · Mục ${stage2Idx + 1}/${stage2Groups.length}`}
            {phase === 'result' && 'Kết Quả & Lộ Trình'}
          </div>

          <span className="font-mono text-[10px] px-2 py-0.5 rounded-xs border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold whitespace-nowrap shrink-0">
            Miễn phí
          </span>
        </div>
        {(phase === 'stage1' || phase === 'stage2') && activeGroups.length > 0 && (
          <div className="h-1 bg-slate-200 dark:bg-slate-800 w-full">
            <div
              className="h-full bg-slate-900 dark:bg-amber-500 transition-all duration-200"
              style={{
                width: `${
                  phase === 'stage1'
                    ? ((stage1Idx + 1) / Math.max(1, stage1Groups.length)) * 50
                    : 50 + ((stage2Idx + 1) / Math.max(1, stage2Groups.length)) * 50
                }%`,
              }}
            />
          </div>
        )}
      </header>

      <main className="mx-auto max-w-3xl px-3 py-5 sm:px-6 sm:py-8 space-y-5">
        {errorBanner && (
          <div className="rounded-xs border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-mono text-rose-800 dark:text-rose-200">
            {errorBanner}
          </div>
        )}

        {/* ── 1. INTRO & AUDIO CHECK ── */}
        {phase === 'intro' && (
          <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-7 space-y-6 shadow-xs">
            <div className="space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                <span className="px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950">
                  MST 2 Giai Đoạn
                </span>
                <span>Không cần đăng nhập · Không quảng cáo</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-snug">
                Bài Test Đầu Vào TOEIC Thích Ứng
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Hệ thống rút ngẫu nhiên phân tầng từ <strong>kho 13.000+ câu ETS sạch (2019–2027)</strong>&nbsp;kết hợp câu nền tảng A0–A1. Sau 12 câu đầu, bài tự chọn độ khó phù hợp để bạn không bị ngợp và trả về đúng khoảng điểm L&amp;R, chuẩn CEFR ETS cùng lộ trình học cá nhân.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-center">
              <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="text-base sm:text-lg font-black tabular-nums">~26</div>
                <div className="text-[10px] text-slate-500 uppercase">Câu hỏi</div>
              </div>
              <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="text-base sm:text-lg font-black tabular-nums">12–15p</div>
                <div className="text-[10px] text-slate-500 uppercase">Ước tính</div>
              </div>
              <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5">
                <div className="text-base sm:text-lg font-black tabular-nums">100%</div>
                <div className="text-[10px] text-slate-500 uppercase">Xem đáp án</div>
              </div>
            </div>

            {/* Audio check card (EF SET benchmark) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="h-4 w-4 text-amber-600" />
                  <span>Bước 1 · Kiểm tra loa / tai nghe</span>
                </span>
                {audioChecked && (
                  <span className="text-emerald-700 dark:text-emerald-400 text-[11px] inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Đã xác nhận nghe rõ
                  </span>
                )}
              </div>
              <KeyedPlacementAudio
                key="intro-audio-check"
                src={AUDIO_CHECK_URL}
                maxPlays={0}
                label="Phát thử giọng mẫu kiểm tra âm thanh"
              />
              <button
                type="button"
                onClick={() => setAudioChecked(true)}
                className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 cursor-pointer"
              >
                {audioChecked ? '✓ Tôi nghe rõ âm thanh' : 'Bấm xác nhận nếu bạn nghe rõ giọng mẫu'}
              </button>
            </div>

            {/* Quick preferences */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase text-slate-500">
                  Mục tiêu điểm
                </div>
                <div className="flex flex-wrap gap-1">
                  {TARGET_BAND_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTargetBand(opt.value)}
                      className={`px-2 py-1 rounded-xs font-mono text-[11px] font-bold border cursor-pointer ${
                        targetBand === opt.value
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                          : 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase text-slate-500">
                  Quỹ thời gian/ngày
                </div>
                <div className="flex gap-1">
                  {DAILY_MIN_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDailyMinutes(m)}
                      className={`flex-1 py-1 rounded-xs font-mono text-[11px] font-bold border cursor-pointer ${
                        dailyMinutes === m
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                          : 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {m}p
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[11px] font-bold uppercase text-slate-500">
                  Kỳ thi dự định
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLearningTrack('lr_only')}
                    className={`flex-1 py-1 rounded-xs font-mono text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                      learningTrack === 'lr_only'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                        : 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Chỉ L&amp;R
                  </button>
                  <button
                    type="button"
                    onClick={() => setLearningTrack('four_skills')}
                    className={`flex-1 py-1 rounded-xs font-mono text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                      learningTrack === 'four_skills'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500'
                        : 'bg-white text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    }`}
                  >
                    4 Kỹ năng
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void startTest('lr')}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 px-5 py-3 min-h-[46px] font-mono text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-60"
              >
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>{busy ? 'Đang tạo bộ đề thích ứng...' : 'Bắt đầu Test Nghe + Đọc (~15p)'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void startTest('reading_only')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-4 py-3 min-h-[46px] font-mono text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <span>Chưa có tai nghe · Bản Đọc</span>
              </button>
            </div>
          </section>
        )}

        {/* ── 2. STAGE 1 & STAGE 2 RUNNER ── */}
        {(phase === 'stage1' || phase === 'stage2') && currentGroup && (
          <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5 shadow-xs min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold">
                  {currentGroup.isFoundation ? 'Nền tảng A0–A1' : `Part ${currentGroup.part}`}
                </span>
                <span className="text-slate-500 tabular-nums">
                  Câu {currentGroup.questions[0].questionNumber}
                  {currentGroup.questions.length > 1
                    ? `–${currentGroup.questions[currentGroup.questions.length - 1].questionNumber}`
                    : ''}{' '}
                  / {totalStage1Qs + (phase === 'stage2' ? totalStage2Qs : 14)}
                </span>
              </div>
              {corpusStats && (
                <span className="font-mono text-[10px] text-slate-400">
                  Kho {corpusStats.totalQuestions.toLocaleString('vi-VN')} câu ETS
                </span>
              )}
            </div>

            {currentGroup.audioUrl && (
              <KeyedPlacementAudio
                key={currentGroup.groupId}
                src={currentGroup.audioUrl}
                maxPlays={2}
                label={
                  currentGroup.part === 1
                    ? 'Nghe 4 mô tả tranh (tối đa 2 lượt)'
                    : currentGroup.part === 2
                      ? 'Nghe câu hỏi & 3 đáp án A–C (tối đa 2 lượt)'
                      : `Nghe đoạn Part ${currentGroup.part} (tối đa 2 lượt)`
                }
              />
            )}

            {currentGroup.imageUrl && (
              <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentGroup.imageUrl}
                  alt={`Hình minh họa câu ${currentGroup.questions[0].questionNumber}`}
                  className="max-h-72 w-auto object-contain rounded-xs"
                />
              </div>
            )}

            {currentGroup.part >= 6 && currentGroup.passage && (
              <div className="rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-80 overflow-y-auto">
                {currentGroup.passage}
              </div>
            )}

            <div className="space-y-5">
              {currentGroup.questions.map((q) => {
                const picked = activeAnswers[q.id];
                const isAudioLetterOnly = q.part === 1 || q.part === 2;
                return (
                  <div key={q.id} className="space-y-2.5">
                    <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-relaxed">
                      <span className="font-mono text-xs text-slate-500 mr-1.5">
                        #{q.questionNumber}
                      </span>
                      {q.prompt}
                    </p>

                    <div
                      role="radiogroup"
                      aria-label={`Lựa chọn câu ${q.questionNumber}`}
                      className={
                        isAudioLetterOnly
                          ? `grid ${q.options.length === 3 ? 'grid-cols-3' : 'grid-cols-4'} gap-2`
                          : 'grid grid-cols-1 gap-2'
                      }
                    >
                      {q.options.map((opt) => {
                        const isSelected = picked === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => selectOption(q.id, opt.key)}
                            className={`flex items-center gap-2.5 rounded-xs border px-3 py-3 min-h-[46px] text-left text-xs sm:text-sm transition cursor-pointer ${
                              isAudioLetterOnly ? 'justify-center font-mono font-bold' : ''
                            } ${
                              isSelected
                                ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950 font-bold'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 hover:border-slate-400'
                            }`}
                          >
                            <span
                              className={`font-mono text-xs font-extrabold shrink-0 ${
                                isAudioLetterOnly ? '' : 'w-6 h-6 rounded-xs border flex items-center justify-center '
                              } ${
                                isSelected
                                  ? 'border-white/40 dark:border-slate-950/30'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {opt.key}
                            </span>
                            {!isAudioLetterOnly && <span className="leading-snug">{opt.text}</span>}
                          </button>
                        );
                      })}
                    </div>

                    {picked === 'SKIP' && (
                      <p className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                        Đã đánh dấu: Chưa biết · Bỏ qua (không bị đoán mò làm lệch điểm)
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer controls */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handlePrev}
                disabled={activeIdx === 0 || busy}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xs border border-slate-300 dark:border-slate-700 font-mono text-xs font-bold text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Trước</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void skipCurrentGroup()}
                  className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 font-mono text-xs font-bold text-amber-900 dark:text-amber-300 cursor-pointer whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>Chưa biết · Bỏ qua</span>
                </button>

                <button
                  type="button"
                  disabled={!answeredInCurrentGroup || busy}
                  onClick={() => void handleNext()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-mono text-xs font-extrabold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {busy
                      ? 'Đang xử lý...'
                      : activeIdx < activeGroups.length - 1
                        ? 'Tiếp theo'
                        : phase === 'stage1'
                          ? 'Sang Giai đoạn 2'
                          : 'Xem Kết Quả'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ── 3. ADAPTIVE TRANSITION CARD ── */}
        {phase === 'transition' && routeMeta && (
          <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5 text-center shadow-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Hoàn tất Giai đoạn 1 ({routeMeta.summary.totalCount} câu)</span>
            </div>

            <div className="space-y-2 max-w-xl mx-auto">
              <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                Hệ thống tự chọn nhánh phù hợp cho bạn
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                {routeMeta.labelVi}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {routeMeta.reasonVi}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 font-mono text-xs text-slate-600 dark:text-slate-400">
              <span>Đã trả lời: <strong>{routeMeta.summary.answeredCount}</strong></span>
              <span>·</span>
              <span>Bỏ qua trung thực: <strong>{routeMeta.summary.skippedCount}</strong></span>
              <span>·</span>
              <span>Giai đoạn 2: <strong>{totalStage2Qs} câu</strong></span>
            </div>

            <button
              type="button"
              onClick={() => {
                setPhase('stage2');
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 px-6 py-3 min-h-[46px] font-mono text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              <span>Bắt đầu Giai đoạn 2 ({totalStage2Qs} câu)</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </section>
        )}

        {/* ── 4. RESULT + PERSONALIZED ROADMAP + FREE REVIEW ── */}
        {phase === 'result' && result && (
          <div className="space-y-5">
            <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <div className="font-mono text-[11px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    Kết quả ước lượng chuẩn ETS · Đã lưu vào lộ trình của bạn
                  </div>
                  <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                    {result.cefrTitleVi}
                  </h1>
                </div>
                <span className="px-3 py-1 rounded-xs bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-mono text-sm font-black">
                  CEFR {result.cefr}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-center space-y-1">
                  <div className="font-mono text-[10px] uppercase text-slate-500">
                    Khoảng điểm ước lượng
                  </div>
                  <div className="font-mono text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white">
                    {result.rangeMin}–{result.rangeMax}
                  </div>
                  <div className="font-mono text-xs text-slate-500 tabular-nums">
                    Trung tâm: ~{result.estimatedTotal} / 990
                  </div>
                </div>

                <div className="sm:col-span-2 grid grid-cols-2 gap-3 font-mono">
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-[10px] uppercase text-slate-500">Listening (ước lượng)</div>
                    <div className="text-xl sm:text-2xl font-black tabular-nums">
                      {result.mode === 'reading_only' ? 'Chưa đo' : `${result.estimatedListening}`}
                      {result.mode !== 'reading_only' && <span className="text-xs font-normal text-slate-400"> / 495</span>}
                    </div>
                  </div>
                  <div className="rounded-xs border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <div className="text-[10px] uppercase text-slate-500">Reading (ước lượng)</div>
                    <div className="text-xl sm:text-2xl font-black tabular-nums">
                      {result.estimatedReading}
                      <span className="text-xs font-normal text-slate-400"> / 495</span>
                    </div>
                  </div>
                  <div className="col-span-2 text-xs font-sans text-slate-600 dark:text-slate-300 leading-relaxed">
                    {result.cefrSummaryVi}
                    <span className="block font-mono text-[11px] text-slate-500 mt-1 tabular-nums">
                      Đúng {result.correctCount}/{result.questionsCount} câu · Bỏ qua trung thực {result.skippedCount} câu · Đã rút từ {result.corpusStats.testsLoaded} đề ETS ({result.corpusStats.totalQuestions.toLocaleString('vi-VN')} câu)
                    </span>
                  </div>
                </div>
              </div>

              {/* Part breakdown */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h2 className="font-mono text-xs font-bold uppercase text-slate-600 dark:text-slate-400">
                  Phân tích chi tiết từng phần
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {result.areaStats.map((area) => (
                    <div
                      key={area.key}
                      className="rounded-xs border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="truncate">{area.labelVi}</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {area.correct}/{area.total} ({area.accuracyPct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${
                            area.accuracyPct >= 75
                              ? 'bg-emerald-600'
                              : area.accuracyPct >= 45
                                ? 'bg-amber-500'
                                : 'bg-rose-600'
                          }`}
                          style={{ width: `${area.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4-Step Personalized Study Roadmap */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-mono text-xs font-bold uppercase text-slate-800 dark:text-slate-200">
                    Lộ trình 4 bước đề xuất riêng cho bạn ({result.dailyMinutes} phút/ngày)
                  </h2>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    ✓ Đã đồng bộ mục tiêu {result.recommendedBand}+
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {result.roadmapSteps.map((step) => (
                    <Link
                      key={step.step}
                      href={step.href}
                      className="rounded-xs border border-slate-200 dark:border-slate-700 hover:border-slate-900 dark:hover:border-amber-400 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex flex-col justify-between gap-2.5 transition"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="px-1.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold">
                            Bước {step.step}
                          </span>
                          <span className="text-slate-500">{step.durationLabel}</span>
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {step.titleVi}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {step.detailVi}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-amber-400">
                        {step.ctaLabel}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <Link
                  href="/toeic/learn"
                  className="inline-flex items-center gap-2 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 px-4 py-2.5 font-mono text-xs font-extrabold"
                >
                  <span>Vào học ngay theo lộ trình mới</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => void startTest(result.mode)}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 font-mono text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Làm lại với bộ đề mới</span>
                </button>
              </div>
            </section>

            {/* 100% Free Item-by-Item Answer Review */}
            <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
              <button
                type="button"
                onClick={() => setShowReview((v) => !v)}
                className="w-full p-4 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <span className="font-mono text-xs font-bold uppercase text-slate-800 dark:text-slate-200">
                  Xem đáp án &amp; giải thích chi tiết toàn bộ {result.reviewItems.length} câu (Miễn phí)
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-500 transition-transform ${showReview ? 'rotate-180' : ''}`}
                />
              </button>

              {showReview && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  {result.reviewItems.map((item) => (
                    <div key={item.id} className="p-4 space-y-2.5 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="font-bold">#{item.questionNumber}</span>
                          <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {item.isFoundation ? 'Nền tảng A0–A1' : `Part ${item.part}`}
                          </span>
                          <span className="text-slate-400">Giai đoạn {item.stage}</span>
                        </div>
                        {item.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đúng ({item.correctAnswer})
                          </span>
                        ) : item.skipped ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-bold">
                            <SkipForward className="h-3.5 w-3.5" /> Bỏ qua · Đáp án: {item.correctAnswer}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-bold">
                            <XCircle className="h-3.5 w-3.5" /> Bạn chọn {item.userAnswer} · Đúng: {item.correctAnswer}
                          </span>
                        )}
                      </div>

                      {item.audioUrl && (
                        <KeyedPlacementAudio
                          key={`rev-${item.id}`}
                          src={item.audioUrl}
                          maxPlays={0}
                          label="Nghe lại audio"
                        />
                      )}

                      <p className="font-medium text-slate-900 dark:text-slate-100">{item.prompt}</p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {item.options.map((opt) => (
                          <div
                            key={opt.key}
                            className={`px-2.5 py-1.5 rounded-xs border ${
                              opt.key === item.correctAnswer
                                ? 'border-emerald-400 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 font-bold'
                                : opt.key === item.userAnswer && !item.isCorrect
                                  ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/30'
                                  : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <span className="font-mono font-bold mr-1">{opt.key}.</span>
                            {opt.text}
                          </div>
                        ))}
                      </div>

                      {item.transcript && (
                        <div className="rounded-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                          <span className="font-mono font-bold text-[10px] uppercase block mb-0.5 text-slate-500">
                            Transcript
                          </span>
                          {item.transcript}
                        </div>
                      )}

                      {(() => {
                        const dedupedExpl = dedupeExplanationWithTranscript(
                          item.transcript,
                          item.explanationVi
                        );
                        if (!dedupedExpl) return null;
                        return (
                          <div className="rounded-xs bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-2.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                            {dedupedExpl}
                          </div>
                        );
                      })()}

                      {item.grammarTopicSlug && !item.isCorrect && (
                        <Link
                          href={`/grammar?topic=${encodeURIComponent(item.grammarTopicSlug)}`}
                          className="inline-block font-mono text-[11px] font-bold text-slate-900 dark:text-amber-400 underline underline-offset-2"
                        >
                          Ôn lại chủ điểm ngữ pháp: {item.grammarTopicSlug} →
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
