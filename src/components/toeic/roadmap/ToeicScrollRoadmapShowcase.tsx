'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Headphones,
  Volume2,
  X,
} from 'lucide-react';
import {
  SCROLL_ROADMAP_BEATS,
  TOEIC_AUDIO_ACCENT_SAMPLES,
  TOEIC_CEFR_SUMMARY_ROWS,
  TOEIC_ROADMAP_FAQS,
  type ScrollRoadmapBeat,
  type ScrollRoadmapBeatId,
} from '@/data/toeic/scroll-roadmap-beats';

export interface ToeicScrollRoadmapShowcaseProps {
  variant: 'full' | 'embedded-toeic' | 'embedded-home' | 'embedded-landing';
  theme?: 'technical' | 'editorial';
  onSkipToCatalog?: () => void;
}

const PART5_DEMO_OPTIONS = [
  { key: 'decide', label: 'decide', role: 'Động từ (V)', correct: false },
  { key: 'decision', label: 'decision', role: 'Danh từ (N)', correct: true },
  { key: 'decisive', label: 'decisive', role: 'Tính từ (Adj)', correct: false },
] as const;

const PART2_DEMO_OPTIONS = [
  {
    key: 'A',
    label: 'A. The flight leaves at nine.',
    verdict: 'Loại · Lặp từ "flight"',
    correct: false,
  },
  {
    key: 'B',
    label: 'B. Yes, I booked it.',
    verdict: 'Loại · Câu Wh- không dùng Yes/No',
    correct: false,
  },
  {
    key: 'C',
    label: 'C. By taxi, usually.',
    verdict: 'Đúng · Trả lời phương tiện cho "How"',
    correct: true,
  },
] as const;

interface ThemeTokens {
  sectionBg: string;
  cardBg: string;
  subtleBg: string;
  border: string;
  borderStrong: string;
  ink: string;
  muted: string;
  faint: string;
  accentBg: string;
  accentText: string;
  accentSoft: string;
  accentBorder: string;
  buttonPrimary: string;
  buttonSecondary: string;
  pillActive: string;
  pillIdle: string;
  railBg: string;
  svgPrimary: string;
  svgMuted: string;
  svgTrack: string;
  canvasGrid: string;
  okBadge: string;
  badBadge: string;
}

