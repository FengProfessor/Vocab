'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  BookCheck,
  Gauge,
  Headphones,
  Layers,
  Play,
  Search,
  Volume2,
} from 'lucide-react';
import {
  FOUR_ACCENT_SLA_DRILLS,
  JAPANESE_SLA_4_STAGE_LOOP,
  computeHiroMaedaThreeTry,
} from '@/lib/toeic-sla-methodology';
import {
  ETS_13_BUSINESS_DOMAINS,
  buildBankPracticeRoute,
  type ToeicBusinessDomain,
} from '@/lib/toeic-practice-types';

export interface ToeicInternationalMethodologyPanelProps {
  onSelectLesson?: (lessonId: string) => void;
  defaultTab?: 'three_try' | 'sla_loop' | 'four_accents';
  compact?: boolean;
  className?: string;
}

export function ToeicInternationalMethodologyPanel({
  onSelectLesson,
  defaultTab = 'three_try',
  compact = false,
  className = '',
}: ToeicInternationalMethodologyPanelProps) {
  const [activeTab, setActiveTab] = useState<'three_try' | 'sla_loop' | 'four_accents'>(defaultTab);
  const [totalQuestions, setTotalQuestions] = useState<number>(100);
  const [timedCorrect, setTimedCorrect] = useState<number>(74);
  const [untimedCorrect, setUntimedCorrect] = useState<number>(89);
  const [accentDomainFilter, setAccentDomainFilter] = useState<'all' | ToeicBusinessDomain>('all');
  const [accentSearch, setAccentSearch] = useState<string>('');

  const diagnostic = useMemo(() => {
    return computeHiroMaedaThreeTry(totalQuestions, timedCorrect, Math.max(timedCorrect, untimedCorrect));
  }, [totalQuestions, timedCorrect, untimedCorrect]);

  const filteredDrills = useMemo(() => {
    return FOUR_ACCENT_SLA_DRILLS.filter((d) => {
      if (accentDomainFilter !== 'all' && d.etsDomain !== accentDomainFilter) return false;
      if (accentSearch.trim()) {
        const q = accentSearch.toLowerCase().trim();
        return (
          d.phrase.toLowerCase().includes(q) ||
          d.acousticTrapVi.toLowerCase().includes(q) ||
          d.overlappingCueVi.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [accentDomainFilter, accentSearch]);

  const isFoundationScore =
    totalQuestions > 0 && untimedCorrect / totalQuestions < 0.5;

  const prescribedDrillUrl = isFoundationScore
    ? '/toeic/placement'
    : diagnostic.primaryBottleneck === 'speed'
    ? buildBankPracticeRoute({ part: 5, limit: 30, mode: 'real', filterMode: 'unseen', topic: 'pos-word-form' })
    : diagnostic.primaryBottleneck === 'knowledge'
    ? buildBankPracticeRoute({ part: 5, limit: 20, mode: 'practice', filterMode: 'unseen', topic: 'executive-collocations' })
    : buildBankPracticeRoute({ part: 7, limit: 15, mode: 'real', filterMode: 'unseen', topic: 'p7-triple-passage' });

  const prescribedLessonId = isFoundationScore
    ? 'toeic-grammar-00-svo-foundation'
    : diagnostic.primaryBottleneck === 'speed'
    ? 'toeic-grammar-12-speed-elimination-matrix'
    : diagnostic.primaryBottleneck === 'knowledge'
    ? 'toeic-grammar-10-executive-collocations-idioms'
    : 'toeic-reading-08-triple-passage-triangulation';

  return (
    <section
      aria-label="Chuẩn sư phạm quốc tế và chẩn đoán 3-Try"
      className={`rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs ${className}`}
    >
      <div className="border-b border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold">
              Chuẩn Sư Phạm Lai Quốc Tế v2.1
            </span>
            <span>ETS Fairness · Hiro Maeda 3-Try · Kin no Phrase 4 Tầng · SLA 4 Giọng</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Bàn Điều Khiển Chẩn Đoán Tốc Độ vs Kiến Thức & Phản Xạ Ngữ Âm Quốc Tế
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Công cụ phương pháp quốc tế"
          className="flex p-0.5 rounded-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1 font-mono text-xs shrink-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'three_try'}
            onClick={() => setActiveTab('three_try')}
            className={`px-2.5 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'three_try'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            <span>Chẩn Đoán 3-Try</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sla_loop'}
            onClick={() => setActiveTab('sla_loop')}
            className={`px-2.5 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'sla_loop'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" />
            <span>Chu Trình SLA 4 Bước</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'four_accents'}
            onClick={() => setActiveTab('four_accents')}
            className={`px-2.5 py-1.5 rounded-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'four_accents'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Headphones className="h-3.5 w-3.5 shrink-0" />
            <span>4 Giọng Anh-Mỹ-Úc-CA (20)</span>
          </button>
        </div>
      </div>

      {activeTab === 'three_try' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  Nhập mốc làm bài thực tế
                  <span className="px-1.5 py-0.5 rounded-xs bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold normal-case">
                    Mẫu minh họa
                  </span>
                </span>
                <div className="inline-flex rounded-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setTotalQuestions(100);
                      setTimedCorrect(Math.min(100, timedCorrect));
                      setUntimedCorrect(Math.min(100, Math.max(timedCorrect, untimedCorrect)));
                    }}
                    className={`px-2 py-0.5 rounded-xs cursor-pointer ${
                      totalQuestions === 100
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    100 câu RC
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTotalQuestions(200);
                      setTimedCorrect(148);
                      setUntimedCorrect(176);
                    }}
                    className={`px-2 py-0.5 rounded-xs cursor-pointer ${
                      totalQuestions === 200
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    200 câu Full
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1">
                    <label htmlFor="try1-timed" className="font-semibold text-slate-700 dark:text-slate-300">
                      Try 1 — Số câu đúng khi bấm giờ chuẩn:
                    </label>
                    <strong className="tabular-nums text-slate-900 dark:text-white">
                      {diagnostic.timedScore}/{diagnostic.totalQuestions}
                    </strong>
                  </div>
                  <input
                    id="try1-timed"
                    type="range"
                    min={10}
                    max={totalQuestions}
                    value={timedCorrect}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTimedCorrect(v);
                      if (untimedCorrect < v) setUntimedCorrect(v);
                    }}
                    className="w-full accent-slate-900 dark:accent-white cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1">
                    <label htmlFor="try2-untimed" className="font-semibold text-slate-700 dark:text-slate-300">
                      Try 2 — Số câu đúng khi làm tiếp không bấm giờ (không từ điển):
                    </label>
                    <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
                      {diagnostic.untimedScore}/{diagnostic.totalQuestions}
                    </strong>
                  </div>
                  <input
                    id="try2-untimed"
                    type="range"
                    min={timedCorrect}
                    max={totalQuestions}
                    value={Math.max(timedCorrect, untimedCorrect)}
                    onChange={(e) => setUntimedCorrect(Number(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2 text-center font-mono">
                <div className="px-2">
                  <span className="text-[10px] uppercase text-slate-500 block">Hụt do tốc độ</span>
                  <strong className="text-sm tabular-nums text-amber-600 dark:text-amber-400">
                    +{diagnostic.speedDeficit} câu ({diagnostic.speedRatioPct}%)
                  </strong>
                </div>
                <div className="px-2">
                  <span className="text-[10px] uppercase text-slate-500 block">Hổng kiến thức</span>
                  <strong className="text-sm tabular-nums text-rose-600 dark:text-rose-400">
                    {diagnostic.knowledgeDeficit} câu ({diagnostic.knowledgeRatioPct}%)
                  </strong>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-sm border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-xs bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                    Phác đồ Hiro Maeda 3-Try
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {diagnostic.prescriptionTitleVi}
                  </h3>
                </div>

                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {diagnostic.prescriptionActionsVi.map((act, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{act}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={prescribedDrillUrl}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 font-mono text-xs font-bold transition-colors"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Chạy bài luyện khắc phục ngay</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>

                {onSelectLesson ? (
                  <button
                    type="button"
                    onClick={() => onSelectLesson(prescribedLessonId)}
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <BookCheck className="h-3.5 w-3.5" />
                    <span>Mở chương lý thuyết trọng tâm</span>
                  </button>
                ) : (
                  <Link
                    href={`/toeic/learn`}
                    className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <BookCheck className="h-3.5 w-3.5" />
                    <span>Mở giáo trình 47 chương</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'sla_loop' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {JAPANESE_SLA_4_STAGE_LOOP.map((stage) => (
              <div
                key={stage.step}
                className="rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                    Bước 0{stage.step} · {stage.targetSkill}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500 truncate">
                    {stage.methodRef}
                  </span>
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {stage.titleEn}
                </h3>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {stage.titleVi}
                </p>
                {!compact && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {stage.protocolVi}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-sm border border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-slate-500" />
              <span>Chuẩn biên tập 8 mô-đun: CEFR Can-Do · Tải nhận thức &lt;= 4 khối · Hộp giao thoa Việt–Anh · Sổ Paraphrase 3 cột · Blind Key Check</span>
            </span>
          </div>
        </div>
      )}

      {activeTab === 'four_accents' && (
        <div className="p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={accentDomainFilter}
                onChange={(e) => setAccentDomainFilter(e.target.value as 'all' | ToeicBusinessDomain)}
                aria-label="Lọc theo lĩnh vực ETS"
                className="rounded-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
              >
                <option value="all">Tất cả 13 lĩnh vực ETS ({FOUR_ACCENT_SLA_DRILLS.length} cụm)</option>
                {ETS_13_BUSINESS_DOMAINS.map((dom) => (
                  <option key={dom.slug} value={dom.slug}>
                    {dom.labelVi} ({dom.labelEn})
                  </option>
                ))}
              </select>

              <Link
                href={buildBankPracticeRoute({
                  part: 2,
                  limit: 15,
                  mode: 'practice',
                  filterMode: 'unseen',
                  topic: 'multi-accent-phonetics',
                })}
                className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1.5 font-mono text-xs font-bold"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Luyện nghe 4 giọng thực chiến</span>
              </Link>
            </div>

            <div className="relative w-full sm:w-60">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={accentSearch}
                onChange={(e) => setAccentSearch(e.target.value)}
                placeholder="Tìm từ bẫy âm (schedule, lift...)"
                className="w-full rounded-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto rounded-sm border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredDrills.map((item) => (
              <div key={item.id} className="p-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-mono text-xs sm:text-sm text-slate-900 dark:text-white">
                    {item.phrase}
                  </strong>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="px-1.5 py-0.5 rounded-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      US: {item.usIpa}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-xs bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      UK/AU: {item.ukAuIpa}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-rose-700 dark:text-rose-400">Bẫy âm học:</span> {item.acousticTrapVi}
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Overlapping: {item.overlappingCueVi}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
