'use client';

import React from 'react';
import Link from 'next/link';
import { Play, ArrowRight, ShieldCheck, Sparkles, SlidersHorizontal, BookCheck } from 'lucide-react';
import type { BridgeToPractice } from '@/data/toeic/theory/types';
import {
  TOPIC_LABELS_VI,
  buildBankPracticeRoute,
  buildToeicHubRoute,
  buildTopicTargetedPracticeUrl,
  getLessonTopicConfig,
} from '@/lib/toeic-practice-types';

export interface ToeicPracticeBridgeProps {
  bridge: BridgeToPractice;
  lessonId?: string;
  className?: string;
}

export function ToeicPracticeBridge({ bridge, lessonId, className = '' }: ToeicPracticeBridgeProps) {
  const {
    targetPart,
    partName,
    recommendedQuestionCount,
    practiceUrl,
    ctaText,
  } = bridge;

  const topicConfig = getLessonTopicConfig(lessonId);
  const canonicalTopicLabel = topicConfig ? TOPIC_LABELS_VI[topicConfig.canonicalTopic] : null;

  const basePartUrl =
    practiceUrl ||
    buildBankPracticeRoute({
      part: targetPart,
      limit: recommendedQuestionCount,
      mode: 'practice',
      filterMode: 'unseen',
    });

  const topicTargetedUrl = topicConfig
    ? buildTopicTargetedPracticeUrl(basePartUrl, topicConfig.canonicalTopic)
    : basePartUrl;

  const configuratorUrl = buildToeicHubRoute({
    tab: 'practice_parts',
    part: targetPart,
  });

  return (
    <section
      aria-label="Cầu nối thực hành thực chiến"
      className={`rounded-sm border border-slate-900 dark:border-slate-700 bg-slate-900 dark:bg-slate-900 text-white p-5 sm:p-6 shadow-sm ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2.5 max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded-xs bg-emerald-500 text-slate-950">
              Thực Hành Chuyên Đề Khép Kín
            </span>
            <span className="font-mono text-[11px] text-slate-300">
              Part {targetPart} · {partName}
            </span>
            {topicConfig && (
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-xs border border-amber-400/50 bg-amber-500/15 text-amber-300 font-bold">
                [{topicConfig.shortCode}] {topicConfig.canonicalTopic}
              </span>
            )}
          </div>

          <h3 className="font-mono text-base sm:text-lg font-bold tracking-tight text-white">
            {canonicalTopicLabel
              ? `Khóa phản xạ chuyên đề: ${canonicalTopicLabel}`
              : 'Áp dụng lý thuyết vào kho đề thi chuẩn ETS'}
          </h3>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Hệ thống tự động trích đúng nhóm câu hỏi thuộc chuyên đề bài học từ 5.382 câu chuyên đề đã gắn nhãn trên tổng kho 39.930 câu (chống trùng lặp 100% với lịch sử đã làm) kèm giải thích song ngữ chi tiết.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Chống trùng lặp (Unseen)
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              {recommendedQuestionCount} câu đề xuất
            </span>
            {topicConfig && (
              <span className="flex items-center gap-1 text-slate-300">
                <BookCheck className="h-3.5 w-3.5 text-sky-400" />
                Chuẩn: {topicConfig.internationalStandardRef}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 shrink-0">
          <Link
            href={topicTargetedUrl}
            className="inline-flex items-center justify-center gap-2 rounded-xs bg-white text-slate-900 px-5 py-2.5 font-mono text-xs sm:text-sm font-bold hover:bg-slate-100 transition-colors shadow-xs cursor-pointer select-none"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>
              {topicConfig
                ? `Luyện chuyên đề [${topicConfig.shortCode}] (${recommendedQuestionCount} câu)`
                : ctaText || `Luyện ngay ${recommendedQuestionCount} câu Part ${targetPart}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-3">
            {topicConfig && (
              <Link
                href={basePartUrl}
                className="inline-flex items-center justify-center gap-1 font-mono text-xs text-slate-300 hover:text-white transition-colors underline-offset-4 hover:underline py-1"
              >
                <span>Luyện rộng toàn Part {targetPart}</span>
              </Link>
            )}

            <Link
              href={configuratorUrl}
              className="inline-flex items-center justify-center gap-1.5 font-mono text-xs text-slate-300 hover:text-white transition-colors underline-offset-4 hover:underline py-1"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>Bộ lọc 3 chiều</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
