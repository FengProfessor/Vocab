'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Printer,
  Award,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Sparkles,
  Edit2,
  Check,
} from 'lucide-react';

export interface ToeicCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultLearnerName?: string;
  completionDate?: string;
  totalLessonsCompleted?: number;
  totalLessons?: number;
  totalCheckpointsPassed?: number;
  totalCheckpoints?: number;
  completedChapters?: number;
  totalChapters?: number;
  knownVocabCards?: number;
  totalVocabCards?: number;
  speakingDays?: number;
  totalSpeakingDays?: number;
  isMastered?: boolean;
  isUnlocked?: boolean;
}

export function ToeicCertificateModal({
  isOpen,
  onClose,
  defaultLearnerName = 'Học Viên LingoPro',
  completionDate,
  totalLessonsCompleted = 0,
  totalLessons = 34,
  totalCheckpointsPassed = 0,
  totalCheckpoints = 133,
  completedChapters,
  totalChapters = 47,
  knownVocabCards = 0,
  totalVocabCards = 1294,
  speakingDays = 0,
  totalSpeakingDays = 30,
  isMastered = false,
  isUnlocked,
}: ToeicCertificateModalProps) {
  const displayChapters = completedChapters ?? 0;
  const safeTotalLessons = Math.max(1, totalLessons);
  const safeTotalCheckpoints = Math.max(0, totalCheckpoints);
  const unlocked =
    typeof isUnlocked === 'boolean'
      ? isUnlocked
      : Boolean(
          isMastered ||
            (totalLessonsCompleted >= safeTotalLessons &&
              (safeTotalCheckpoints === 0 || totalCheckpointsPassed >= safeTotalCheckpoints))
        );
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);
  const [learnerName, setLearnerName] = useState<string>(defaultLearnerName);
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [certCode, setCertCode] = useState<string>('LP-TOEIC-2026-88F9');

  useEffect(() => {
    // Generate or hydrate persistent certificate code
    try {
      const savedCode = localStorage.getItem('lingo_toeic_cert_code');
      if (savedCode) {
        setCertCode(savedCode);
      } else {
        const rand = Math.floor(1000 + Math.random() * 9000).toString(16).toUpperCase();
        const code = `LP-TOEIC-2026-${rand}`;
        setCertCode(code);
        localStorage.setItem('lingo_toeic_cert_code', code);
      }

      const savedName = localStorage.getItem('lingo_toeic_cert_name');
      if (savedName) {
        setLearnerName(savedName);
      }
    } catch {
      // Ignore
    }
  }, []);

  const handleSaveName = () => {
    setIsEditingName(false);
    try {
      localStorage.setItem('lingo_toeic_cert_name', learnerName);
    } catch {
      // Ignore
    }
  };

  const handlePrint = () => {
    if (!unlocked) return;
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  if (!isOpen) return null;

  const displayDate =
    completionDate ||
    new Date().toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chứng nhận học tập TOEIC"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-6 bg-slate-950/80 backdrop-blur-xs overflow-y-auto"
    >
      {/* Modal Card */}
      <div className="relative w-full max-w-4xl max-h-[92svh] flex flex-col bg-white dark:bg-slate-900 rounded-sm border-2 border-slate-900 dark:border-slate-700 shadow-lg overflow-hidden my-auto">
        {/* Top Control Bar (Sticky & Hidden on print) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 print:hidden">
          <div className="flex items-center gap-2 min-w-0 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
            <Award className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="truncate">
              {unlocked
                ? 'CHỨNG NHẬN TỐT NGHIỆP TOEIC 2026'
                : 'BẢN XEM TRƯỚC — CHƯA ĐỦ ĐIỀU KIỆN CẤP CHỨNG CHỈ'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              disabled={!unlocked}
              title={
                unlocked
                  ? 'In chứng chỉ hoặc lưu PDF'
                  : 'Hoàn thành đủ bài học và checkpoint để mở khóa'
              }
              className={`flex min-h-[38px] items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xs font-mono text-xs font-bold transition ${
                unlocked
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 cursor-pointer'
                  : 'bg-slate-300 text-slate-500 dark:bg-slate-700 dark:text-slate-400 cursor-not-allowed'
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {unlocked ? 'In Chứng Chỉ / Lưu PDF' : 'Đã khóa (Chưa đủ bài)'}
              </span>
              <span className="sm:hidden">{unlocked ? 'In / PDF' : 'Đã khóa'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chứng chỉ"
              title="Đóng (Esc)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xs border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!unlocked && (
          <div className="shrink-0 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-300 dark:border-amber-800 px-4 py-2 text-center font-mono text-xs font-semibold text-amber-900 dark:text-amber-200 print:hidden">
            BẢN XEM TRƯỚC — Hoàn thành đủ bài giảng &amp; checkpoint để mở khóa chứng chỉ (
            {totalLessonsCompleted}/{safeTotalLessons} bài · {totalCheckpointsPassed}/
            {safeTotalCheckpoints} checkpoint đạt)
          </div>
        )}

        {/* ── PRINTABLE CERTIFICATE CANVAS ── */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-10 bg-white text-slate-900 font-sans print:p-8 relative">
          {/* Ornamental Inner Double Border */}
          <div className="border-4 border-double border-slate-900 p-6 sm:p-10 relative">
            {/* Corner Decorative Badges */}
            <div className="absolute top-2 left-2 font-mono text-[10px] text-slate-400 select-none">
              LINGOPRO · ETS STANDARD
            </div>
            <div className="absolute top-2 right-2 font-mono text-[10px] text-slate-400 select-none">
              VERIFIED CERTIFICATE
            </div>
            <div className="absolute bottom-2 left-2 font-mono text-[10px] text-slate-400 select-none">
              AUTHENTIC ASSESSMENT
            </div>
            <div className="absolute bottom-2 right-2 font-mono text-[10px] text-slate-400 select-none">
              ID: {certCode}
            </div>

            {/* Certificate Header */}
            <div className="text-center space-y-2 max-w-2xl mx-auto pt-2">
              <div className="inline-flex items-center justify-center gap-2 font-mono text-xs tracking-widest uppercase font-bold text-amber-700 pb-1 border-b border-amber-300">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                <span>HỆ THỐNG KHẢO THÍ & ĐÀO TẠO TIẾNG ANH LINGOPRO</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-serif font-black tracking-tight text-slate-900 uppercase pt-2">
                {isMastered ? 'Chứng Nhận Hoàn Thành' : 'Chứng Nhận Tiến Độ Học Tập'}
              </h1>
              <p className="font-mono text-xs sm:text-sm text-slate-500 uppercase tracking-widest">
                Certificate of Competence & Tactics Mastery
              </p>
            </div>

            {/* Cert Body */}
            <div className="text-center my-8 sm:my-10 space-y-4 max-w-2xl mx-auto">
              <p className="font-serif italic text-sm text-slate-600">
                Chứng nhận này được trang trọng trao tặng cho:
              </p>

              {/* Student Name with in-place edit */}
              <div className="relative inline-block group">
                {isEditingName ? (
                  <div className="flex items-center gap-2 justify-center">
                    <input
                      type="text"
                      value={learnerName}
                      onChange={(e) => setLearnerName(e.target.value)}
                      className="border-b-2 border-amber-500 px-3 py-1 font-serif text-2xl sm:text-3xl font-bold text-center text-slate-950 focus:outline-hidden"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      aria-label="Lưu tên học viên"
                      className="p-1.5 rounded-xs bg-emerald-600 text-white hover:bg-emerald-500 print:hidden cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2">
                    <h2 className="font-serif text-2xl sm:text-4xl font-bold text-slate-950 tracking-wide border-b-2 border-slate-400 pb-1 px-4">
                      {learnerName}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingName(true)}
                      aria-label="Sửa tên học viên trên chứng chỉ"
                      className="p-1.5 text-slate-400 hover:text-slate-700 transition print:hidden cursor-pointer"
                      title="Sửa tên học viên trên chứng chỉ"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed max-w-xl mx-auto pt-2">
                {isMastered
                  ? 'Đã xuất sắc hoàn thành chương trình đào tạo trực tuyến:'
                  : 'Đang theo học và tích lũy tiến độ tại chương trình:'}
              </p>

              {/* Course Title Badge */}
              <div className="p-3.5 rounded-xs bg-slate-50 border border-slate-300 max-w-xl mx-auto space-y-1">
                <h3 className="font-mono text-sm sm:text-base font-bold text-slate-900 uppercase">
                  Chuyên Khảo TOEIC 990 Master — 4 Kỹ Năng
                </h3>
                <p className="font-mono text-xs text-slate-600">
                  (Format ETS 2026–2027 · 47 Chương Giáo Trình · 1.294 Thẻ FSRS · 30 Ngày S&amp;W)
                </p>
              </div>

              {/* Course Metrics */}
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 font-mono text-xs text-slate-700 pt-2">
                <span className="inline-flex items-center gap-1 rounded-xs border border-slate-300 bg-slate-50 px-2.5 py-1">
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {totalLessonsCompleted}/{safeTotalLessons}
                  </strong>
                  Bài giảng
                </span>
                <span className="inline-flex items-center gap-1 rounded-xs border border-slate-300 bg-slate-50 px-2.5 py-1">
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {totalCheckpointsPassed}/{safeTotalCheckpoints}
                  </strong>
                  Checkpoints
                </span>
                <span className="inline-flex items-center gap-1 rounded-xs border border-slate-300 bg-slate-50 px-2.5 py-1">
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {displayChapters}/{totalChapters}
                  </strong>
                  Chương
                </span>
                <span className="inline-flex items-center gap-1 rounded-xs border border-slate-300 bg-slate-50 px-2.5 py-1">
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {knownVocabCards.toLocaleString('vi-VN')}/{totalVocabCards.toLocaleString('vi-VN')}
                  </strong>
                  Thẻ FSRS
                </span>
                <span className="inline-flex items-center gap-1 rounded-xs border border-slate-300 bg-slate-50 px-2.5 py-1">
                  <strong className="text-slate-900 font-bold tabular-nums">
                    {speakingDays}/{totalSpeakingDays}
                  </strong>
                  Ngày Nói
                </span>
              </div>
            </div>

            {/* Certificate Footer: Signatures & Gold Seal */}
            <div className="mt-12 pt-6 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-6">
              {/* Left Signature */}
              <div className="text-center space-y-1 sm:text-left">
                <div className="font-mono text-[11px] text-slate-500 uppercase">Ngày cấp chứng nhận:</div>
                <div className="font-mono text-xs font-bold text-slate-800 flex items-center gap-1.5 justify-center sm:justify-start">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  <span>{displayDate}</span>
                </div>
              </div>

              {/* Center: Gold Seal Stamp */}
              <div className="flex flex-col items-center justify-center">
                <div className="w-16 h-16 rounded-full border-2 border-amber-600 bg-amber-50 flex flex-col items-center justify-center text-amber-800 shadow-xs">
                  <Award className="h-7 w-7 text-amber-600" />
                  <span className="font-mono text-[8px] uppercase tracking-tighter font-bold">VERIFIED</span>
                </div>
              </div>

              {/* Right Signature */}
              <div className="text-center space-y-1 sm:text-right">
                <div className="font-serif italic text-base text-slate-800 font-bold">
                  Hội Đồng Học Thuật LingoPro
                </div>
                <div className="font-mono text-[10px] text-slate-500 uppercase">
                  Academic Director & Chief Examiner
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