function getThemeTokens(theme: 'technical' | 'editorial'): ThemeTokens {
  if (theme === 'editorial') {
    return {
      sectionBg: 'bg-[#f6efe6] text-[#241710]',
      cardBg: 'bg-[#fffaf5]',
      subtleBg: 'bg-[#f1e6d8]/75',
      border: 'border-[#d7c7b6]',
      borderStrong: 'border-[#241710]',
      ink: 'text-[#241710]',
      muted: 'text-[#6d574a]',
      faint: 'text-[#8c7364]',
      accentBg: 'bg-[#b5502f]',
      accentText: 'text-[#b5502f]',
      accentSoft: 'bg-[#f9eee8]',
      accentBorder: 'border-[#b5502f]/40',
      buttonPrimary:
        'bg-[#b5502f] hover:bg-[#9d4225] text-white shadow-[0_10px_28px_rgba(181,80,47,0.2)]',
      buttonSecondary:
        'bg-white/90 hover:bg-white text-[#241710] border border-[#bca58f]',
      pillActive: 'bg-[#241710] text-[#f6efe6] border-[#241710]',
      pillIdle: 'bg-white/80 text-[#6d574a] border-[#d7c7b6] hover:border-[#241710]/40',
      railBg: 'bg-[#f6efe6]/95 border-[#d7c7b6]',
      svgPrimary: '#b5502f',
      svgMuted: '#b8a391',
      svgTrack: '#e2d4c5',
      canvasGrid:
        'bg-[radial-gradient(#c9b7a5_0.85px,transparent_0.85px)] [background-size:18px_18px]',
      okBadge: 'bg-[#e7f3ee] text-[#1f6146] border-[#9cc9b5]',
      badBadge: 'bg-[#f9eae7] text-[#9b3424] border-[#dfb2aa]',
    };
  }
  return {
    sectionBg:
      'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100',
    cardBg: 'bg-white dark:bg-slate-900',
    subtleBg: 'bg-slate-100/80 dark:bg-slate-800/60',
    border: 'border-slate-200 dark:border-slate-800',
    borderStrong: 'border-slate-900 dark:border-amber-400',
    ink: 'text-slate-900 dark:text-white',
    muted: 'text-slate-500 dark:text-slate-400',
    faint: 'text-slate-400 dark:text-slate-500',
    accentBg: 'bg-amber-600 dark:bg-amber-500',
    accentText: 'text-amber-700 dark:text-amber-400',
    accentSoft: 'bg-amber-50 dark:bg-amber-950/40',
    accentBorder: 'border-amber-300 dark:border-amber-700/70',
    buttonPrimary:
      'bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950',
    buttonSecondary:
      'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700',
    pillActive:
      'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500',
    pillIdle:
      'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400',
    railBg:
      'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-800',
    svgPrimary: '#d97706',
    svgMuted: '#94a3b8',
    svgTrack: '#e2e8f0',
    canvasGrid:
      'bg-[radial-gradient(#cbd5e1_0.85px,transparent_0.85px)] dark:bg-[radial-gradient(#334155_0.85px,transparent_0.85px)] [background-size:18px_18px]',
    okBadge:
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    badBadge:
      'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  };
}

interface ArtifactProps {
  beatId: ScrollRoadmapBeatId;
  t: ThemeTokens;
  compact?: boolean;
  playingKey: string | null;
  onPlayTts: (key: string, text: string, accent: 'US' | 'UK' | 'AU' | 'CA') => void;
  audioError: string | null;
}

function BeatArtifact({
  beatId,
  t,
  compact = false,
  playingKey,
  onPlayTts,
  audioError,
}: ArtifactProps) {
  const [p5Pick, setP5Pick] = useState<string>('decision');
  const [p2Pick, setP2Pick] = useState<string | null>(null);
  const [activeAccent, setActiveAccent] = useState<'US' | 'UK' | 'AU' | 'CA'>('US');
  const [preReadSec, setPreReadSec] = useState<number>(8);

  useEffect(() => {
    if (beatId !== 'stage2') return;
    setPreReadSec(8);
  }, [beatId]);

  if (beatId === 'intro') {
    const nodes = [
      { x: 36, y: 120, score: '0', label: 'Mất gốc' },
      { x: 118, y: 102, score: '15p', label: 'Đo điểm' },
      { x: 204, y: 84, score: '350', label: 'Nền gốc' },
      { x: 294, y: 64, score: '550', label: 'Ra trường' },
      { x: 382, y: 44, score: '750', label: 'Đi làm' },
      { x: 468, y: 26, score: '990', label: 'C1' },
    ];
    return (
      <div className="space-y-3">
        <svg
          viewBox="0 0 510 148"
          className="w-full h-auto block"
          role="img"
          aria-label="Biểu đồ nâng bậc điểm TOEIC từ 0 đến 990"
        >
          <path
            d="M 36 120 L 118 102 L 204 84 L 294 64 L 382 44 L 468 26"
            fill="none"
            stroke={t.svgTrack}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M 36 120 L 118 102 L 204 84 L 294 64 L 382 44 L 468 26"
            fill="none"
            stroke={t.svgPrimary}
            strokeWidth="3"
            strokeDasharray="6 4"
            strokeLinecap="round"
          />
          {nodes.map((n, i) => (
            <g key={n.score}>
              <circle
                cx={n.x}
                cy={n.y}
                r={i === 0 || i === nodes.length - 1 ? 8 : 6}
                fill={i === nodes.length - 1 ? t.svgPrimary : '#fff'}
                stroke={t.svgPrimary}
                strokeWidth="2.5"
              />
              <text
                x={n.x}
                y={n.y - 14}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="currentColor"
                fontFamily="monospace"
              >
                {n.score}
              </text>
              <text
                x={n.x}
                y={n.y + 22}
                textAnchor="middle"
                fontSize="10"
                fill={t.svgMuted}
                fontFamily="sans-serif"
              >
                {n.label}
              </text>
            </g>
          ))}
        </svg>
        <div className={`grid grid-cols-2 ${compact ? 'gap-1.5' : 'sm:grid-cols-4 gap-2'} font-mono text-[11px]`}>
          {[
            { k: 'Mất gốc', v: '0–350' },
            { k: 'Ra trường', v: '450–650' },
            { k: 'Đi làm', v: '650–800' },
            { k: 'Săn đỉnh', v: '850–990' },
          ].map((x) => (
            <div key={x.k} className={`rounded-xs border ${t.border} ${t.cardBg} px-2.5 py-2`}>
              <div className={`${t.faint} text-[10px]`}>{x.k}</div>
              <div className={`${t.ink} font-bold tabular-nums`}>{x.v}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (beatId === 'placement') {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2 items-center font-mono text-[11px]">
          <div className={`rounded-xs border ${t.borderStrong} ${t.cardBg} p-2.5 text-center`}>
            <div className={`${t.accentText} text-[10px] font-bold`}>Bước 1</div>
            <div className={`${t.ink} font-black text-sm tabular-nums`}>12 câu</div>
            <div className={`${t.muted} text-[10px]`}>Sàng lọc nhanh</div>
          </div>
          <div className="space-y-1.5">
            {[
              { label: 'Nhánh dễ · A0–A1', tone: t.border },
              { label: 'Nhánh vừa · 450+', tone: t.accentBorder },
              { label: 'Nhánh khó · 700+', tone: t.border },
            ].map((b) => (
              <div
                key={b.label}
                className={`rounded-xs border ${b.tone} ${t.cardBg} px-2 py-1 text-center text-[10px] font-bold ${t.ink}`}
              >
                {b.label}
              </div>
            ))}
          </div>
          <div className={`rounded-xs border ${t.okBadge} p-2.5 text-center`}>
            <div className="text-[10px] font-bold">Kết quả</div>
            <div className="font-black text-sm tabular-nums">~26 câu</div>
            <div className="text-[10px]">0₫ · Đủ giải thích</div>
          </div>
        </div>
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xs border ${t.border} ${t.cardBg} px-3 py-2 font-mono text-[11px] ${t.muted}`}>
          <span>Kho nguồn: <strong className={t.ink}>13.000+ câu ETS (2019–2027)</strong></span>
          <span className={`px-2 py-0.5 rounded-xs border ${t.accentBorder} ${t.accentSoft} ${t.accentText} font-bold`}>
            Có nút Bỏ qua
          </span>
        </div>
      </div>
    );
  }

  if (beatId === 'stage0') {
    const isLinkingPlaying = playingKey === 'stage0-link';
    return (
      <div className="space-y-3">
        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 flex items-center justify-between gap-3`}>
          <div className="min-w-0 space-y-0.5">
            <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
              Nối âm thực tế (Chạm để nghe)
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-sm sm:text-base font-bold">
              <span className={t.ink}>check</span>
              <span className={t.faint}>+</span>
              <span className={t.ink}>in</span>
              <span className={t.accentText}>→</span>
              <span className={`px-1.5 py-0.5 rounded-xs border ${t.accentBorder} ${t.accentSoft} ${t.accentText}`}>
                che-kin
              </span>
            </div>
            <div className={`font-mono text-[11px] ${t.muted}`}>/ˈtʃek.ɪn/</div>
          </div>
          <button
            type="button"
            onClick={() =>
              onPlayTts('stage0-link', 'Please check in at the front desk.', 'US')
            }
            aria-label="Nghe mẫu nối âm check in"
            className={`shrink-0 h-10 px-3 rounded-xs inline-flex items-center gap-1.5 font-mono text-xs font-bold cursor-pointer transition ${t.buttonPrimary}`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>{isLinkingPlaying ? 'Đang phát' : 'Nghe'}</span>
          </button>
        </div>

        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 space-y-2`}>
          <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
            Xương sống câu đơn S–V–O
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            {[
              { code: 'S · Ai', word: 'The woman', hint: 'Chủ ngữ' },
              { code: 'V · Làm gì', word: 'sends', hint: 'Động từ' },
              { code: 'O · Cái gì', word: 'a report', hint: 'Tân ngữ' },
            ].map((blk) => (
              <div key={blk.code} className={`rounded-xs border ${t.border} ${t.subtleBg} px-2 py-2`}>
                <div className={`font-mono text-[10px] font-bold ${t.accentText}`}>{blk.code}</div>
                <div className={`text-xs sm:text-sm font-bold ${t.ink}`}>{blk.word}</div>
                <div className={`text-[10px] ${t.faint}`}>{blk.hint}</div>
              </div>
            ))}
          </div>
        </div>
        {audioError && <p className="font-mono text-[11px] text-rose-600">{audioError}</p>}
      </div>
    );
  }

  if (beatId === 'stage1') {
    const selectedP5 = PART5_DEMO_OPTIONS.find((x) => x.key === p5Pick) || PART5_DEMO_OPTIONS[1];
    return (
      <div className="space-y-3">
        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 space-y-2`}>
          <div className={`flex items-center justify-between gap-2 font-mono text-[10px] ${t.faint}`}>
            <span className="uppercase tracking-wider">Part 5 · Sau &ldquo;the final&rdquo; cần gì?</span>
            <span className={`font-bold ${selectedP5.correct ? 'text-emerald-700 dark:text-emerald-400' : t.accentText}`}>
              {selectedP5.role}
            </span>
          </div>
          <p className={`text-xs sm:text-sm font-semibold ${t.ink}`}>
            The manager announced the final{' '}
            <span className={`px-1.5 py-0.5 rounded-xs border ${selectedP5.correct ? t.okBadge : t.accentBorder} font-mono`}>
              {selectedP5.label}
            </span>
            .
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {PART5_DEMO_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setP5Pick(opt.key)}
                className={`px-2 py-1.5 rounded-xs border font-mono text-[11px] font-bold cursor-pointer transition ${
                  p5Pick === opt.key ? t.pillActive : t.pillIdle
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 space-y-1.5`}>
          <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
            Part 2 · &ldquo;How do you get to the airport?&rdquo;
          </div>
          <div className="space-y-1">
            {PART2_DEMO_OPTIONS.map((opt) => {
              const chosen = p2Pick === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setP2Pick(opt.key)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xs border text-xs flex flex-wrap items-center justify-between gap-1 cursor-pointer transition ${
                    chosen
                      ? opt.correct
                        ? t.okBadge
                        : t.badBadge
                      : `${t.border} ${t.subtleBg} hover:border-slate-400`
                  }`}
                >
                  <span className="font-medium">{opt.label}</span>
                  {chosen && <span className="font-mono text-[10px] font-bold">{opt.verdict}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (beatId === 'stage2') {
    const sample =
      TOEIC_AUDIO_ACCENT_SAMPLES.find((s) => s.accent === activeAccent) ||
      TOEIC_AUDIO_ACCENT_SAMPLES[0];
    const isPlaying = playingKey === `accent-${sample.accent}`;
    return (
      <div className="space-y-3">
        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 space-y-2.5`}>
          <div className="flex items-center justify-between gap-2">
            <span className={`font-mono text-[10px] uppercase tracking-wider ${t.faint} inline-flex items-center gap-1`}>
              <Headphones className="h-3 w-3" />
              Nghe thử 4 giọng ETS
            </span>
            <span className={`font-mono text-[10px] font-bold ${t.accentText}`}>{sample.noteVi}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {TOEIC_AUDIO_ACCENT_SAMPLES.map((s) => (
              <button
                key={s.accent}
                type="button"
                onClick={() => {
                  setActiveAccent(s.accent);
                  onPlayTts(`accent-${s.accent}`, s.sampleText, s.accent);
                }}
                className={`py-2 rounded-xs border font-mono text-xs font-bold cursor-pointer transition ${
                  activeAccent === s.accent ? t.pillActive : t.pillIdle
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className={`flex items-center justify-between gap-2 rounded-xs border ${t.border} ${t.subtleBg} px-2.5 py-2`}>
            <span className={`text-[11px] italic truncate ${t.muted}`}>
              &ldquo;{sample.sampleText}&rdquo;
            </span>
            <button
              type="button"
              onClick={() => onPlayTts(`accent-${sample.accent}`, sample.sampleText, sample.accent)}
              className={`shrink-0 px-2.5 py-1 rounded-xs font-mono text-[11px] font-bold cursor-pointer ${t.buttonPrimary}`}
            >
              {isPlaying ? 'Đang phát' : 'Phát'}
            </button>
          </div>
        </div>

        <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 flex items-center justify-between gap-3`}>
          <div className="space-y-0.5 min-w-0">
            <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
              Mẹo đọc trước câu hỏi Part 3–4
            </div>
            <div className={`text-xs font-bold ${t.ink}`}>
              8 giây nghỉ giữa đoạn = quét 3 từ khóa trước khi băng chạy
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreReadSec((s) => (s <= 1 ? 8 : s - 1))}
            title="Chạm để mô phỏng đếm ngược 8 giây"
            className={`shrink-0 h-11 w-14 rounded-xs border ${t.accentBorder} ${t.accentSoft} font-mono text-sm font-black tabular-nums ${t.accentText} cursor-pointer`}
          >
            {preReadSec}s
          </button>
        </div>
        {audioError && <p className="font-mono text-[11px] text-rose-600">{audioError}</p>}
      </div>
    );
  }

  // stage3
  return (
    <div className="space-y-3">
      <div className={`rounded-xs border ${t.borderStrong} ${t.cardBg} p-3 flex items-center justify-between gap-3`}>
        <div className="flex items-center gap-2 min-w-0">
          <Clock className={`h-4 w-4 shrink-0 ${t.accentText}`} />
          <div className="min-w-0">
            <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
              Mốc đồng hồ chuẩn IIG Reading 75p
            </div>
            <div className={`text-xs font-bold ${t.ink}`}>
              Chạm câu Q176 khi đồng hồ còn ít nhất 31:00
            </div>
          </div>
        </div>
        <span className={`shrink-0 px-2.5 py-1 rounded-xs font-mono text-sm font-black tabular-nums border ${t.accentBorder} ${t.accentSoft} ${t.accentText}`}>
          31:00
        </span>
      </div>

      <div className={`rounded-xs border ${t.border} ${t.cardBg} p-3 space-y-2`}>
        <div className={`font-mono text-[10px] uppercase tracking-wider ${t.faint}`}>
          Tam giác hóa Part 7 đoạn ba (Q186–Q200)
        </div>
        <svg
          viewBox="0 0 420 116"
          className="w-full h-auto block"
          role="img"
          aria-label="Sơ đồ tam giác hóa 3 đoạn văn Part 7"
        >
          <line x1="92" y1="30" x2="210" y2="90" stroke={t.svgPrimary} strokeWidth="2" strokeDasharray="4 3" />
          <line x1="328" y1="30" x2="210" y2="90" stroke={t.svgPrimary} strokeWidth="2" strokeDasharray="4 3" />
          <line x1="128" y1="24" x2="292" y2="24" stroke={t.svgMuted} strokeWidth="1.5" />
          <rect x="26" y="8" width="110" height="32" rx="4" fill="#fff" stroke={t.svgMuted} strokeWidth="1.5" />
          <text x="81" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">
            Email · Đoạn 1
          </text>
          <rect x="284" y="8" width="110" height="32" rx="4" fill="#fff" stroke={t.svgMuted} strokeWidth="1.5" />
          <text x="339" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1e293b">
            Lịch · Đoạn 2
          </text>
          <rect x="136" y="76" width="148" height="34" rx="4" fill={t.svgPrimary} />
          <text x="210" y="97" textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
            Hóa đơn · Suy luận đúng
          </text>
        </svg>
      </div>
    </div>
  );
}

export function ToeicScrollRoadmapShowcase({
  variant,
  theme = 'technical',
  onSkipToCatalog,
}: ToeicScrollRoadmapShowcaseProps) {
  const t = getThemeTokens(theme);
  const [activeId, setActiveId] = useState<ScrollRoadmapBeatId>('intro');
  const [drawerBeat, setDrawerBeat] = useState<ScrollRoadmapBeat | null>(null);
  const [checkedCriteria, setCheckedCriteria] = useState<Record<string, boolean>>({});
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const beatRefs = useRef<Partial<Record<ScrollRoadmapBeatId, HTMLElement | null>>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isFull = variant === 'full';
  const isEmbeddedToeic = variant === 'embedded-toeic';
  const mobileRailTopClass =
    variant === 'embedded-landing'
      ? 'top-[65px]'
      : variant === 'embedded-home'
        ? 'top-14 sm:top-16'
        : 'top-14';

  const activeIndex = Math.max(
    0,
    SCROLL_ROADMAP_BEATS.findIndex((b) => b.id === activeId)
  );
  const activeBeat = SCROLL_ROADMAP_BEATS[activeIndex] || SCROLL_ROADMAP_BEATS[0];

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {
        // ignore
      }
      audioRef.current = null;
    }
    setPlayingKey(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio]);

  // Triggered ONLY on explicit user click — zero network calls on mount.
  const handlePlayTts = useCallback(
    (key: string, text: string, accent: 'US' | 'UK' | 'AU' | 'CA') => {
      setAudioError(null);
      if (playingKey === key) {
        stopAudio();
        return;
      }
      stopAudio();
      const url = `/api/tts?q=${encodeURIComponent(text)}&accent=${accent}`;
      const el = new Audio(url);
      audioRef.current = el;
      setPlayingKey(key);
      el.onended = () => {
        setPlayingKey((curr) => (curr === key ? null : curr));
      };
      el.onerror = () => {
        setPlayingKey(null);
        setAudioError('Không phát được audio lúc này. Vui lòng thử lại.');
      };
      el.play().catch(() => {
        setPlayingKey(null);
        setAudioError('Trình duyệt chặn phát tự động. Vui lòng chạm lại nút Nghe.');
      });
    },
    [playingKey, stopAudio]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-beat-id') as ScrollRoadmapBeatId | null;
          if (id) setActiveId(id);
        }
      },
      {
        rootMargin: '-30% 0px -40% 0px',
        threshold: [0.15, 0.35, 0.6],
      }
    );

    for (const beat of SCROLL_ROADMAP_BEATS) {
      const node = beatRefs.current[beat.id];
      if (node) observer.observe(node);
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!drawerBeat) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerBeat(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerBeat]);

  const jumpToBeat = (id: ScrollRoadmapBeatId) => {
    setActiveId(id);
    const el = beatRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <section
      aria-label="Lộ trình chinh phục TOEIC 0 đến 990"
      className={`${t.sectionBg} border-b ${t.border} relative`}
    >
      {/* Slim section eyebrow header */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 sm:pt-14 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className={`font-mono text-[11px] font-bold uppercase tracking-[0.18em] ${t.accentText}`}>
            Lộ trình TOEIC · Cuộn để xem từng chặng
          </div>
          {isFull && (
            <h1 className={`text-2xl sm:text-4xl font-black tracking-tight ${t.ink}`}>
              Từ mất gốc 0 đến đỉnh 990
            </h1>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isEmbeddedToeic && onSkipToCatalog && (
            <button
              type="button"
              onClick={onSkipToCatalog}
              className={`inline-flex items-center gap-1 rounded-xs px-3 py-1.5 font-mono text-xs font-bold cursor-pointer ${t.buttonSecondary}`}
            >
              <span>Bỏ qua tới kho đề</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          )}
          {!isFull && (
            <Link
              href="/toeic/lo-trinh"
              className={`inline-flex items-center gap-1 rounded-xs px-3 py-1.5 font-mono text-xs font-bold ${t.buttonSecondary}`}
            >
              <span>Toàn màn hình</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Mobile (< lg): slim sticky top score rail */}
      <div
        className={`lg:hidden sticky ${mobileRailTopClass} z-20 border-y ${t.railBg} backdrop-blur-xs px-3 py-2`}
      >
        <div className="mx-auto max-w-6xl flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SCROLL_ROADMAP_BEATS.map((beat) => {
            const isAct = beat.id === activeId;
            return (
              <button
                key={beat.id}
                type="button"
                onClick={() => jumpToBeat(beat.id)}
                className={`px-2.5 py-1 min-h-[30px] rounded-xs border font-mono text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition ${
                  isAct ? t.pillActive : t.pillIdle
                }`}
              >
                {beat.shortRailLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main kinetic 2-column scrollytelling canvas */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-10 items-start">
          {/* Left column: ultra-short <10-word scrolling beats */}
          <div className="lg:col-span-5 divide-y lg:divide-y-0 divide-transparent">
            {SCROLL_ROADMAP_BEATS.map((beat) => {
              const isAct = beat.id === activeId;
              return (
                <article
                  key={beat.id}
                  data-beat-id={beat.id}
                  ref={(el) => {
                    beatRefs.current[beat.id] = el;
                  }}
                  onClick={() => setActiveId(beat.id)}
                  className={`${
                    isFull ? 'lg:min-h-[54vh]' : 'lg:min-h-[40vh]'
                  } py-7 sm:py-9 lg:py-10 flex flex-col justify-center gap-4 min-w-0 transition-opacity duration-300 motion-reduce:transition-none ${
                    isAct ? 'opacity-100' : 'lg:opacity-35 opacity-100'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className={`font-black tabular-nums ${t.accentText}`}>
                      {beat.stepCode}
                    </span>
                    <span className={t.muted}>{beat.stageTag}</span>
                  </div>

                  {/* Two-tone < 10-word beat headline */}
                  <h2
                    className={`text-[1.75rem] sm:text-[2.15rem] lg:text-[2.35rem] leading-[1.12] tracking-[-0.03em] font-black transition-transform duration-300 motion-reduce:transition-none ${
                      isAct ? 'lg:translate-x-1' : 'lg:translate-x-0'
                    }`}
                  >
                    <span className={t.ink}>{beat.leadBold}</span>{' '}
                    <span className={`font-semibold ${t.muted}`}>{beat.outcomeMuted}</span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span
                      className={`px-2.5 py-1 rounded-xs border font-mono text-[11px] font-bold tabular-nums ${t.accentBorder} ${t.accentSoft} ${t.accentText}`}
                    >
                      {beat.scoreLabel}
                    </span>
                    <span className={`font-mono text-[11px] ${t.faint}`}>
                      {beat.tierHint}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveId(beat.id);
                        setDrawerBeat(beat);
                      }}
                      className={`ml-auto sm:ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-xs border font-mono text-[11px] font-bold cursor-pointer transition ${t.pillIdle}`}
                    >
                      <span>Tiêu chí</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Mobile inline micro-artifact (zero shrunk wide SVG, zero hidden content) */}
                  <div className={`lg:hidden rounded-sm border ${t.border} ${t.subtleBg} p-3 min-w-0 overflow-hidden`}>
                    <BeatArtifact
                      beatId={beat.id}
                      t={t}
                      compact
                      playingKey={playingKey}
                      onPlayTts={handlePlayTts}
                      audioError={audioError}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Right column (desktop sticky visual canvas) */}
          <aside className="hidden lg:block lg:col-span-7 sticky top-20 self-start pt-6">
            <div className={`rounded-sm border ${t.border} ${t.cardBg} ${t.canvasGrid} p-6 shadow-xs space-y-5`}>
              {/* Top numeric gauge & step rail */}
              <div className={`flex items-center justify-between gap-4 border-b ${t.border} pb-4`}>
                <div>
                  <div className={`font-mono text-[10px] uppercase tracking-[0.18em] ${t.faint}`}>
                    Đích điểm đang xem
                  </div>
                  <div className={`font-mono text-4xl font-black tracking-tight tabular-nums ${t.ink}`}>
                    {activeBeat.scoreLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {SCROLL_ROADMAP_BEATS.map((beat, idx) => {
                    const isAct = idx === activeIndex;
                    return (
                      <button
                        key={beat.id}
                        type="button"
                        onClick={() => jumpToBeat(beat.id)}
                        aria-label={`Chuyển đến ${beat.stageTag}`}
                        className={`h-8 px-2 rounded-xs border font-mono text-[11px] font-bold tabular-nums cursor-pointer transition ${
                          isAct ? t.pillActive : t.pillIdle
                        }`}
                      >
                        {beat.shortRailLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Progress hairline */}
              <div className={`h-1 w-full rounded-full overflow-hidden ${t.subtleBg}`}>
                <div
                  className={`h-full transition-all duration-300 motion-reduce:transition-none ${t.accentBg}`}
                  style={{ width: `${Math.round((activeBeat.scoreValue / 990) * 100)}%` }}
                />
              </div>

              {/* Active morphing interactive micro-artifact */}
              <div
                key={activeBeat.id}
                className="min-h-[210px] flex flex-col justify-center transition-opacity duration-200 motion-reduce:transition-none"
              >
                <BeatArtifact
                  beatId={activeBeat.id}
                  t={t}
                  playingKey={playingKey}
                  onPlayTts={handlePlayTts}
                  audioError={audioError}
                />
              </div>

              {/* Bottom cue */}
              <div className={`flex items-center justify-between gap-3 border-t ${t.border} pt-3 font-mono text-[11px]`}>
                <span className={t.muted}>
                  {activeBeat.drawer.estimatedWeeks}
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerBeat(activeBeat)}
                  className={`inline-flex items-center gap-1 font-bold cursor-pointer hover:underline ${t.accentText}`}
                >
                  <span>Mở tiêu chí chuyển chặng</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Closing action bar (embedded variants) OR deep reference section (full variant) */}
      <div className={`border-t ${t.border} ${t.cardBg}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className={`font-mono text-[11px] font-bold uppercase tracking-wider ${t.accentText}`}>
                Bước tiếp theo · Miễn phí
              </div>
              <h3 className={`text-lg sm:text-xl font-black tracking-tight ${t.ink}`}>
                Bắt đầu đúng vạch xuất phát của bạn
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/toeic/placement"
                className={`inline-flex items-center gap-2 rounded-xs px-4 py-2.5 min-h-[42px] font-mono text-xs sm:text-sm font-extrabold transition ${t.buttonPrimary}`}
              >
                <span>Làm Test Đầu Vào 15p</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isFull ? (
                <Link
                  href="/toeic/lo-trinh"
                  className={`inline-flex items-center gap-1.5 rounded-xs px-4 py-2.5 min-h-[42px] font-mono text-xs font-bold transition ${t.buttonSecondary}`}
                >
                  <span>Xem Chi Tiết Toàn Lộ Trình</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <Link
                  href="/toeic/learn?view=syllabus"
                  className={`inline-flex items-center gap-1.5 rounded-xs px-4 py-2.5 min-h-[42px] font-mono text-xs font-bold transition ${t.buttonSecondary}`}
                >
                  <span>Vào Bản Đồ Học Tập</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>

          {isFull && (
            <>
              {/* Detailed 4-stage cards at the bottom ONLY */}
              <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className={`text-lg sm:text-xl font-black ${t.ink}`}>
                  Chi tiết tài nguyên từng chặng (Chặng 0 → Chặng 3)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SCROLL_ROADMAP_BEATS.filter((b) => b.id.startsWith('stage')).map((beat) => (
                    <div
                      key={beat.id}
                      className={`rounded-sm border ${t.border} ${t.subtleBg} p-4 sm:p-5 flex flex-col justify-between gap-4`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                          <span className={`px-2 py-0.5 rounded-xs border ${t.accentBorder} ${t.accentSoft} ${t.accentText} font-bold tabular-nums`}>
                            {beat.scoreLabel}
                          </span>
                          <span className={t.muted}>{beat.drawer.estimatedWeeks}</span>
                        </div>
                        <h4 className={`text-base font-black ${t.ink}`}>{beat.drawer.titleVi}</h4>
                        <p className={`text-xs sm:text-sm leading-relaxed ${t.muted}`}>
                          {beat.drawer.summaryVi}
                        </p>
                        <ul className="space-y-1.5 pt-1">
                          {beat.drawer.masteryChecks.map((check) => (
                            <li key={check} className={`flex items-start gap-2 text-xs ${t.ink}`}>
                              <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 mt-0.5 ${t.accentText}`} />
                              <span>{check}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                        {beat.drawer.resources.map((res) => (
                          <Link
                            key={res.href + res.label}
                            href={res.href}
                            className={`px-2.5 py-1.5 rounded-xs text-xs font-mono font-bold transition ${t.buttonSecondary}`}
                          >
                            {res.label} →
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Official ETS CEFR Table */}
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-1">
                  <h3 className={`text-lg sm:text-xl font-black ${t.ink}`}>
                    Bảng quy đổi điểm TOEIC L&amp;R sang CEFR (Chuẩn ETS)
                  </h3>
                  <p className={`text-xs ${t.muted}`}>
                    Ngưỡng điểm tối thiểu theo báo cáo mapping chính thức của ETS (Tannenbaum &amp; Wylie).
                  </p>
                </div>
                <div className={`overflow-x-auto rounded-sm border ${t.border}`}>
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className={`${t.subtleBg} font-mono uppercase text-[11px] ${t.muted}`}>
                      <tr>
                        <th className="px-3.5 py-2.5">CEFR</th>
                        <th className="px-3.5 py-2.5">Listening ≥</th>
                        <th className="px-3.5 py-2.5">Reading ≥</th>
                        <th className="px-3.5 py-2.5">Tổng ≥</th>
                        <th className="px-3.5 py-2.5">Chặng gợi ý</th>
                        <th className="px-3.5 py-2.5">Năng lực tương ứng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {TOEIC_CEFR_SUMMARY_ROWS.map((row) => (
                        <tr key={row.cefr} className={t.cardBg}>
                          <td className="px-3.5 py-2.5 font-mono font-black">{row.cefr}</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums">{row.listeningMin}</td>
                          <td className="px-3.5 py-2.5 font-mono tabular-nums">{row.readingMin}</td>
                          <td className={`px-3.5 py-2.5 font-mono font-bold tabular-nums ${t.accentText}`}>
                            {row.totalMin}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono font-semibold">{row.stageRef}</td>
                          <td className={`px-3.5 py-2.5 ${t.muted}`}>{row.labelVi}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 6-Item FAQ Accordion */}
              <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className={`text-lg sm:text-xl font-black ${t.ink}`}>
                  Câu hỏi thường gặp
                </h3>
                <div className="space-y-2">
                  {TOEIC_ROADMAP_FAQS.map((faq) => (
                    <details
                      key={faq.q}
                      className={`group rounded-sm border ${t.border} ${t.cardBg} px-4 py-3`}
                    >
                      <summary className={`cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-bold ${t.ink}`}>
                        <span>{faq.q}</span>
                        <ChevronDown className={`h-4 w-4 shrink-0 ${t.muted} transition-transform group-open:rotate-180`} />
                      </summary>
                      <p className={`mt-2.5 text-xs sm:text-sm leading-relaxed ${t.muted}`}>
                        {faq.a}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Roadmap.sh-style Mastery Criteria Slide-Over Drawer */}
      {drawerBeat && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]"
          onClick={() => setDrawerBeat(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={drawerBeat.drawer.titleVi}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md h-full ${t.cardBg} ${t.ink} border-l ${t.border} shadow-2xl flex flex-col justify-between overflow-y-auto`}
          >
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className={`font-mono text-[11px] font-bold uppercase ${t.accentText}`}>
                    {drawerBeat.stepCode} · {drawerBeat.scoreLabel} · {drawerBeat.drawer.estimatedWeeks}
                  </div>
                  <h3 className="text-lg font-black leading-snug">
                    {drawerBeat.drawer.titleVi}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerBeat(null)}
                  aria-label="Đóng bảng tiêu chí"
                  className={`h-8 w-8 rounded-xs border ${t.border} inline-flex items-center justify-center shrink-0 cursor-pointer hover:opacity-80`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className={`text-sm leading-relaxed ${t.muted}`}>
                {drawerBeat.drawer.summaryVi}
              </p>

              <div className="space-y-2.5">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider">
                  Chuyển chặng khi bạn làm được:
                </div>
                <div className="space-y-2">
                  {drawerBeat.drawer.masteryChecks.map((item, idx) => {
                    const key = `${drawerBeat.id}-${idx}`;
                    const checked = Boolean(checkedCriteria[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        onClick={() =>
                          setCheckedCriteria((prev) => ({ ...prev, [key]: !prev[key] }))
                        }
                        className={`w-full text-left rounded-xs border p-3 text-xs sm:text-sm flex items-start gap-2.5 cursor-pointer transition ${
                          checked ? t.okBadge : `${t.border} ${t.subtleBg}`
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            checked ? 'text-emerald-600' : t.faint
                          }`}
                        />
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider">
                  Tài nguyên mở thẳng
                </div>
                <div className="space-y-2">
                  {drawerBeat.drawer.resources.map((res) => (
                    <Link
                      key={res.href + res.label}
                      href={res.href}
                      onClick={() => setDrawerBeat(null)}
                      className={`w-full rounded-xs border ${t.border} ${t.cardBg} hover:opacity-90 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm font-bold`}
                    >
                      <span className="min-w-0 truncate">{res.label}</span>
                      <span className={`font-mono text-[10px] shrink-0 px-2 py-0.5 rounded-xs border ${t.accentBorder} ${t.accentSoft} ${t.accentText}`}>
                        {res.tag} →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className={`p-4 border-t ${t.border} ${t.subtleBg} flex items-center justify-between gap-2`}>
              <button
                type="button"
                onClick={() => setDrawerBeat(null)}
                className={`px-3 py-2 rounded-xs font-mono text-xs font-bold cursor-pointer ${t.buttonSecondary}`}
              >
                Đóng
              </button>
              <Link
                href="/toeic/placement"
                onClick={() => setDrawerBeat(null)}
                className={`px-4 py-2 rounded-xs font-mono text-xs font-extrabold inline-flex items-center gap-1.5 ${t.buttonPrimary}`}
              >
                <span>Test Đầu Vào 15p</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
