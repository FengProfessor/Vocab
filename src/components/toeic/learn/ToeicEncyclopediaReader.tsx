'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  Layers,
  ListTree,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import {
  ENCYCLOPEDIA_CHAPTERS_META,
  ENCYCLOPEDIA_TOTAL_QUESTIONS,
  ENCYCLOPEDIA_TOTAL_VOCAB_CARDS,
  ENCYCLOPEDIA_TOTAL_WORDS,
  ENCYCLOPEDIA_VOLUMES,
  getEncyclopediaChapterMeta,
  type EncyclopediaAudioAccent,
  type EncyclopediaChapterMeta,
  type EncyclopediaChapterPayload,
  type EncyclopediaQuestion,
  type EncyclopediaSearchMatch,
} from '@/lib/toeic-encyclopedia-meta';
import {
  fetchEncyclopediaChapter,
  playToeicSentenceAudio,
  playToeicWordAudio,
  prefetchEncyclopediaChapterIdle,
  searchEncyclopediaFullText,
  stopToeicAudio,
  type CloudSyncBadgeState,
  type EncyclopediaProgressState,
} from '@/lib/use-toeic-encyclopedia';
import { TOPIC_LABELS_VI, buildBankPracticeRoute } from '@/lib/toeic-practice-types';

export interface ToeicEncyclopediaReaderProps {
  activeChapterId: string;
  onSelectChapter: (chId: string) => void;
  onOpenWordFamilyStudio: () => void;
  onOpenSpeakingWritingStudio?: () => void;
  progress: EncyclopediaProgressState;
  syncBadge: CloudSyncBadgeState;
  onToggleChapterCompleted: (chId: string) => void;
  onRecordQuestionPick: (
    uid: string,
    optKey: string,
    chId?: string,
    totalInCh?: number,
    chQuestionUids?: string[]
  ) => void;
  onResetChapterAnswers: (questionUids: string[]) => void;
}

interface TheoryMicroStep {
  index: number;
  anchorId: string;
  title: string;
  html: string;
  wordCount: number;
  estMinutes: number;
}

const ENCYCLOPEDIA_PROSE_CSS = `
.enc-prose > p,
.enc-prose > ul,
.enc-prose > ol,
.enc-prose > blockquote,
.enc-prose > h2,
.enc-prose > h3,
.enc-prose > h4 {
  max-width: 74ch;
}
.enc-prose > .md-table-wrap,
.enc-prose > .passage-box,
.enc-prose > svg,
.enc-prose > figure {
  max-width: 100%;
  width: 100%;
}
.enc-accordion-panel {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 220ms ease;
}
.enc-accordion-panel[data-open="true"] {
  grid-template-rows: 1fr;
}
.enc-accordion-inner {
  overflow: hidden;
  min-height: 0;
}
.enc-prose {
  color: #1a2337;
  font-size: 0.975rem;
  line-height: 1.78;
  overflow-wrap: anywhere;
}
.dark .enc-prose {
  color: #e2e8f0;
}
.enc-prose h2, .enc-prose .md-h2 {
  font-size: 1.28rem;
  font-weight: 800;
  line-height: 1.44;
  color: #0f172a;
  margin-top: 1.65rem;
  margin-bottom: 0.85rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid #e2e8f0;
  scroll-margin-top: 7.5rem;
}
.enc-prose > h2:first-child, .enc-prose > .md-h2:first-child {
  margin-top: 0.15rem;
}
.dark .enc-prose h2, .dark .enc-prose .md-h2 {
  color: #f8fafc;
  border-bottom-color: #1e293b;
}
.enc-prose h3, .enc-prose .md-h3 {
  font-size: 1.08rem;
  font-weight: 700;
  line-height: 1.46;
  color: #1e3a5f;
  margin-top: 1.45rem;
  margin-bottom: 0.6rem;
  scroll-margin-top: 7.5rem;
}
.dark .enc-prose h3, .dark .enc-prose .md-h3 {
  color: #93c5fd;
}
.enc-prose h4, .enc-prose .md-h4 {
  font-size: 0.98rem;
  font-weight: 700;
  line-height: 1.46;
  color: #8c2d19;
  margin-top: 1.15rem;
  margin-bottom: 0.45rem;
}
.dark .enc-prose h4, .dark .enc-prose .md-h4 {
  color: #fbbf24;
}
.enc-prose p, .enc-prose .md-p {
  margin-bottom: 0.9rem;
}
.enc-prose ul, .enc-prose .md-ul {
  list-style-type: disc;
  padding-left: 1.4rem;
  margin-bottom: 1rem;
}
.enc-prose ol, .enc-prose .md-ol {
  list-style-type: decimal;
  padding-left: 1.45rem;
  margin-bottom: 1rem;
}
.enc-prose li {
  margin-bottom: 0.38rem;
  line-height: 1.72;
}
.enc-prose code, .enc-prose .md-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.86em;
  background-color: #f1f5f9;
  color: #0f172a;
  padding: 0.14rem 0.38rem;
  border-radius: 3px;
  border: 1px solid #cbd5e1;
}
.dark .enc-prose code, .dark .enc-prose .md-code {
  background-color: #1e293b;
  color: #f1f5f9;
  border-color: #334155;
}
.enc-prose blockquote, .enc-prose .md-quote {
  border-left: 3px solid #1e3a5f;
  background-color: #f8fafc;
  padding: 0.75rem 1rem;
  margin: 1rem 0;
  font-size: 0.93rem;
  color: #1e293b;
  border-radius: 0 4px 4px 0;
}
.dark .enc-prose blockquote, .dark .enc-prose .md-quote {
  border-left-color: #f59e0b;
  background-color: #0f172a;
  color: #cbd5e1;
}
.enc-prose svg {
  max-width: 100%;
  height: auto;
}
.dark .enc-prose svg {
  background: #f8fafc;
  border-radius: 6px;
  padding: 8px;
  border: 1px solid #cbd5e1;
}
.enc-prose img {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}
.enc-tts-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.14rem 0.5rem;
  margin: 0.1rem 0.25rem;
  border-radius: 3px;
  border: 1px solid #d97706;
  background-color: #fffbeb;
  color: #92400e;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.35;
  cursor: pointer;
  vertical-align: middle;
  transition: background-color 120ms ease, transform 80ms ease;
}
.enc-tts-chip:hover {
  background-color: #fef3c7;
}
.enc-tts-chip:active {
  transform: scale(0.97);
}
.dark .enc-tts-chip {
  border-color: rgba(245, 158, 11, 0.55);
  background-color: rgba(245, 158, 11, 0.16);
  color: #fcd34d;
}
.dark .enc-tts-chip:hover {
  background-color: rgba(245, 158, 11, 0.28);
}
.enc-prose .md-table-wrap {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  max-width: 100%;
  margin: 1.1rem 0 1.35rem 0;
  border: 1px solid #cbd5e1;
  border-radius: 4px;
  background: #ffffff;
}
.dark .enc-prose .md-table-wrap {
  border-color: #334155;
  background: #0f172a;
}
.enc-table-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: #f8fafc;
  border-bottom: 1px solid #cbd5e1;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
}
.dark .enc-table-toolbar {
  background: #020617;
  border-bottom-color: #334155;
}
.enc-table-filter-input {
  min-width: 190px;
  flex: 1;
  max-width: 300px;
  padding: 0.3rem 0.55rem;
  font-size: 16px;
  border: 1px solid #94a3b8;
  border-radius: 3px;
  background: #ffffff;
  color: #0f172a;
}
@media (min-width: 640px) {
  .enc-table-filter-input {
    font-size: 0.76rem;
  }
}
.dark .enc-table-filter-input {
  background: #0f172a;
  color: #f8fafc;
  border-color: #475569;
}
.enc-table-toggle-btn {
  padding: 0.3rem 0.65rem;
  border: 1px solid #0f172a;
  border-radius: 3px;
  background: #0f172a;
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;
}
.dark .enc-table-toggle-btn {
  border-color: #f59e0b;
  background: #f59e0b;
  color: #020617;
}
.enc-prose table, .enc-prose .md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  line-height: 1.56;
}
.enc-prose thead th {
  background-color: #f1f5f9;
  color: #0f172a;
  font-weight: 700;
  text-align: left;
  padding: 0.62rem 0.75rem;
  border-bottom: 1px solid #cbd5e1;
  white-space: nowrap;
}
.dark .enc-prose thead th {
  background-color: #1e293b;
  color: #f8fafc;
  border-bottom-color: #334155;
}
.enc-prose tbody td {
  padding: 0.58rem 0.75rem;
  border-bottom: 1px solid #e2e8f0;
  vertical-align: top;
}
.dark .enc-prose tbody td {
  border-bottom-color: #1e293b;
}
.enc-prose tbody tr:nth-child(even) td {
  background-color: #f8fafc;
}
.dark .enc-prose tbody tr:nth-child(even) td {
  background-color: rgba(30, 41, 59, 0.42);
}
.enc-prose tbody tr:last-child td {
  border-bottom: none;
}
.enc-prose .passage-box, .enc-passage-box {
  background-color: #f8fafc;
  border: 1px solid #cbd5e1;
  border-left: 4px solid #1e3a5f;
  border-radius: 4px;
  padding: 1rem 1.15rem;
  margin: 0.75rem 0;
  overflow-x: auto;
}
.dark .enc-prose .passage-box, .dark .enc-passage-box {
  background-color: #0f172a;
  border-color: #334155;
  border-left-color: #f59e0b;
}
`;

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function stripTagsPlain(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function splitTheoryIntoMicroSteps(theoryHtml: string, fallbackTitle: string): TheoryMicroStep[] {
  const raw = String(theoryHtml || '').trim();
  if (!raw) {
    return [
      {
        index: 0,
        anchorId: 'step-1',
        title: fallbackTitle,
        html: '',
        wordCount: 0,
        estMinutes: 1,
      },
    ];
  }

  const parts = raw.split(/(?=<h2\b)/i);
  const mergedSegments: string[] = [];

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (!/^<h2\b/i.test(trimmed) && mergedSegments.length === 0) {
      mergedSegments.push(trimmed);
    } else if (
      mergedSegments.length === 1 &&
      !/^<h2\b/i.test(mergedSegments[0]) &&
      /^<h2\b/i.test(trimmed)
    ) {
      mergedSegments[0] = `${mergedSegments[0]}\n${trimmed}`;
    } else {
      mergedSegments.push(trimmed);
    }
  }

  const segments = mergedSegments.length > 0 ? mergedSegments : [raw];

  return segments.map((seg, idx) => {
    const h2Match = seg.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const idMatch = seg.match(/<h2[^>]*\bid=["']([^"']+)["']/i);
    const cleanTitle = h2Match
      ? stripTagsPlain(h2Match[1]).replace(/^\d+(\.\d+)*\.?\s*/, '') || `Chặng ${idx + 1}`
      : `${fallbackTitle} (Mở đầu)`;
    const plain = stripTagsPlain(seg);
    const wc = plain ? plain.split(/\s+/).length : 0;
    const estMinutes = Math.max(1, Math.min(8, Math.round(wc / 210)));

    return {
      index: idx,
      anchorId: idMatch?.[1] || `step-${idx + 1}`,
      title: cleanTitle,
      html: seg,
      wordCount: wc,
      estMinutes,
    };
  });
}

