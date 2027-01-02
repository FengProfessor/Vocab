'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Clock,
  Headphones,
  Play,
} from 'lucide-react';
import { ToeicInternationalMethodologyPanel } from '@/components/toeic/learn/ToeicInternationalMethodologyPanel';
import {
  ETS_13_BUSINESS_DOMAINS,
  TOEIC_SCORE_BAND_ROADMAP,
  TOEIC_TOPIC_CATALOG,
  buildBankPracticeRoute,
  buildToeicExamRoute,
  buildToeicLearnRoute,
  type ToeicScoreBandCode,
  type ToeicTopicClusterGroup,
} from '@/lib/toeic-practice-types';

export interface ToeicScoreBandRoadmapViewProps {
  selectedBand: ToeicScoreBandCode | '350';
  onSelectBand: (band: ToeicScoreBandCode) => void;
}

const BAND_350_FALLBACK_PLAN = {
  band: '350' as ToeicScoreBandCode,
  cefrRef: 'A1–A2 (Mất gốc)',
  kinTierLabel: 'Cốt lõi S-V-O & 300 từ vựng văn phòng cơ bản',
  titleVi: 'Lấy Lại Gốc Ngữ Âm, Câu Đơn S-V-O & Phản Xạ Part 1–2',
  targetRawSpec: 'Đúng 35–45/100 L + 30–40/100 R · Không áp lực thời gian',
  focusSummaryVi:
    'Tập trung xây lại nền móng tiếng Anh công sở: nhận diện cấu trúc câu đơn S-V-O, thì cơ bản, nối âm/giảm âm trong Part 1–2 và đọc hiểu thông báo ngắn Part 7.',
  coreLessons: [
    { id: 'toeic-grammar-00-svo-foundation', code: 'G00', label: 'Nền tảng câu đơn S-V-O & Từ loại cốt lõi' },
    { id: 'toeic-listening-00-phonetics-linking-starter', code: 'L00', label: 'Ngữ âm, nối âm & bắt từ khóa Part 1–2' },
  ],
  drillPart: 5,
  drillLimit: 15,
  drillTopic: 'pos-word-form',
  recommendedTestId: 'ets-2026-01',
  recommendedTestLabel: 'Làm thử 15 câu Part 5 trước khi thi 200 câu',
};

