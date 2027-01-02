'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Play,
  Award,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import type { TheoryModule } from '@/data/toeic/theory/types';
import {
  buildBankPracticeRoute,
  getLessonTopicConfig,
} from '@/lib/toeic-practice-types';
import { ToeicInternationalMethodologyPanel } from './ToeicInternationalMethodologyPanel';

export interface ToeicCourseSyllabusProps {
  modules: TheoryModule[];
  completedLessonIds: Set<string>;
  activeLessonId?: string;
  onSelectLesson: (lessonId: string) => void;
  onOpenCertificate: () => void;
  className?: string;
}

type BandDifficultyFilter = 'all' | 'foundation' | 'starter' | 'intermediate' | 'advanced' | 'elite_990';

export function ToeicCourseSyllabus({
  modules,
  completedLessonIds,
  activeLessonId,
  onSelectLesson,
  onOpenCertificate,
  className = '',
}: ToeicCourseSyllabusProps) {
  const allLessons = modules.flatMap((m) => m.lessons);
  const totalLessons = allLessons.length;
  const totalCheckpoints = allLessons.reduce((sum, l) => sum + l.checkpoints.length, 0);
  const completedCount = completedLessonIds.size;
  const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
  const isAllCompleted = totalLessons > 0 && completedCount >= totalLessons;

  const resumeLesson =
    allLessons.find((l) => l.id === activeLessonId) ||
    allLessons.find((l) => !completedLessonIds.has(l.id)) ||
    allLessons[0];

  const remainingMinutes = allLessons
    .filter((l) => !completedLessonIds.has(l.id))
    .reduce((sum, l) => sum + (l.estimatedMinutes || 15), 0);
  const remainingHours = (remainingMinutes / 60).toFixed(1);

  const [bandFilter, setBandFilter] = useState<BandDifficultyFilter>('all');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({
    'grammar-foundation': true,
    'listening-tactics': true,
    'reading-mastery': true,
  });

  const toggleModule = (modId: string) => {
    setExpandedModules((prev) => ({
      ...prev,
      [modId]: !prev[modId],
    }));
  };

  const bandLabels: Record<BandDifficultyFilter, string> = {
    all: `Tất cả băng điểm (${totalLessons})`,
    foundation: 'Nhập Môn 0–350 (Mất gốc)',
    starter: 'Chặng 450–550 (Nền tảng)',
    intermediate: 'Chặng 600–750 (Công sở B1+)',
    advanced: 'Chặng 785–860 (B2 Quốc tế)',
    elite_990: 'Chặng 900–990 (Elite C1)',
  };

  return (
    <div className={`space-y-6 max-w-5xl mx-auto ${className}`}>
      {/* ── 1. COURSE HERO BANNER ── */}
      <div className="rounded-sm border-2 border-slate-900 dark:border-slate-700 bg-slate-900 text-white p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-amber-500 text-slate-950">
              Chuẩn Biên Tập Quốc Tế v2.1
            </span>
            <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-slate-800 text-amber-300 border border-amber-500/40">
              Lộ Trình Băng Điểm 0–990
            </span>
            <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-slate-800 text-slate-300 border border-slate-700">
              {totalLessons} Chương · {totalCheckpoints} Checkpoints · 120 Cụm Kin no Phrase + 64 Thẻ Elite 990
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase">
            Giáo Trình Lý Thuyết, Phản Xạ SLA & Chiến Thuật TOEIC
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
            Biên soạn theo chuẩn ETS Fairness, quy đổi CEFR Tannenbaum &amp; Wylie (B1 550 · B2 785 · C1 945), khung 4 tầng cụm từ Kin no Phrase, chẩn đoán Hiro Maeda 3-Try và đối chiếu lỗi giao thoa tiếng mẹ đẻ Việt–Anh.
          </p>
        </div>

        <div className="rounded-xs border border-slate-700 bg-slate-800/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-slate-300">
          <div className="flex items-center gap-2 flex-wrap">
            <GraduationCap className="h-4 w-4 text-amber-400 shrink-0" />
            <span>Đối chiếu khung chuẩn:</span>
            <span className="text-white font-bold">
              ETS/IIBC Vol. 13 · Deru 1000 &amp; Kin no Phrase · Hackers RC/LC · Oxford Tactics · Collins 750+
            </span>
          </div>
          <span className="text-emerald-400 font-bold shrink-0">100% Nội Dung Gốc Sạch IP</span>
        </div>

        {resumeLesson && (
          <div className="rounded-xs border border-amber-500/40 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-xs bg-amber-500 text-slate-950">
                  {completedLessonIds.has(resumeLesson.id) ? 'Đã học gần đây' : 'Đang học dở'}
                </span>
                <span className="font-mono text-xs text-amber-300 font-semibold">
                  Part {resumeLesson.targetPart} · {resumeLesson.id}
                </span>
              </div>

              <h3 className="font-mono text-base sm:text-lg font-bold text-white">
                {resumeLesson.title}
              </h3>

              <p className="text-xs text-slate-300">
                {resumeLesson.englishTitle} · Thời lượng: ~{resumeLesson.estimatedMinutes} phút
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSelectLesson(resumeLesson.id)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xs bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer shrink-0"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Tiếp Tục Bài Học Này</span>
            </button>
          </div>
        )}
      </div>

      {/* ── 2. OVERALL PROGRESS & CERTIFICATE TRACKER ── */}
      <div className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>TIẾN ĐỘ HOÀN THÀNH KHÓA HỌC</span>
            </div>
            <div className="font-mono text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {progressPercent}%{' '}
              <span className="text-xs sm:text-sm font-normal text-slate-500">
                ({completedCount}/{totalLessons} chương hoàn thành)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="font-mono text-xs text-slate-500">Thời lượng còn lại:</div>
              <div className="font-mono text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                ~{remainingHours} giờ ({remainingMinutes} phút)
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenCertificate}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xs border font-mono text-xs font-bold transition cursor-pointer shadow-xs ${
                isAllCompleted
                  ? 'border-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>{isAllCompleted ? 'Nhận Chứng Chỉ Tốt Nghiệp' : 'Xem Mẫu Chứng Chỉ'}</span>
            </button>
          </div>
        </div>

        <div className="h-2 rounded-xs bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* ── 3. INTERNATIONAL METHODOLOGY & HIRO MAEDA 3-TRY PANEL ── */}
      <ToeicInternationalMethodologyPanel onSelectLesson={onSelectLesson} />

      {/* ── 4. SCORE-BAND GROUPING & MODULE SYLLABUS ACCORDION ── */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="text-base sm:text-lg font-mono font-bold uppercase tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            <span>Mục Lục {totalLessons} Chương Theo Băng Điểm &amp; Kỹ Năng</span>
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(bandLabels) as BandDifficultyFilter[]).map((bKey) => (
              <button
                key={bKey}
                type="button"
                onClick={() => setBandFilter(bKey)}
                className={`px-2.5 py-1 rounded-xs font-mono text-xs transition cursor-pointer ${
                  bandFilter === bKey
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                    : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {bandLabels[bKey]}
              </button>
            ))}
          </div>
        </div>

        {modules.map((mod, modIdx) => {
          const filteredLessons =
            bandFilter === 'all'
              ? mod.lessons
              : mod.lessons.filter((l) => String(l.difficulty) === bandFilter);
          if (filteredLessons.length === 0) return null;

          const isExpanded = expandedModules[mod.id] ?? true;
          const modCompletedCount = mod.lessons.filter((l) => completedLessonIds.has(l.id)).length;
          const modTotal = mod.lessons.length;
          const modPercent = Math.round((modCompletedCount / modTotal) * 100);

          return (
            <div
              key={mod.id}
              className="rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs"
            >
              <button
                type="button"
                onClick={() => toggleModule(mod.id)}
                className="w-full text-left p-4 sm:p-5 bg-slate-50/80 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                      Học phần {modIdx + 1}
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {mod.targetParts.map((p) => `Part ${p}`).join(', ')}
                    </span>
                  </div>

                  <h3 className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {mod.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                    {mod.description}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {modCompletedCount}/{modTotal} bài
                    </div>
                    <div className="text-[10px] text-slate-500">{modPercent}%</div>
                  </div>

                  {isExpanded ? (
                    <ChevronUp className="h-5 w-5 text-slate-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-slate-400" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLessons.map((lesson) => {
                    const isCompleted = completedLessonIds.has(lesson.id);
                    const isCurrent = lesson.id === activeLessonId;
                    const topicCfg = getLessonTopicConfig(lesson.id);
                    const quickDrillUrl = topicCfg
                      ? buildBankPracticeRoute({
                          part: lesson.targetPart,
                          limit: lesson.bridgeToPractice?.recommendedQuestionCount || 15,
                          mode: 'practice',
                          filterMode: 'unseen',
                          topic: topicCfg.canonicalTopic,
                        })
                      : null;

                    return (
                      <div
                        key={lesson.id}
                        className={`p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition ${
                          isCurrent
                            ? 'bg-amber-50/50 dark:bg-amber-950/20'
                            : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            {isCompleted ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                            ) : isCurrent ? (
                              <span className="flex h-4 w-4 rounded-xs border-2 border-amber-500 items-center justify-center mt-0.5">
                                <span className="h-1.5 w-1.5 rounded-xs bg-amber-500" />
                              </span>
                            ) : (
                              <span className="flex h-4 w-4 rounded-xs border-2 border-slate-300 dark:border-slate-700 mt-0.5" />
                            )}
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {topicCfg && (
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                                  {topicCfg.shortCode}
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-slate-500">
                                Part {lesson.targetPart}
                              </span>
                              <span className="font-mono text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {lesson.estimatedMinutes} phút
                              </span>
                              {topicCfg && (
                                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  · {topicCfg.internationalStandardRef}
                                </span>
                              )}
                            </div>

                            <h4 className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                              {lesson.title}
                            </h4>

                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {lesson.englishTitle} · {lesson.checkpoints.length} câu checkpoints
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                          {quickDrillUrl && (
                            <Link
                              href={quickDrillUrl}
                              className="px-2.5 py-1.5 rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                            >
                              Luyện đề [{topicCfg?.shortCode}]
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectLesson(lesson.id)}
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xs font-mono text-xs font-bold transition cursor-pointer ${
                              isCurrent
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-xs'
                                : isCompleted
                                ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-xs'
                            }`}
                          >
                            <span>{isCompleted ? 'Xem lại' : isCurrent ? 'Đang học' : 'Học bài này'}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