function splitGraphicAndTranscript(passageHtml: string): {
  graphicHtml: string | null;
  transcriptHtml: string;
} {
  const hasVisual = /<svg\b|<table\b/i.test(passageHtml);
  if (!hasVisual) {
    return { graphicHtml: null, transcriptHtml: passageHtml };
  }

  // Split right before dialogue <ul> or spoken monologue <p><strong>Lời...
  const dialogueIdx = passageHtml.search(
    /<ul\b|<p>\s*<strong>\s*(?:Lời|Hội thoại|Băng nghe|Transcript|Audio)/i
  );
  if (dialogueIdx > 40) {
    return {
      graphicHtml: passageHtml.slice(0, dialogueIdx),
      transcriptHtml: passageHtml.slice(dialogueIdx),
    };
  }

  return { graphicHtml: passageHtml, transcriptHtml: '' };
}

function maskPart2StemQuote(stemHtml: string): string {
  // Keep any accent/phonetic tag like <code>[AU ...]</code> while masking the printed English quote
  const codeMatch = stemHtml.match(/^(?:\s*<code>[\s\S]*?<\/code>|\s*<strong>[\s\S]*?<\/strong>)/i);
  const prefix = codeMatch ? `${codeMatch[0]} ` : '';
  return `${prefix}<span class="text-slate-600 dark:text-slate-300 italic">Đang ẩn chữ câu hỏi chuẩn phòng thi Part 2 — bấm <strong>Nghe băng ETS</strong> bên dưới để bắt từ để hỏi và chọn đáp án.</span>`;
}