export function ToeicScoreBandRoadmapView({
  selectedBand,
  onSelectBand,
}: ToeicScoreBandRoadmapViewProps) {
  const has350InCatalog = useMemo(
    () => TOEIC_SCORE_BAND_ROADMAP.some((b) => String(b.band) === '350'),
    []
  );

  const roadmapBands = useMemo(() => {
    if (has350InCatalog) return TOEIC_SCORE_BAND_ROADMAP;
    return [BAND_350_FALLBACK_PLAN as (typeof TOEIC_SCORE_BAND_ROADMAP)[number], ...TOEIC_SCORE_BAND_ROADMAP];
  }, [has350InCatalog]);

  const activeBandPlan = useMemo(() => {
    return (
      roadmapBands.find((b) => String(b.band) === String(selectedBand)) ||
      roadmapBands.find((b) => String(b.band) === '450') ||
      roadmapBands[0]
    );
  }, [roadmapBands, selectedBand]);

  return (
    <div className="space-y-5 min-w-0">
      {/* Unified Single-Source-of-Truth Bridge to the 4-Stage 47-Chapter Expedition Map */}
      <section className="rounded-sm border border-slate-900 dark:border-amber-500/80 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Lộ Trình Chính Thức 0–990 · Từ Mất Gốc Đến Nâng Cao (L&amp;R &amp; 4 Kỹ Năng)
          </div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-[1.42]">
            Bản Đồ Học TOEIC Theo Mục Tiêu (Chặng 0 → Chặng 4 · 47 Chương · 1.294 Thẻ FSRS)
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Theo dõi trực tiếp phần trăm từng chặng, chọn chế độ Chỉ L&amp;R hoặc 4 Kỹ năng, và bật Khiên 3 Phút những ngày bận rộn.
          </p>
        </div>
        <Link
          href="/toeic/learn?view=syllabus"
          className="inline-flex items-center justify-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:text-slate-950 px-4 py-2.5 min-h-[42px] font-mono text-xs font-extrabold text-white shrink-0"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Mở Bản Đồ Tương Tác →</span>
        </Link>
      </section>

      <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Trụ cột 01 · Định vị băng điểm ETS–CEFR (Tannenbaum &amp; Wylie)
            </span>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Chọn Băng Điểm Mục Tiêu Để Nhận Lộ Trình Khép Kín
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/toeic/placement"
              className="inline-flex items-center gap-1.5 rounded-sm bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 px-3 py-1.5 font-mono text-xs font-bold"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Test Đầu Vào Thích Ứng (26 câu · 15p)</span>
            </Link>
            <Link
              href="/toeic/learn?view=syllabus"
              className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Headphones className="h-3 w-3" />
              <span>Mở Chặng 0–4 Lộ Trình</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {roadmapBands.map((b) => {
            const isSelected = String(b.band) === String(selectedBand);
            const bandLabel =
              String(b.band) === '350'
                ? '0–350'
                : String(b.band) === '990'
                ? '945–990'
                : `${b.band}+`;
            return (
              <button
                key={b.band}
                type="button"
                onClick={() => onSelectBand(b.band)}
                className={`p-3 rounded-sm border text-left transition cursor-pointer select-none ${
                  isSelected
                    ? 'border-slate-900 dark:border-white bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="font-mono text-base sm:text-lg font-black tabular-nums">
                  {bandLabel}
                </div>
                <div
                  className={`font-mono text-[10px] mt-0.5 truncate ${
                    isSelected ? 'text-slate-300 dark:text-slate-700' : 'text-slate-500'
                  }`}
                >
                  {b.cefrRef}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-xs bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  {activeBandPlan.cefrRef}
                </span>
                <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                  Từ vựng trọng tâm: <strong>{activeBandPlan.kinTierLabel}</strong>
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                {activeBandPlan.titleVi}
              </h3>
            </div>

            <div className="font-mono text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-sm shrink-0 tabular-nums">
              <span className="text-slate-500 block text-[10px] uppercase">Chỉ tiêu điểm thô &amp; tốc độ:</span>
              <strong className="text-slate-900 dark:text-white">{activeBandPlan.targetRawSpec}</strong>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {activeBandPlan.focusSummaryVi}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeBandPlan.coreLessons.map((les) => (
              <Link
                key={les.id}
                href={buildToeicLearnRoute({ lesson: les.id })}
                className="flex items-center justify-between gap-2 rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 shrink-0">
                    {les.code}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {les.label}
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            <Link
              href={buildBankPracticeRoute({
                part: activeBandPlan.drillPart,
                limit: activeBandPlan.drillLimit,
                mode: 'practice',
                filterMode: 'unseen',
                topic: activeBandPlan.drillTopic,
              })}
              className="inline-flex items-center gap-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 px-3.5 py-2 font-mono text-xs font-bold"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Bước 1: Luyện chuyên đề băng {activeBandPlan.band}+ ({activeBandPlan.drillLimit} câu)</span>
            </Link>

            <Link
              href={
                String(activeBandPlan.band) === '350'
                  ? '/toeic/placement'
                  : buildToeicExamRoute(activeBandPlan.recommendedTestId, { mode: 'real' })
              }
              className="inline-flex items-center gap-1.5 rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {String(activeBandPlan.band) === '350'
                  ? 'Bước 2: Định vị đầu vào 15p (Không ép Full 200 câu)'
                  : `Bước 2: Thi chốt mốc — ${activeBandPlan.recommendedTestLabel}`}
              </span>
            </Link>
          </div>
        </div>
      </section>

      <ToeicInternationalMethodologyPanel />
    </div>
  );
}

export function ToeicTopicMatrixPanel() {
  const [topicGroupFilter, setTopicGroupFilter] = useState<'all' | ToeicTopicClusterGroup>('all');

  const filteredTopicCatalog = useMemo(() => {
    if (topicGroupFilter === 'all') return TOEIC_TOPIC_CATALOG;
    return TOEIC_TOPIC_CATALOG.filter((t) => t.group === topicGroupFilter);
  }, [topicGroupFilter]);

  return (
    <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Ma Trận 26 Chuyên Đề Quốc Tế (Deru 1000 · Hackers RC/LC · YBM Vol. 5 · IIBC Vol. 13)
          </h3>
          <p className="text-xs text-slate-500">
            Mỗi chuyên đề kết nối hai chiều giữa chương lý thuyết gốc và rổ câu hỏi chưa từng làm.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {([
            ['all', 'Tất cả (26)'],
            ['grammar_c1', 'Ngữ pháp & C1 (10)'],
            ['listening_sla', 'Nghe & 4 Giọng (9)'],
            ['reading_multi', 'Đọc hiểu & Chat (7)'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTopicGroupFilter(key)}
              className={`px-2.5 py-1 rounded-xs transition cursor-pointer ${
                topicGroupFilter === key
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                  : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-sm">
        {filteredTopicCatalog.map((item) => (
          <div
            key={item.slug}
            className="p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                  {item.shortCode}
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  Part {item.targetPart}
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-xs bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  Band {item.scoreBand}+
                </span>
                <span className="font-mono text-[11px] text-slate-500 truncate">
                  {item.standardRef}
                </span>
              </div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {item.labelVi}
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href={buildToeicLearnRoute({ lesson: item.linkedLessonId })}
                className="inline-flex items-center gap-1 rounded-xs border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <BookOpen className="h-3 w-3" />
                <span>Học bài {item.shortCode}</span>
              </Link>
              <Link
                href={buildBankPracticeRoute({
                  part: item.targetPart,
                  limit: item.recommendedLimit,
                  mode: 'practice',
                  filterMode: 'unseen',
                  topic: item.slug,
                })}
                className="inline-flex items-center gap-1.5 rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 px-3 py-1.5 font-mono text-xs font-bold"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Luyện ngay ({item.recommendedLimit} câu)</span>
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ToeicDomainMatrixPanel() {
  return (
    <section className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Building2 className="h-4 w-4 text-slate-600 dark:text-slate-400" />
          <span>13 Lĩnh Vực Thương Mại Chuẩn Khảo Thí ETS (Kin no Phrase × Hackers Voca)</span>
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Quét từ vựng ngữ cảnh và mẫu văn bản thực tế theo đúng 13 ngành nghề xuất hiện trong bài thi TOEIC quốc tế.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {ETS_13_BUSINESS_DOMAINS.map((dom) => (
          <div
            key={dom.slug}
            className="rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {dom.labelVi}
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400">
                  {dom.labelEn}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Văn bản trọng tâm: {dom.coreGenresVi}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
              <Link
                href={buildBankPracticeRoute({
                  part: 5,
                  limit: 20,
                  mode: 'practice',
                  filterMode: 'unseen',
                  domain: dom.slug,
                })}
                className="inline-flex items-center gap-1 rounded-xs bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-bold"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Luyện Part 5 ({dom.labelEn})</span>
              </Link>
              <Link
                href={buildBankPracticeRoute({
                  part: 7,
                  limit: 15,
                  mode: 'practice',
                  filterMode: 'unseen',
                  domain: dom.slug,
                })}
                className="inline-flex items-center gap-1 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span>Đọc hiểu Part 7</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