export function ToeicEncyclopediaReader({
  activeChapterId,
  onSelectChapter,
  onOpenWordFamilyStudio,
  onOpenSpeakingWritingStudio,
  progress,
  syncBadge,
  onToggleChapterCompleted,
  onRecordQuestionPick,
  onResetChapterAnswers,
}: ToeicEncyclopediaReaderProps) {
  const [selectedVol, setSelectedVol] = useState<number | 'all'>('all');
  const [isMobileRailOpen, setIsMobileRailOpen] = useState<boolean>(false);

  // Active chapter payload state
  const [chapter, setChapter] = useState<EncyclopediaChapterPayload | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  // Anti-boredom Micro-Stepper state (defaults to bite-sized 3-4 min steps!)
  const [readMode, setReadMode] = useState<'steps' | 'full'>('steps');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const theoryContainerRef = useRef<HTMLDivElement | null>(null);

  // Live audio indicator & per-question blind-transcript reveal toggles
  const [playingBanner, setPlayingBanner] = useState<string | null>(null);
  const [revealedTranscripts, setRevealedTranscripts] = useState<Record<string, boolean>>({});

  // Full-book server search state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [searchMatches, setSearchMatches] = useState<EncyclopediaSearchMatch[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const pendingScrollUidRef = useRef<string | null>(null);

  // Practice workbench controls
  const [revealAllExplanations, setRevealAllExplanations] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [isWorkbenchExpanded, setIsWorkbenchExpanded] = useState<boolean>(false);
  const [timerRemaining, setTimerRemaining] = useState<number>(300);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);

  const currentMeta: EncyclopediaChapterMeta = useMemo(() => {
    return getEncyclopediaChapterMeta(activeChapterId) || ENCYCLOPEDIA_CHAPTERS_META[0];
  }, [activeChapterId]);

  const { prevMeta, nextMeta } = useMemo(() => {
    const idx = ENCYCLOPEDIA_CHAPTERS_META.findIndex((c) => c.id === currentMeta.id);
    return {
      prevMeta: idx > 0 ? ENCYCLOPEDIA_CHAPTERS_META[idx - 1] : undefined,
      nextMeta:
        idx >= 0 && idx < ENCYCLOPEDIA_CHAPTERS_META.length - 1
          ? ENCYCLOPEDIA_CHAPTERS_META[idx + 1]
          : undefined,
    };
  }, [currentMeta.id]);

  // Load chapter payload with single-flight RAM cache + idle prefetch of next chapter
  useEffect(() => {
    let cancelled = false;
    stopToeicAudio();
    setPlayingBanner(null);
    setIsLoading(true);
    setLoadError(null);
    setRevealAllExplanations(false);
    setConfirmReset(false);
    setIsTimerRunning(false);
    setActiveStepIdx(0);
    setIsWorkbenchExpanded(false);
    setRevealedTranscripts({});
    setTimerRemaining(currentMeta.timerSec);

    fetchEncyclopediaChapter(currentMeta.id)
      .then((data) => {
        if (cancelled) return;
        setChapter(data);
        setTimerRemaining(data.timerSec || currentMeta.timerSec);
        setIsLoading(false);
        if (nextMeta) {
          prefetchEncyclopediaChapterIdle(nextMeta.id);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Không thể tải dữ liệu chương');
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentMeta.id, currentMeta.timerSec, nextMeta, reloadTick]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      stopToeicAudio();
    };
  }, []);

  // Close mobile chapter drawer on Escape
  useEffect(() => {
    if (!isMobileRailOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileRailOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobileRailOpen]);

  // Split chapter theory into bite-sized Micro-Steps
  const microSteps = useMemo(() => {
    if (!chapter) return [];
    return splitTheoryIntoMicroSteps(chapter.theoryHtml, chapter.shortTitle);
  }, [chapter]);

  const safeStepIdx = Math.min(activeStepIdx, Math.max(0, microSteps.length - 1));
  const currentStep = microSteps[safeStepIdx] || null;

  // Map 1-2 interleaved checkpoint questions directly onto each Micro-Step (last step picks up all remaining)
  const questionsForCurrentStep = useMemo(() => {
    if (!chapter || microSteps.length === 0 || chapter.questions.length === 0) return [];
    const totalQ = chapter.questions.length;
    const totalS = microSteps.length;
    const startIdx = Math.floor((safeStepIdx * totalQ) / totalS);
    if (safeStepIdx === totalS - 1) {
      return chapter.questions.slice(startIdx);
    }
    const endIdx = Math.max(startIdx + 1, Math.floor(((safeStepIdx + 1) * totalQ) / totalS));
    return chapter.questions.slice(startIdx, Math.min(totalQ, Math.min(startIdx + 2, endIdx)));
  }, [chapter, microSteps.length, safeStepIdx]);

  // Enhance large reference tables (> 14 rows) with instant filter + 12-row preview collapse
  useEffect(() => {
    const root = theoryContainerRef.current;
    if (!root) return;

    const wraps = Array.from(root.querySelectorAll<HTMLDivElement>('.md-table-wrap'));
    for (const wrap of wraps) {
      if (wrap.dataset.enhanced === '1') continue;
      const tbody = wrap.querySelector('tbody');
      if (!tbody) continue;
      const rows = Array.from(tbody.querySelectorAll<HTMLTableRowElement>('tr'));
      if (rows.length <= 14) continue;

      wrap.dataset.enhanced = '1';
      let isExpanded = false;
      let filterText = '';

      const applyRowVisibility = () => {
        const needle = filterText.trim().toLowerCase();
        let shown = 0;
        for (const tr of rows) {
          const match = !needle || (tr.textContent || '').toLowerCase().includes(needle);
          if (!match) {
            tr.style.display = 'none';
            continue;
          }
          if (!needle && !isExpanded && shown >= 12) {
            tr.style.display = 'none';
          } else {
            tr.style.display = '';
          }
          shown += 1;
        }
        toggleBtn.textContent = needle
          ? `Khớp ${shown}/${rows.length} dòng`
          : isExpanded
            ? `Thu gọn còn 12 dòng đầu`
            : `Mở toàn bộ ${rows.length} dòng`;
      };

      const toolbar = document.createElement('div');
      toolbar.className = 'enc-table-toolbar';

      const input = document.createElement('input');
      input.type = 'search';
      input.className = 'enc-table-filter-input';
      input.placeholder = `Lọc nhanh trong ${rows.length} dòng của bảng...`;
      input.setAttribute('aria-label', 'Lọc nhanh từ vựng trong bảng');

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'enc-table-toggle-btn';

      input.addEventListener('input', () => {
        filterText = input.value;
        applyRowVisibility();
      });

      toggleBtn.addEventListener('click', () => {
        if (filterText.trim()) {
          input.value = '';
          filterText = '';
          isExpanded = true;
        } else {
          isExpanded = !isExpanded;
        }
        applyRowVisibility();
      });

      toolbar.appendChild(input);
      toolbar.appendChild(toggleBtn);
      if (wrap.parentNode) {
        wrap.parentNode.insertBefore(toolbar, wrap);
      } else {
        wrap.insertBefore(toolbar, wrap.firstChild);
      }
      if (wrap.scrollWidth > wrap.clientWidth + 4 && !wrap.previousElementSibling?.classList.contains('enc-table-scroll-cue')) {
        const cue = document.createElement('div');
        cue.className = 'enc-table-scroll-cue sm:hidden text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-1';
        cue.textContent = '← Vuốt ngang để xem hết bảng →';
        wrap.parentNode?.insertBefore(cue, wrap);
      }
      applyRowVisibility();
    }
  }, [chapter?.id, readMode, safeStepIdx]);

  // Delegated click handler for all 2,093 inline .enc-tts-chip buttons
  const handleProseClick = useCallback((e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    const chip = target?.closest<HTMLButtonElement>('.enc-tts-chip');
    if (!chip) return;
    e.preventDefault();
    e.stopPropagation();
    const speakText = chip.getAttribute('data-speak') || '';
    const accentAttr = (chip.getAttribute('data-accent') || 'US').toUpperCase();
    const accent: EncyclopediaAudioAccent =
      accentAttr === 'UK' || accentAttr === 'AU' || accentAttr === 'CA' ? accentAttr : 'US';
    if (!speakText.trim()) return;

    const preview = speakText.length > 56 ? `${speakText.slice(0, 56)}...` : speakText;
    setPlayingBanner(`[${accent}] ${preview}`);

    if (speakText.split(/\s+/).length > 4 || /[.?!]$/.test(speakText.trim())) {
      playToeicSentenceAudio(speakText, {
        accent,
        onEnded: () => setPlayingBanner(null),
      });
    } else {
      playToeicWordAudio(speakText, accent);
      setTimeout(() => {
        setPlayingBanner((curr) => (curr === `[${accent}] ${preview}` ? null : curr));
      }, 2400);
    }
  }, []);

  const handlePlaySentence = useCallback(
    (
      text: string,
      label: string,
      accent?: EncyclopediaAudioAccent | null,
      repeatCount = 1
    ) => {
      if (!text.trim()) return;
      const safeAccent: EncyclopediaAudioAccent = accent || 'US';
      setPlayingBanner(`${label} (${safeAccent}${repeatCount > 1 ? ` · ${repeatCount}×` : ''})`);
      playToeicSentenceAudio(text, {
        accent: safeAccent,
        repeatCount,
        onEnded: () => setPlayingBanner(null),
      });
    },
    []
  );

  const handleStopAudio = useCallback(() => {
    stopToeicAudio();
    setPlayingBanner(null);
  }, []);

  // Scroll to specific question UID (or chapter top) after navigation jump
  useEffect(() => {
    if (!chapter) return;
    if (!pendingScrollUidRef.current) {
      return;
    }
    const targetUid = pendingScrollUidRef.current;
    pendingScrollUidRef.current = null;
    setIsWorkbenchExpanded(true);
    const timer = setTimeout(() => {
      const el = document.getElementById(`enc-workbench-q-${targetUid}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);
    return () => clearTimeout(timer);
  }, [chapter]);

  // User-controlled practice countdown timer
  useEffect(() => {
    if (!isTimerRunning) return;
    const id = setInterval(() => {
      setTimerRemaining((prev) => {
        if (prev <= 1) {
          setIsTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isTimerRunning]);

  // Debounced full-book server search across 175,815 words & 475 questions
  useEffect(() => {
    if (isComposing) return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchMatches([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    const timer = setTimeout(() => {
      searchEncyclopediaFullText(trimmed, controller.signal)
        .then((list) => {
          if (!controller.signal.aborted) {
            setSearchMatches(list);
            setIsSearching(false);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setIsSearching(false);
          }
        });
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isComposing]);

  const completedSet = useMemo(
    () => new Set(progress.completedChapters),
    [progress.completedChapters]
  );

  const filteredChapters = useMemo(() => {
    if (selectedVol === 'all') return ENCYCLOPEDIA_CHAPTERS_META;
    return ENCYCLOPEDIA_CHAPTERS_META.filter((ch) => ch.vol === selectedVol);
  }, [selectedVol]);

  const chapterQuestionUids = useMemo(
    () => (chapter ? chapter.questions.map((q) => q.uid) : []),
    [chapter]
  );

  const chapterScoreStats = useMemo(() => {
    if (!chapter) return { answered: 0, correct: 0, total: currentMeta.questionCount };
    let answered = 0;
    let correct = 0;
    for (const q of chapter.questions) {
      const picked = progress.answers[q.uid];
      if (picked) {
        answered += 1;
        if (picked === q.answer) correct += 1;
      }
    }
    return { answered, correct, total: chapter.questions.length };
  }, [chapter, currentMeta.questionCount, progress.answers]);

  const totalAnsweredAllChapters = useMemo(
    () => Object.keys(progress.answers).length,
    [progress.answers]
  );

  const practiceBankUrl = useMemo(() => {
    if (currentMeta.practiceHref) return currentMeta.practiceHref;
    return buildBankPracticeRoute({
      part: currentMeta.targetPart,
      limit: currentMeta.recommendedLimit,
      mode: 'practice',
      filterMode: 'unseen',
      topic: currentMeta.canonicalTopic,
      domain: currentMeta.domain,
    });
  }, [currentMeta]);

  const handleJumpToChapter = useCallback(
    (chId: string, targetUid?: string | null) => {
      setIsMobileRailOpen(false);
      if (targetUid) {
        pendingScrollUidRef.current = targetUid;
      }
      if (chId === currentMeta.id && targetUid) {
        setIsWorkbenchExpanded(true);
        const el = document.getElementById(`enc-workbench-q-${targetUid}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (!targetUid) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      onSelectChapter(chId);
    },
    [currentMeta.id, onSelectChapter]
  );

  const handleScrollToAnchor = useCallback(
    (anchorId: string) => {
      if (readMode === 'steps' && microSteps.length > 0) {
        const stepIdx = microSteps.findIndex(
          (s) => s.anchorId === anchorId || s.html.includes(`id="${anchorId}"`)
        );
        if (stepIdx >= 0 && stepIdx !== safeStepIdx) {
          setActiveStepIdx(stepIdx);
          setTimeout(() => {
            const el = document.getElementById(anchorId);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 60);
          return;
        }
      }
      const el = document.getElementById(anchorId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [microSteps, readMode, safeStepIdx]
  );

  const toggleTranscriptReveal = useCallback((uid: string) => {
    setRevealedTranscripts((prev) => ({ ...prev, [uid]: !prev[uid] }));
  }, []);

  const isCurrentCompleted = completedSet.has(currentMeta.id);
  const topicLabelVi = TOPIC_LABELS_VI[currentMeta.canonicalTopic] || currentMeta.canonicalTopic;

  // Shared Question Card Renderer (used in both Micro-Step Interleaved Checkpoints & Full Workbench)
  const renderQuestionCard = (q: EncyclopediaQuestion, idPrefix: string) => {
    if (!chapter) return null;
    const picked = progress.answers[q.uid];
    const showResult = Boolean(picked) || revealAllExplanations;
    const isCorrect = picked === q.answer;
    const isTranscriptOpen = showResult || Boolean(revealedTranscripts[q.uid]);
    const isBlindActive = Boolean(q.blindOptions) && !isTranscriptOpen;

    const part2FullStream =
      q.audioMode === 'part2' && q.audioPrompt
        ? [
            q.audioPrompt,
            ...q.options
              .filter((o) => !o.disabled && o.speakText)
              .map((o) => `(${o.key}) ${o.speakText}`),
          ].join(' ... ')
        : '';

    const passageParts = q.passageHtml
      ? splitGraphicAndTranscript(q.passageHtml)
      : { graphicHtml: null, transcriptHtml: '' };

    const effectiveStemHtml =
      q.audioMode === 'part2' && !isTranscriptOpen
        ? maskPart2StemQuote(q.stemHtml)
        : q.stemHtml;

    return (
      <div
        key={`${idPrefix}-${q.uid}`}
        id={`${idPrefix}-${q.uid}`}
        onClick={handleProseClick}
        className="p-4 sm:p-6 space-y-4"
      >
        {/* 1. Real Exam Photograph (Part 1, Speaking Q3-Q4, Writing Q1-Q5) */}
        {q.imageUrl && (
          <figure className="rounded-xs border border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-950/60 p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="font-bold uppercase tracking-wider text-slate-800 dark:text-amber-400">
                Ảnh Đề Thi Thật · Quan Sát Trực Tiếp Khung Hình
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {showResult ? 'Đã mở ghi chú chi tiết' : 'Ẩn mô tả chữ để chống gợi ý trước'}
              </span>
            </div>
            <div className="overflow-hidden rounded-xs border border-slate-300 dark:border-slate-800 bg-slate-900 max-w-[540px]">
              <Image
                src={q.imageUrl}
                alt={`Ảnh thực hành ${chapter.badge} ${q.label}`}
                width={640}
                height={480}
                unoptimized
                className="w-full h-auto object-cover block"
              />
            </div>
            {showResult && q.sceneHintVi && (
              <figcaption className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-xs">
                <strong>Phân tích chi tiết bức ảnh:</strong> {q.sceneHintVi}
              </figcaption>
            )}
          </figure>
        )}

        {/* 2. Upfront Visual Graphic / Schedule Table (Part 3/4 Graphics & Speaking Q8-10) */}
        {q.audioMode === 'part34' ? (
          <>
            {passageParts.graphicHtml && (
              <div
                className="enc-prose enc-passage-box"
                dangerouslySetInnerHTML={{ __html: passageParts.graphicHtml }}
              />
            )}
          </>
        ) : (
          q.passageHtml && (
            <div
              className="enc-prose enc-passage-box"
              dangerouslySetInnerHTML={{ __html: q.passageHtml }}
            />
          )
        )}

        {/* 3. Audio-First ETS Player Bar (Part 1, Part 2, Part 3/4, Speaking Q8-Q10) */}
        {q.audioMode && (
          <div className="p-3 sm:p-3.5 rounded-xs border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 font-mono text-[11px] font-bold">
                <Headphones className="h-3 w-3" />
                <span>
                  {q.audioMode === 'part1'
                    ? `Part 1 · Giọng ${q.audioAccent || 'US'}`
                    : q.audioMode === 'part2'
                      ? `Part 2 · Giọng ${q.audioAccent || 'US'}`
                      : q.audioMode === 'speaking_q8_10'
                        ? q.playTwice
                          ? 'Speaking Q10 · Nghe 2 Lần'
                          : 'Speaking Q8–Q9 · Audio-Only'
                        : `Part 3–4 · Giọng ${q.audioAccent || 'US'}`}
                </span>
              </span>

              {q.audioMode === 'part34' && q.passageAudio && (
                <button
                  type="button"
                  onClick={() =>
                    handlePlaySentence(
                      q.passageAudio || '',
                      `Băng hội thoại ${q.label}`,
                      q.audioAccent
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white font-mono text-xs font-bold cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Nghe băng hội thoại / bài nói</span>
                </button>
              )}

              {q.audioMode === 'part2' && part2FullStream && (
                <button
                  type="button"
                  onClick={() =>
                    handlePlaySentence(
                      part2FullStream,
                      `Băng Part 2 ${q.label}`,
                      q.audioAccent
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white font-mono text-xs font-bold cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Nghe câu hỏi + 3 đáp án (A–C)</span>
                </button>
              )}

              {q.audioPrompt && (
                <button
                  type="button"
                  onClick={() =>
                    handlePlaySentence(
                      q.audioPrompt || '',
                      `Câu hỏi ${q.label}`,
                      q.audioAccent,
                      q.playTwice ? 2 : 1
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xs font-mono text-xs font-bold cursor-pointer ${
                    q.audioMode === 'part34' || q.audioMode === 'part2'
                      ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:border-slate-500'
                      : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>
                    {q.audioMode === 'part1'
                      ? 'Nghe băng đọc 4 đáp án (A–D)'
                      : q.audioMode === 'speaking_q8_10'
                        ? q.playTwice
                          ? 'Nghe câu hỏi tai nghe (2 lần)'
                          : 'Nghe câu hỏi từ tai nghe'
                        : 'Nghe riêng câu hỏi'}
                  </span>
                </button>
              )}

              {playingBanner && (
                <button
                  type="button"
                  onClick={handleStopAudio}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-xs border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-300 font-mono text-xs font-bold cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Dừng</span>
                </button>
              )}
            </div>

            {!showResult && (
              <button
                type="button"
                onClick={() => toggleTranscriptReveal(q.uid)}
                className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-slate-500 cursor-pointer"
              >
                {isTranscriptOpen ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Ẩn chữ để luyện nghe mù</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>Hiện chữ gợi ý (Transcript)</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Collapsible Transcript for Part 3/4 or Speaking Q8-Q10 Blind Prompt */}
        {q.audioMode === 'part34' && passageParts.transcriptHtml && isTranscriptOpen && (
          <div
            className="enc-prose enc-passage-box"
            dangerouslySetInnerHTML={{ __html: passageParts.transcriptHtml }}
          />
        )}

        {q.audioMode === 'speaking_q8_10' && q.blindPromptText && isTranscriptOpen && (
          <div className="px-3.5 py-2.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs text-slate-800 dark:text-slate-200">
            <strong>Lời câu hỏi từ tai nghe:</strong> &ldquo;{q.blindPromptText}&rdquo;
          </div>
        )}

        {/* 4. Question Stem */}
        <div className="flex items-start gap-3">
          <span className="font-mono text-xs font-extrabold tabular-nums px-2 py-1 rounded-xs bg-slate-900 text-white dark:bg-slate-800 dark:text-amber-400 shrink-0">
            Câu {q.num}
          </span>
          <div
            className="enc-prose flex-1 font-medium text-slate-900 dark:text-slate-100"
            dangerouslySetInnerHTML={{ __html: effectiveStemHtml }}
          />
        </div>

        {/* 5. Options Grid (with Blind Audio Mode & Per-Option 🔊 Speaker Button) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pl-0 sm:pl-14">
          {q.options.map((opt) => {
            if (opt.disabled) return null;
            const isThisPicked = picked === opt.key;
            const isThisAnswer = q.answer === opt.key;

            let cardStyle =
              'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-500 dark:hover:border-slate-500 text-slate-800 dark:text-slate-200';
            if (showResult) {
              if (isThisAnswer) {
                cardStyle =
                  'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200 font-semibold';
              } else if (isThisPicked && !isThisAnswer) {
                cardStyle =
                  'border-rose-600 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-200';
              } else {
                cardStyle =
                  'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400';
              }
            }

            return (
              <div
                key={opt.key}
                className={`min-h-[46px] rounded-xs border transition flex items-stretch ${cardStyle}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onRecordQuestionPick(
                      q.uid,
                      opt.key,
                      chapter.id,
                      chapter.questions.length,
                      chapterQuestionUids
                    )
                  }
                  className="flex-1 px-3.5 py-2.5 text-left text-sm flex items-start gap-2.5 cursor-pointer"
                >
                  <span className="font-mono text-xs font-extrabold shrink-0 mt-0.5">
                    ({opt.key})
                  </span>
                  {isBlindActive ? (
                    <span className="flex-1 leading-snug italic text-slate-500 dark:text-slate-400">
                      Phương án ({opt.key}) — bấm nút loa bên phải để nghe riêng hoặc chọn đáp án
                    </span>
                  ) : (
                    <span
                      className="flex-1 leading-snug"
                      dangerouslySetInnerHTML={{ __html: opt.html }}
                    />
                  )}
                  {showResult && isThisAnswer && (
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                </button>

                {opt.speakText && (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handlePlaySentence(
                        opt.speakText || '',
                        `${q.label} (${opt.key})`,
                        q.audioAccent
                      );
                    }}
                    title={`Nghe phát âm phương án (${opt.key})`}
                    aria-label={`Nghe phương án ${opt.key}`}
                    className="px-2.5 border-l border-slate-200 dark:border-slate-700/80 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* 6. Graded Explanation */}
        {showResult && q.expHtml && (
          <div
            className={`sm:ml-14 p-4 rounded-xs border text-sm ${
              picked
                ? isCorrect
                  ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800/80 dark:bg-emerald-950/30'
                  : 'border-rose-300 bg-rose-50/70 dark:border-rose-800/80 dark:bg-rose-950/30'
                : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60'
            }`}
          >
            <div className="font-mono text-xs font-bold uppercase mb-1.5 text-slate-800 dark:text-slate-200">
              {picked
                ? isCorrect
                  ? `Chính xác — Đáp án (${q.answer})`
                  : `Chưa khớp — Bạn chọn (${picked}) · Đáp án đúng (${q.answer})`
                : `Giải thích chi tiết — Đáp án (${q.answer})`}
            </div>
            <div
              className="enc-prose text-sm"
              dangerouslySetInnerHTML={{ __html: q.expHtml }}
            />
          </div>
        )}
      </div>
    );
  };

  // Shared Navigator Rail UI (used for Desktop Sticky Sidebar + Mobile Slide Drawer)
  const renderNavigatorContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xs overflow-hidden">
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            Đại Bách Khoa · 11 Tập
          </span>
          <span className="font-mono text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
            {completedSet.size}/{ENCYCLOPEDIA_CHAPTERS_META.length} chương
          </span>
        </div>

        {/* Full-Book Instant Search */}
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onCompositionStart={() => setIsComposing(true)}
            onCompositionEnd={(e) => {
              setIsComposing(false);
              setSearchQuery(e.currentTarget.value);
            }}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm trong 175.815 từ & 475 câu..."
            aria-label="Tìm kiếm toàn văn Đại Bách Khoa TOEIC"
            className="w-full pl-8 pr-7 py-1.5 text-base sm:text-xs rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-amber-400 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchMatches([]);
              }}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Volume Filter Pills (Tất cả, T1..T11) */}
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setSelectedVol('all')}
            className={`px-2 py-1 rounded-xs font-mono text-[10px] font-bold transition cursor-pointer ${
              selectedVol === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-400'
            }`}
          >
            Tất cả (47)
          </button>
          {ENCYCLOPEDIA_VOLUMES.map((v) => (
            <button
              key={v.vol}
              type="button"
              onClick={() => setSelectedVol(v.vol)}
              title={v.label}
              className={`px-2 py-1 rounded-xs font-mono text-[10px] font-bold transition cursor-pointer tabular-nums ${
                selectedVol === v.vol
                  ? 'bg-amber-600 text-white'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              T{v.vol}
            </button>
          ))}
        </div>
      </div>

      {/* Search Results Overlay OR 47-Chapter List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
        {searchQuery.trim().length >= 2 ? (
          <div className="p-2.5 space-y-1.5">
            <div className="font-mono text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 px-1">
              {isSearching
                ? 'Đang quét 47 chương...'
                : `Tìm thấy ${searchMatches.length} kết quả khớp`}
            </div>
            {!isSearching && searchMatches.length === 0 && (
              <p className="text-xs text-slate-500 px-1 py-3">
                Không tìm thấy cụm từ này trong 47 chương. Thử từ khóa ngắn hơn (ví dụ:{' '}
                <code className="font-mono">subjunctive</code>, <code className="font-mono">4/3/2</code>,{' '}
                <code className="font-mono">kin no phrase</code>).
              </p>
            )}
            {searchMatches.map((m, idx) => (
              <button
                key={`${m.chId}-${m.targetUid || idx}`}
                type="button"
                onClick={() => handleJumpToChapter(m.chId, m.targetUid)}
                className="w-full text-left p-2.5 rounded-xs border border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-amber-500/60 bg-slate-50/70 dark:bg-slate-950/50 transition cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="font-bold text-amber-700 dark:text-amber-400">{m.badge}</span>
                  {m.targetUid && (
                    <span className="px-1.5 py-0.5 rounded-xs bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                      Câu hỏi
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                  {m.title}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-snug">
                  {m.snippet}
                </div>
              </button>
            ))}
          </div>
        ) : (
          filteredChapters.map((ch, idx) => {
            const isActive = ch.id === currentMeta.id;
            const isDone = completedSet.has(ch.id);
            const prevVol = idx > 0 ? filteredChapters[idx - 1].vol : null;
            const showVolBanner = selectedVol === 'all' && ch.vol !== prevVol;
            const volObj = showVolBanner
              ? ENCYCLOPEDIA_VOLUMES.find((v) => v.vol === ch.vol)
              : undefined;

            return (
              <React.Fragment key={ch.id}>
                {volObj && (
                  <div className="px-3 py-2 bg-slate-100/90 dark:bg-slate-950 border-y border-slate-200 dark:border-slate-800">
                    <div className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-slate-800 dark:text-amber-400">
                      {volObj.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {volObj.subtitle}
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onMouseEnter={() => prefetchEncyclopediaChapterIdle(ch.id)}
                  onClick={() => handleJumpToChapter(ch.id)}
                  className={`w-full text-left px-3 py-2.5 transition flex items-start gap-2.5 cursor-pointer ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span
                    className={`mt-0.5 font-mono text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-xs shrink-0 ${
                      isActive
                        ? 'bg-white/15 text-white dark:bg-slate-950/15 dark:text-slate-950'
                        : isDone
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {isDone ? '✓' : ch.num}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold leading-snug line-clamp-2">
                      {ch.shortTitle}
                    </div>
                    <div
                      className={`mt-1 flex items-center gap-2 font-mono text-[10px] tabular-nums ${
                        isActive
                          ? 'text-slate-300 dark:text-slate-900/80'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span>{(ch.wordCount / 1000).toFixed(1)}k từ</span>
                      <span>·</span>
                      <span>{ch.questionCount} câu</span>
                      <span>·</span>
                      <span>Part {ch.targetPart}</span>
                    </div>
                  </div>
                </button>
              </React.Fragment>
            );
          })
        )}
      </div>

      {/* Quick Footer Switches in Sidebar */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 space-y-1.5">
        <button
          type="button"
          onClick={() => {
            setIsMobileRailOpen(false);
            onOpenWordFamilyStudio();
          }}
          className="w-full min-h-[38px] px-3 py-1.5 rounded-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span>Họ Từ FSRS · {ENCYCLOPEDIA_TOTAL_VOCAB_CARDS.toLocaleString('vi-VN')} Thẻ</span>
        </button>
        {onOpenSpeakingWritingStudio && (
          <button
            type="button"
            onClick={() => {
              setIsMobileRailOpen(false);
              onOpenSpeakingWritingStudio();
            }}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-mono text-[11px] font-bold flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <span>Studio Nói 4/3/2 &amp; Writing →</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="w-full">
      <style dangerouslySetInnerHTML={{ __html: ENCYCLOPEDIA_PROSE_CSS }} />

      {/* ── SLIM 1-LINE TELEMETRY & ACTIVE AUDIO STRIP (Zero duplicate Studio buttons) ── */}
      <div className="mb-3.5 px-3.5 py-2 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
          <span>
            <span className="text-slate-500 dark:text-slate-400">Ấn bản: </span>
            <strong className="text-slate-900 dark:text-white">
              11 Tập · 47 Chương · {ENCYCLOPEDIA_TOTAL_WORDS.toLocaleString('vi-VN')} từ
            </strong>
          </span>
          <span>
            <span className="text-slate-500 dark:text-slate-400">Đã xong: </span>
            <strong className="text-emerald-700 dark:text-emerald-400">{completedSet.size}/47 chương</strong>
          </span>
          <span>
            <span className="text-slate-500 dark:text-slate-400">Đã giải: </span>
            <strong className="text-amber-700 dark:text-amber-400">
              {totalAnsweredAllChapters}/{ENCYCLOPEDIA_TOTAL_QUESTIONS} câu
            </strong>
          </span>
          {playingBanner && (
            <button
              type="button"
              onClick={handleStopAudio}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xs bg-amber-100 dark:bg-amber-950/70 border border-amber-400 text-amber-900 dark:text-amber-200 text-[11px] font-bold cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span className="max-w-[200px] truncate">{playingBanner}</span>
              <Square className="h-2.5 w-2.5 fill-current ml-0.5" />
            </button>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xs border font-mono text-[11px] font-semibold ${
            syncBadge === 'synced'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
              : syncBadge === 'syncing'
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          <Cloud className="h-3.5 w-3.5" />
          <span>
            {syncBadge === 'synced'
              ? 'Đã đồng bộ Cloud'
              : syncBadge === 'syncing'
                ? 'Đang lưu Cloud...'
                : 'Lưu tức thì trên máy'}
          </span>
        </span>
      </div>

      {/* ── 2-COLUMN DESKTOP WORKSPACE ── */}
      <div className="flex items-start gap-6">
        {/* Left Desktop Sticky Navigator */}
        <aside className="hidden lg:block w-72 xl:w-80 shrink-0 sticky top-16 h-[calc(100svh-5rem)]">
          {renderNavigatorContent()}
        </aside>

        {/* Right Chapter Content & Interactive Workbench */}
        <div className="flex-1 min-w-0 space-y-6">
          {isLoading ? (
            <div className="p-8 sm:p-12 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded-xs animate-pulse" />
              <div className="h-7 w-3/4 bg-slate-200 dark:bg-slate-800 rounded-xs animate-pulse" />
              <div className="space-y-2.5 pt-4">
                <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/80 rounded-xs animate-pulse" />
                <div className="h-3.5 w-11/12 bg-slate-100 dark:bg-slate-800/80 rounded-xs animate-pulse" />
                <div className="h-3.5 w-4/5 bg-slate-100 dark:bg-slate-800/80 rounded-xs animate-pulse" />
              </div>
            </div>
          ) : loadError || !chapter ? (
            <div className="p-6 rounded-xs border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 space-y-3">
              <div className="font-mono text-xs font-bold uppercase">
                Lỗi tải chương {currentMeta.badge}
              </div>
              <p className="text-sm">{loadError || 'Không tìm thấy nội dung chương.'}</p>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="px-3.5 py-2 min-h-[40px] rounded-xs bg-slate-900 text-white font-mono text-xs font-bold cursor-pointer"
              >
                Tải lại chương này
              </button>
            </div>
          ) : (
            <>
              {/* 1. CHAPTER DOSSIER HEADER & MICRO-STEPPER BAR */}
              <article className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-clip">
                <div className="p-5 sm:p-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className="px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold">
                        {chapter.badge}
                      </span>
                      <span className="px-2 py-0.5 rounded-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold tabular-nums">
                        {microSteps.length} chặng ngắn · {chapter.questions.length} câu thực hành
                      </span>
                      <span className="px-2 py-0.5 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 font-semibold">
                        Part {currentMeta.targetPart} · {topicLabelVi}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Reading Mode Switch: Bite-Sized Micro-Stepper vs Full Scroll */}
                      {microSteps.length > 1 && (
                        <div className="inline-flex rounded-xs border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 font-mono text-[11px]">
                          <button
                            type="button"
                            onClick={() => setReadMode('steps')}
                            className={`px-2.5 py-1 rounded-xs font-bold cursor-pointer transition ${
                              readMode === 'steps'
                                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            Học từng chặng ({safeStepIdx + 1}/{microSteps.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => { setReadMode('full'); setIsWorkbenchExpanded(true); }}
                            className={`px-2.5 py-1 rounded-xs font-bold cursor-pointer transition flex items-center gap-1 ${
                              readMode === 'full'
                                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            <FileText className="h-3 w-3" />
                            <span>Toàn văn</span>
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => onToggleChapterCompleted(chapter.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xs border font-mono text-xs font-bold transition cursor-pointer ${
                          isCurrentCompleted
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{isCurrentCompleted ? 'Đã hoàn thành' : 'Đánh dấu xong'}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {chapter.volTitle}
                    </div>
                    <h2 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.42]">
                      {chapter.fullTitle.replace(/`/g, '')}
                    </h2>

                  </div>

                  {/* Quick jump banner for Vol 2 & Vol 8 & Ch46-47 Vocabulary / Word-Family / C1 Chunks */}
                  {(chapter.vol === 8 ||
                    chapter.vol === 2 ||
                    chapter.id === 'ch46' ||
                    chapter.id === 'ch47') && (
                    <div className="p-3 rounded-xs border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="text-xs text-slate-800 dark:text-amber-100">
                        <strong>Ôn ngắt quãng FSRS-lite &amp; Nghe điền từ (Audio Cloze):</strong>{' '}
                        Toàn bộ Họ Từ A–Z và 160 cụm Nói–Viết C1 đã tích hợp lượt ôn 10 thẻ/ngày kèm phát âm câu ví dụ.
                      </div>
                      <button
                        type="button"
                        onClick={onOpenWordFamilyStudio}
                        className="shrink-0 px-3 py-1.5 min-h-[38px] rounded-xs bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 font-mono text-xs font-bold cursor-pointer"
                      >
                        Luyện 10 thẻ hôm nay →
                      </button>
                    </div>
                  )}

                  {/* Quick jump banner for Vol 9, 10, 11 Speaking & Writing Studio */}
                  {chapter.vol >= 9 && onOpenSpeakingWritingStudio && (
                    <div className="p-3 rounded-xs border border-rose-300 dark:border-rose-800/80 bg-rose-50/80 dark:bg-rose-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="text-xs text-slate-800 dark:text-rose-100">
                        <strong>Phòng thực hành Nói tự đo WPM, Tả Tranh 30s có Ảnh Thật &amp; Khung Writing 4 Đoạn:</strong>{' '}
                        Thu âm trực tiếp tự đếm tốc độ âm tiết (không cần nhập tay số từ) và tả tranh trên lưới 5 vùng.
                      </div>
                      <button
                        type="button"
                        onClick={onOpenSpeakingWritingStudio}
                        className="shrink-0 px-3 py-1.5 min-h-[38px] rounded-xs bg-rose-800 text-white font-mono text-xs font-bold cursor-pointer"
                      >
                        Mở Phòng Nói &amp; Writing →
                      </button>
                    </div>
                  )}

                  {/* Micro-Step Progress Rail OR Full TOC */}
                  {readMode === 'steps' && microSteps.length > 1 ? (
                    <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="font-bold uppercase text-slate-700 dark:text-slate-300">
                          Chặng {safeStepIdx + 1}/{microSteps.length}: {currentStep?.title}
                        </span>
                        <span className="text-amber-700 dark:text-amber-400 font-bold tabular-nums">
                          ~{currentStep?.estMinutes || 2} phút đọc · Kèm bài tập áp dụng ngay
                        </span>
                      </div>
                      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {microSteps.map((st) => {
                          const active = st.index === safeStepIdx;
                          return (
                            <button
                              key={st.anchorId}
                              type="button"
                              onClick={() => setActiveStepIdx(st.index)}
                              className={`px-2.5 py-1.5 rounded-xs border font-mono text-xs leading-[1.45] shrink-0 whitespace-nowrap transition cursor-pointer text-left max-w-[240px] truncate ${
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950 font-bold'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                              }`}
                              title={st.title}
                            >
                              {st.index + 1}. {st.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    chapter.toc.length > 0 && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-2">
                          <ListTree className="h-3.5 w-3.5" />
                          <span>Mục lục nhanh trong chương ({chapter.toc.length} mục)</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                          {chapter.toc
                            .filter((item) => item.level <= 3)
                            .map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleScrollToAnchor(item.id)}
                                className="text-left px-2.5 py-1 rounded-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-amber-500 text-xs text-slate-700 dark:text-slate-300 transition cursor-pointer"
                              >
                                {item.title}
                              </button>
                            ))}
                        </div>
                      </div>
                    )
                  )}
                </div>

                {/* 2. VIVID THEORY PROSE (Micro-Step Card OR Full Chapter) */}
                <div ref={theoryContainerRef} onClick={handleProseClick} className="p-5 sm:p-8">
                  <div
                    className="enc-prose"
                    dangerouslySetInnerHTML={{
                      __html:
                        readMode === 'steps' && currentStep
                          ? currentStep.html
                          : chapter.theoryHtml,
                    }}
                  />
                </div>

                {/* 2B. INTERLEAVED MICRO-CHECKPOINT + STEP NAVIGATION (In Micro-Stepper Mode) */}
                {readMode === 'steps' && microSteps.length > 1 && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                    {questionsForCurrentStep.length > 0 && (
                      <div className="border-b border-slate-200 dark:border-slate-800">
                        <div className="px-5 py-3 bg-amber-50/90 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/70 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-extrabold uppercase text-amber-900 dark:text-amber-300">
                            Thực hành xen kẽ ngay sau Chặng {safeStepIdx + 1} ({questionsForCurrentStep.length} câu kiểm chứng phản xạ)
                          </span>
                          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            Học tới đâu khóa kiến thức tới đó — chống đọc thụ động
                          </span>
                        </div>
                        <div className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900">
                          {questionsForCurrentStep.map((q) => renderQuestionCard(q, 'enc-step-q'))}
                        </div>
                      </div>
                    )}

                    <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        disabled={safeStepIdx === 0}
                        onClick={() => {
                          setActiveStepIdx((i) => Math.max(0, i - 1));
                          theoryContainerRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                        <span>Chặng trước</span>
                      </button>

                      <span className="font-mono text-xs font-bold tabular-nums text-slate-600 dark:text-slate-400">
                        Chặng {safeStepIdx + 1} / {microSteps.length}
                      </span>

                      {safeStepIdx + 1 < microSteps.length ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveStepIdx((i) => Math.min(microSteps.length - 1, i + 1));
                            theoryContainerRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950 text-white font-mono text-xs font-extrabold cursor-pointer"
                        >
                          <span>Sang Chặng {safeStepIdx + 2}</span>
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsWorkbenchExpanded(true);
                            setTimeout(() => {
                              const wb = document.getElementById('enc-full-workbench');
                              if (wb) wb.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 60);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-xs bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-xs font-extrabold cursor-pointer"
                        >
                          <span>Đã hết chặng — Xem trọn bộ {chapter.questions.length} câu</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>

              {/* 3. INTERACTIVE GRADED PRACTICE WORKBENCH (Collapsible in Micro-Stepper Mode to eliminate double question rendering) */}
              {chapter.questions.length > 0 && (
                <section
                  id="enc-full-workbench"
                  aria-label="Bài tập thực hành chấm điểm trực tiếp"
                  className="rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
                >
                  <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        Phòng thực hành bấm giờ trọn bộ chương · Ảnh thật &amp; Audio
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsWorkbenchExpanded((v) => !v)}
                        aria-expanded={readMode === 'full' || isWorkbenchExpanded}
                        className="text-left group inline-flex items-center gap-2 cursor-pointer"
                      >
                        <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-[1.42] group-hover:underline">
                          {chapter.practiceTitle || `Trọn Bộ Bài Tập ${chapter.badge}`} ({chapter.questions.length} câu)
                        </h3>
                        {readMode === 'steps' && (
                          <span className="px-2 py-0.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            {isWorkbenchExpanded ? 'Thu gọn ▴' : 'Mở trọn bộ ▾'}
                          </span>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1.5 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold tabular-nums">
                        Đã làm {chapterScoreStats.answered}/{chapterScoreStats.total} · Đúng{' '}
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {chapterScoreStats.correct}
                        </span>
                      </span>

                      <div className="inline-flex items-center rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs">
                        <span className="px-2.5 py-1.5 font-bold tabular-nums flex items-center gap-1 text-slate-800 dark:text-slate-200">
                          <Timer className="h-3.5 w-3.5 text-amber-600" />
                          {formatSeconds(timerRemaining)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsTimerRunning((v) => !v)}
                          aria-label={isTimerRunning ? 'Tạm dừng đồng hồ' : 'Bắt đầu bấm giờ'}
                          className="px-2 py-1.5 border-l border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {isTimerRunning ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsTimerRunning(false);
                            setTimerRemaining(chapter.timerSec || 300);
                          }}
                          aria-label="Đặt lại đồng hồ"
                          className="px-2 py-1.5 border-l border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setRevealAllExplanations((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {revealAllExplanations ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Ẩn giải thích</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Xem đáp án</span>
                          </>
                        )}
                      </button>

                      {chapterScoreStats.answered > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirmReset) {
                              setConfirmReset(true);
                              return;
                            }
                            onResetChapterAnswers(chapterQuestionUids);
                            setConfirmReset(false);
                          }}
                          className={`px-2.5 py-1.5 min-h-[36px] rounded-xs border font-mono text-xs font-bold cursor-pointer ${
                            confirmReset
                              ? 'border-rose-600 bg-rose-600 text-white'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {confirmReset ? 'Xác nhận xóa bài làm?' : 'Làm lại'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className="enc-accordion-panel"
                    data-open={readMode === 'full' || isWorkbenchExpanded ? 'true' : 'false'}
                    aria-hidden={readMode !== 'full' && !isWorkbenchExpanded}
                    inert={readMode !== 'full' && !isWorkbenchExpanded}
                  >
                    <div className="enc-accordion-inner divide-y divide-slate-200 dark:divide-slate-800">
                      {chapter.questions.map((q) => renderQuestionCard(q, 'enc-workbench-q'))}
                    </div>
                  </div>
                </section>
              )}

              {/* 4. LIVE 1-CLICK BRIDGE TO LINGOPRO'S AUTHENTIC BANK / S&W STUDIO */}
              {(() => {
                const isCustomBridge = Boolean(currentMeta.practiceHref);
                const isWritingBridge = Boolean(currentMeta.practiceHref?.includes('swTab=writing'));
                const isSpeakingBridge = Boolean(currentMeta.practiceHref?.includes('/toeic/speaking'));
                return (
                  <section
                    aria-label="Cầu nối kho đề thực chiến LingoPro"
                    className="p-5 sm:p-6 rounded-xs border-2 border-slate-900 dark:border-amber-500/80 bg-white dark:bg-slate-900 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        {isWritingBridge
                          ? 'Cầu Nối Studio Viết TOEIC Writing Q1–Q8 (Thang 0–200)'
                          : isSpeakingBridge
                            ? 'Cầu Nối Phòng Thi Nói TOEIC Speaking 11 Câu (Thang 0–200)'
                            : isCustomBridge
                              ? 'Cầu Nối Phòng Luyện Nói & Viết S&W Thực Chiến'
                              : 'Cầu Nối Kho Đề Thực Chiến 39.930 Câu Có Audio & Bấm Giờ'}
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        {isWritingBridge
                          ? `Áp dụng ngay ${chapter.badge} (${currentMeta.shortTitle}) vào Studio Writing Q1–Q8`
                          : isSpeakingBridge
                            ? `Áp dụng ngay ${chapter.badge} (${currentMeta.shortTitle}) vào Phòng Thi Speaking 11 Câu`
                            : isCustomBridge
                              ? `Thực hành ngay ${chapter.badge} (${currentMeta.shortTitle}) tại Phòng Luyện S&W`
                              : `Chuyển từ lý thuyết ${chapter.badge} (${currentMeta.shortTitle}) sang đề thật: Part ${currentMeta.targetPart} (${topicLabelVi})`}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                        {isWritingBridge
                          ? 'Thực hành viết câu, phản hồi email và bài luận theo khung chấm điểm ETS ngay trên LingoPro.'
                          : isSpeakingBridge
                            ? 'Thực hành đủ 11 câu Speaking theo đúng bấm giờ chuẩn bị/trả lời của ETS kèm ảnh thật và câu mẫu.'
                            : isCustomBridge
                              ? 'Chuyển thẳng từ lý thuyết sang bài tập thực hành có phản hồi và theo dõi tiến độ hằng ngày.'
                              : (
                                <>
                                  Hệ thống tự động lọc đúng các câu chưa làm thuộc chuyên đề{' '}
                                  <strong>{topicLabelVi}</strong> trong ngân hàng đề LingoPro để bạn kiểm chứng
                                  phản xạ ngay lập tức.
                                </>
                              )}
                      </p>
                    </div>

                    <Link
                      href={practiceBankUrl}
                      className="shrink-0 min-h-[44px] px-4 py-2.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center gap-2 transition whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                      <span>
                        {isWritingBridge
                          ? 'Mở Studio Writing Q1–Q8 →'
                          : isSpeakingBridge
                            ? 'Mở Phòng Thi Speaking 11 Câu →'
                            : isCustomBridge
                              ? 'Mở Studio Luyện Nói & Viết →'
                              : `Luyện ngay ${currentMeta.recommendedLimit} câu Part ${currentMeta.targetPart}`}
                      </span>
                    </Link>
                  </section>
                );
              })()}

              {/* 5. PREV / NEXT CHAPTER NAVIGATION FOOTER */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {prevMeta ? (
                  <button
                    type="button"
                    onMouseEnter={() => prefetchEncyclopediaChapterIdle(prevMeta.id)}
                    onClick={() => handleJumpToChapter(prevMeta.id)}
                    className="p-4 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-600 text-left transition cursor-pointer flex items-center gap-3"
                  >
                    <ArrowLeft className="h-4 w-4 text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase text-slate-500">
                        Chương trước · {prevMeta.badge}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {prevMeta.shortTitle}
                      </div>
                    </div>
                  </button>
                ) : (
                  <div />
                )}

                {nextMeta ? (
                  <button
                    type="button"
                    onMouseEnter={() => prefetchEncyclopediaChapterIdle(nextMeta.id)}
                    onClick={() => handleJumpToChapter(nextMeta.id)}
                    className="p-4 rounded-xs border border-slate-900 dark:border-amber-500/70 bg-slate-900 dark:bg-slate-900 hover:bg-slate-800 text-white text-right transition cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] uppercase text-amber-300">
                        Chương tiếp theo · {nextMeta.badge}
                      </div>
                      <div className="text-xs sm:text-sm font-bold truncate">
                        {nextMeta.shortTitle}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-amber-400 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenWordFamilyStudio}
                    className="p-4 rounded-xs border border-amber-500 bg-amber-500 hover:bg-amber-400 text-slate-950 text-right transition cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] uppercase font-bold">
                        Hoàn tất 47 chương 4 kỹ năng
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold truncate">
                        Sang Phòng Học Họ Từ &amp; Cụm C1 · 1.294 Thẻ SRS
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── MOBILE STICKY BOTTOM BAR ── */}
      <div className="lg:hidden sticky bottom-0 z-40 mt-6 -mx-4 px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs shadow-lg">
        <div className="flex items-center gap-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setIsMobileRailOpen(true)}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Menu className="h-4 w-4" />
            <span>47 Chương ({completedSet.size})</span>
          </button>
          <button
            type="button"
            onClick={onOpenWordFamilyStudio}
            className="flex-1 min-h-[42px] px-3 py-2 rounded-xs bg-amber-500 text-slate-950 font-mono text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Ôn Thẻ SRS</span>
          </button>
        </div>
      </div>

      {/* ── MOBILE SLIDE-OVER CHAPTER & SEARCH DRAWER ── */}
      {isMobileRailOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mục lục 11 tập, 47 chương"
          className="lg:hidden fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setIsMobileRailOpen(false)}
          />
          <div className="relative z-10 w-[88vw] max-w-sm h-[100svh] bg-white dark:bg-slate-900 shadow-2xl flex flex-col">
            <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-mono text-xs font-extrabold uppercase">
                Mục Lục 11 Tập · 47 Chương
              </span>
              <button
                type="button"
                onClick={() => setIsMobileRailOpen(false)}
                aria-label="Đóng mục lục"
                className="p-1.5 rounded-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderNavigatorContent()}</div>
          </div>
        </div>
      )}
    </div>
  );
}
