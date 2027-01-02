'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Play,
  Square,
  RotateCcw,
  Sparkles,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  HelpCircle,
  Lightbulb,
  Mic,
  Calendar,
  Image as ImageIcon,
  FileText,
  MessageSquare,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { playToeicSentenceAudio, stopToeicAudio } from '@/lib/use-toeic-encyclopedia';
import {
  TOEIC_SPEAKING_TESTS,
  ToeicSpeakingExam,
  ToeicSpeakingQuestion,
} from '@/data/toeic/speaking';
import { SpeechRecorder } from '@/components/speaking/SpeechRecorder';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';

type ExamMode = 'practice' | 'simulation';
type SimPhase = 'idle' | 'prep' | 'speak' | 'review';

const SPEAKING_PROSODY_TAG_RE =
  /(\[(?:(?:clear\s+)?pause|rising|falling|stress|upbeat\s+tone|engaging\s+rising\s+tone|sympathetic\s+tone)\])/gi;
const SPEAKING_PROSODY_SINGLE_RE =
  /^\[(?:(?:clear\s+)?pause|rising|falling|stress|upbeat\s+tone|engaging\s+rising\s+tone|sympathetic\s+tone)\]$/i;

function renderKeyTipWithSlots(tip: string) {
  const parts = tip.split(/(\[[A-Za-z][A-Za-z0-9\s/-]{0,30}\])/g);
  return parts.map((part, idx) => {
    if (/^\[[A-Za-z][A-Za-z0-9\s/-]{0,30}\]$/.test(part)) {
      return (
        <span
          key={`slot-${idx}`}
          className="mx-0.5 inline-flex items-center rounded border border-indigo-500/40 bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-300"
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return <React.Fragment key={`txt-${idx}`}>{part}</React.Fragment>;
  });
}

function renderSpeakingTextWithProsody(text: string) {
  const parts = text.split(SPEAKING_PROSODY_TAG_RE);
  return parts.map((segment, idx) => {
    if (SPEAKING_PROSODY_SINGLE_RE.test(segment)) {
      const label = segment.slice(1, -1).toUpperCase();
      return (
        <span
          key={`p-${idx}`}
          className="mx-1 inline-flex items-center rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 align-middle font-mono text-[10px] font-bold not-italic tracking-wide text-amber-300 select-none"
        >
          {label}
        </span>
      );
    }
    if (!segment) return null;
    return (
      <ExamInteractiveText
        key={`t-${idx}`}
        text={segment}
        enabled
        themeVariant="dark"
        inheritClassName
      />
    );
  });
}

export default function ToeicSpeakingPage() {
  const [selectedExamIndex, setSelectedExamIndex] = useState(0);
  const currentExam: ToeicSpeakingExam = TOEIC_SPEAKING_TESTS[selectedExamIndex] || TOEIC_SPEAKING_TESTS[0];
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const activeQuestion: ToeicSpeakingQuestion = currentExam.questions[currentQIndex] || currentExam.questions[0];

  const [examMode, setExamMode] = useState<ExamMode>('practice');
  const [modelLevel, setModelLevel] = useState<'level6' | 'level8'>('level8');
  const [isNarrating, setIsNarrating] = useState(false);

  // Simulation timer states
  const [simPhase, setSimPhase] = useState<SimPhase>('idle');
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [recordedTranscripts, setRecordedTranscripts] = useState<{ [qNum: number]: string }>({});

  useEffect(() => {
    return () => {
      stopToeicAudio();
    };
  }, [currentQIndex, examMode]);

  // Reset narrating state when changing question/test/level
  useEffect(() => {
    setIsNarrating(false);
    stopToeicAudio();
  }, [currentQIndex, selectedExamIndex, modelLevel]);

  const handlePhaseTransition = React.useCallback(() => {
    if (simPhase === 'prep') {
      toast.info('Hết thời gian chuẩn bị! Bắt đầu nói (Speak Now)!');
      setSimPhase('speak');
      setTimerSeconds(activeQuestion.speakTimeSeconds);
      setIsTimerRunning(true);
    } else if (simPhase === 'speak') {
      toast.success(`Đã hoàn thành câu ${activeQuestion.questionNumber}!`);
      if (currentQIndex < currentExam.questions.length - 1) {
        const nextIdx = currentQIndex + 1;
        const nextQ = currentExam.questions[nextIdx];
        setCurrentQIndex(nextIdx);
        setSimPhase('prep');
        setTimerSeconds(nextQ.prepTimeSeconds);
        setIsTimerRunning(true);
      } else {
        setSimPhase('review');
        setIsTimerRunning(false);
        toast.success('Chúc mừng! Bạn đã hoàn thành toàn bộ 11 câu hỏi TOEIC Speaking!');
      }
    }
  }, [activeQuestion.questionNumber, activeQuestion.speakTimeSeconds, currentExam.questions, currentQIndex, simPhase]);

  // Interval tick only depends on isTimerRunning (no recreating every second or state updates inside updater)
  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // Clean phase transition effect when countdown hits 0
  useEffect(() => {
    if (isTimerRunning && timerSeconds === 0 && (simPhase === 'prep' || simPhase === 'speak')) {
      handlePhaseTransition();
    }
  }, [handlePhaseTransition, isTimerRunning, simPhase, timerSeconds]);

  const skipPrepPhase = () => {
    if (examMode !== 'simulation' || simPhase !== 'prep') return;
    setSimPhase('speak');
    setTimerSeconds(activeQuestion.speakTimeSeconds);
    setIsTimerRunning(true);
    toast.info('Bỏ qua chuẩn bị — Bắt đầu nói ngay!');
  };

  const startSimulation = () => {
    stopToeicAudio();
    setIsNarrating(false);
    setExamMode('simulation');
    setCurrentQIndex(0);
    setRecordedTranscripts({});
    const firstQ = currentExam.questions[0];
    setSimPhase('prep');
    setTimerSeconds(firstQ.prepTimeSeconds);
    setIsTimerRunning(true);
    toast.success('Bắt đầu làm bài thi ETS TOEIC Speaking!');
  };

  const stopSimulation = () => {
    setIsTimerRunning(false);
    setSimPhase('idle');
    setTimerSeconds(0);
    setExamMode('practice');
    setIsNarrating(false);
    stopToeicAudio();
  };

  const handleNarrate = (text: string) => {
    if (isNarrating) {
      stopToeicAudio();
      setIsNarrating(false);
    } else {
      stopToeicAudio();
      setIsNarrating(true);
      const cleanText = text
        .replace(SPEAKING_PROSODY_TAG_RE, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      playToeicSentenceAudio(cleanText, {
        accent: 'US',
        rate: 0.95,
        onEnded: () => setIsNarrating(false),
      });
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getQuestionTypeBadge = (type: string) => {
    switch (type) {
      case 'read_aloud':
        return { label: 'Q1-2: Read Aloud', color: 'bg-blue-500/10 text-blue-400 border-blue-500/30' };
      case 'describe_picture':
        return { label: 'Q3-4: Describe Picture', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' };
      case 'respond_questions':
        return { label: 'Q5-7: Respond Questions', color: 'bg-purple-500/10 text-purple-400 border-purple-500/30' };
      case 'information_schedule':
        return { label: 'Q8-10: Schedule Info', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' };
      case 'express_opinion':
        return { label: 'Q11: Express Opinion', color: 'bg-red-500/10 text-red-400 border-red-500/30' };
      default:
        return { label: 'Question', color: 'bg-slate-800 text-slate-300' };
    }
  };

  const activeBadge = getQuestionTypeBadge(activeQuestion.questionType);

  return (
    <div className="min-h-[100svh] bg-slate-950 text-slate-100 font-sans pb-16 overflow-x-clip">
      {/* Sub-Toolbar below ToeicEcosystemTopBar (Two-Way Studio <-> 11-Q Simulator Bridge) */}
      <div className="border-b border-slate-800 bg-slate-900">
        <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <Link
              href="/toeic/learn?view=speaking-writing"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xs border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="size-3.5" />
              <span>Studio Nói 30 Ngày</span>
            </Link>
            <Link
              href="/toeic/learn?view=speaking-writing&swTab=writing"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xs border border-emerald-700/60 bg-emerald-950/50 px-3 py-1.5 font-mono text-xs font-bold text-emerald-300 hover:bg-emerald-900/60 transition-colors"
            >
              <FileText className="size-3.5" />
              <span>Luyện Writing Q1–Q8</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm sm:text-base text-white flex items-center gap-1.5 leading-[1.42]">
                <Mic className="size-4 text-amber-400" /> Phòng Thi TOEIC Speaking 11 Câu
              </span>
              <span className="text-[11px] font-mono tabular-nums uppercase px-2 py-0.5 rounded-xs bg-slate-800 text-slate-200 border border-slate-700">
                11 Câu · Thang 0–200
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {examMode === 'practice' ? (
              <Button
                size="sm"
                onClick={startSimulation}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-xs min-h-[40px] px-3.5 font-extrabold"
              >
                <Play className="size-3.5 mr-1 fill-current" /> Bắt đầu thi thử bấm giờ (11 câu)
              </Button>
            ) : (
              <Button
                variant="destructive"
                size="sm"
                onClick={stopSimulation}
                className="font-mono text-xs min-h-[40px] px-3.5 font-bold"
              >
                <Square className="size-3.5 mr-1" /> Thoát chế độ thi thử
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Main Container aligned to max-w-7xl */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Test Selector Tabs & Overview */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {TOEIC_SPEAKING_TESTS.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  disabled={examMode === 'simulation'}
                  onClick={() => {
                    setSelectedExamIndex(idx);
                    setCurrentQIndex(0);
                  }}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                    selectedExamIndex === idx
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-950/50'
                      : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Award className="size-3.5" /> Test {idx + 1}: {idx === 0 ? 'Thương mại & Dịch vụ' : idx === 1 ? 'Logistics & Chuỗi cung ứng' : 'FinTech & Y tế số'}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-slate-400 font-mono">
              Bộ đề: <strong className="text-slate-200">{currentExam.testSet}</strong> ({currentExam.difficulty.toUpperCase()})
            </span>
          </div>

          <div className="rounded-sm border border-amber-500/30 bg-amber-950/30 px-3 py-2.5 text-xs text-amber-200 leading-relaxed">
            <strong className="text-amber-300">Lưu ý kỳ thi tại IIG Việt Nam:</strong>{' '}
            <strong>TOEIC Speaking &amp; Writing</strong> là kỳ thi đăng ký{' '}
            <strong>riêng biệt</strong> với{' '}
            <strong>TOEIC Listening &amp; Reading (200 câu)</strong>. Nếu bạn chỉ cần chứng chỉ ra
            trường hoặc xin việc phổ thông, hãy ưu tiên ôn L&amp;R trước tại{' '}
            <Link
              href="/toeic/learn?view=syllabus"
              className="underline font-semibold text-amber-300 hover:text-amber-200"
            >
              Lộ trình TOEIC
            </Link>
            .
          </div>

          {currentExam.businessOverviewVi && (
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-300">
              <div className="p-1 rounded bg-indigo-500/10 text-indigo-400 shrink-0 mt-0.5">
                <BookOpen className="size-4" />
              </div>
              <div className="space-y-1">
                <span className="font-bold text-slate-200 uppercase tracking-wider text-[11px] block">
                  Bối cảnh đề thi: {currentExam.titleVi}
                </span>
                <p className="text-slate-400 leading-relaxed text-xs">{currentExam.businessOverviewVi}</p>
              </div>
            </div>
          )}
        </div>

        {/* Question Palette Strip */}
        <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {currentExam.questions.map((q, idx) => {
              const isCurrent = currentQIndex === idx;
              return (
                <button
                  key={`${currentExam.id}-${q.questionNumber}`}
                  type="button"
                  onClick={() => {
                    if (examMode !== 'simulation') {
                      setCurrentQIndex(idx);
                    }
                  }}
                  disabled={examMode === 'simulation'}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`min-h-[40px] min-w-[40px] shrink-0 rounded-xs text-xs font-mono tabular-nums font-bold flex items-center justify-center transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-indigo-600 text-white ring-2 ring-indigo-400/50'
                      : recordedTranscripts[q.questionNumber]
                      ? 'bg-emerald-950/60 border border-emerald-600/50 text-emerald-300'
                      : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {q.questionNumber}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-md text-[11px] font-mono border font-medium ${activeBadge.color}`}>
              {activeBadge.label}
            </span>
            <span className="text-slate-400 font-mono text-[11px]">
              Prep: {activeQuestion.prepTimeSeconds}s • Speak: {activeQuestion.speakTimeSeconds}s
            </span>
          </div>
        </div>

        {/* SIMULATION TIMER BANNER (If in simulation mode) */}
        {examMode === 'simulation' && simPhase !== 'review' && (
          <div className="p-4 rounded-2xl bg-slate-900 border border-indigo-500/40 shadow-lg flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className={`size-3 rounded-full ${simPhase === 'speak' ? 'bg-red-500 animate-ping' : 'bg-amber-400 animate-pulse'}`} />
              <div>
                <div className="font-bold text-sm text-white uppercase tracking-wider">
                  {simPhase === 'prep' ? 'Thời gian chuẩn bị (Preparation Time)' : 'Đang ghi âm bài nói (Speak Now)'}
                </div>
                <div className="text-xs text-slate-400">
                  Câu hỏi {activeQuestion.questionNumber} / 11 • {activeQuestion.titleVi}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {simPhase === 'prep' && (
                <Button
                  size="sm"
                  onClick={skipPrepPhase}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold min-h-[36px]"
                >
                  Bỏ qua chuẩn bị → Nói ngay
                </Button>
              )}
              <div className="flex items-center gap-2 font-mono">
                <span className="text-xs text-slate-400 uppercase">Còn lại:</span>
                <span className={`text-3xl font-bold tabular-nums tracking-wider ${simPhase === 'speak' ? 'text-red-400' : 'text-amber-400'}`}>
                  {formatTimer(timerSeconds)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Main Question Viewport */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Question Prompt & Stimulus (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white">
                    {activeQuestion.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">{activeQuestion.titleVi}</p>
                </div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  Q{activeQuestion.questionNumber}
                </span>
              </div>

              {/* Business Context & ETS Focus Card */}
              {(activeQuestion.businessContextVi || activeQuestion.examinerFocusVi) && (
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                  {activeQuestion.businessContextVi && (
                    <div className="flex items-start gap-2.5">
                      <div className="p-1 rounded bg-blue-500/10 text-blue-400 mt-0.5 shrink-0">
                        <Layers className="size-3.5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider block">
                          Bối cảnh công sở & tình huống thực tế
                        </span>
                        <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                          {activeQuestion.businessContextVi}
                        </p>
                      </div>
                    </div>
                  )}

                  {activeQuestion.examinerFocusVi && (
                    <div className="flex items-start gap-2.5 border-t border-slate-800 pt-2">
                      <div className="p-1 rounded bg-amber-500/10 text-amber-400 mt-0.5 shrink-0">
                        <Lightbulb className="size-3.5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider block">
                          Trọng tâm giám khảo ETS đánh giá
                        </span>
                        <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                          {activeQuestion.examinerFocusVi}
                        </p>
                      </div>
                    </div>
                  )}

                  {activeQuestion.commonMistakesVi && activeQuestion.commonMistakesVi.length > 0 && (
                    <div className="flex items-start gap-2.5 border-t border-slate-800 pt-2">
                      <div className="p-1 rounded bg-red-500/10 text-red-400 mt-0.5 shrink-0">
                        <HelpCircle className="size-3.5" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-red-300 uppercase tracking-wider block">
                          Lỗi thường gặp của thí sinh
                        </span>
                        <ul className="list-disc list-inside text-xs text-slate-400 space-y-0.5 mt-0.5">
                          {activeQuestion.commonMistakesVi.map((err, ei) => (
                            <li key={ei}>{err}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Stimulus Context Area */}
              {activeQuestion.stimulusText && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/90 text-sm leading-relaxed text-slate-100 font-sans tracking-wide">
                  <div className="text-[10px] uppercase font-mono text-slate-500 font-bold mb-2">
                    Text to read aloud (Đoạn văn cần đọc to):
                  </div>
                  <div className="leading-relaxed">{renderSpeakingTextWithProsody(activeQuestion.stimulusText)}</div>
                </div>
              )}

              {activeQuestion.imageContext && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/90 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold">
                    <ImageIcon className="size-4" /> Mô tả bối cảnh bức tranh (Visual Scene Context):
                  </div>
                  {activeQuestion.imageContext.imageUrl && (
                    <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                      <img
                        src={activeQuestion.imageContext.imageUrl}
                        alt={`TOEIC Speaking Q${activeQuestion.questionNumber}`}
                        className="aspect-[16/9] w-full object-cover object-top block"
                      />
                    </div>
                  )}
                  <p className="text-xs text-slate-300 italic leading-relaxed">
                    &ldquo;
                    <ExamInteractiveText text={activeQuestion.imageContext.sceneDescription} enabled themeVariant="dark" inheritClassName />
                    &rdquo;
                  </p>
                  <div className="pt-2 border-t border-slate-800/80">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Gợi ý phân bổ chi tiết:</span>
                    <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 mt-1">
                      {activeQuestion.imageContext.suggestedFocus.map((f, fi) => (
                        <li key={fi}>
                          <ExamInteractiveText text={f} enabled themeVariant="dark" inheritClassName />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {activeQuestion.scheduleData && (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/90 space-y-2.5">
                  <div className="border-b border-slate-800 pb-2">
                    <div className="font-bold text-sm text-amber-400 flex items-center gap-1.5">
                      <Calendar className="size-4" />{' '}
                      <ExamInteractiveText text={activeQuestion.scheduleData.heading} enabled themeVariant="dark" inheritClassName />
                    </div>
                    {activeQuestion.scheduleData.subheading && (
                      <div className="text-xs text-slate-400">
                        <ExamInteractiveText text={activeQuestion.scheduleData.subheading} enabled themeVariant="dark" inheritClassName />
                      </div>
                    )}
                  </div>
                  <div className="divide-y divide-slate-800">
                    {activeQuestion.scheduleData.entries.map((item, ii) => (
                      <div key={ii} className="py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <span className="font-mono text-slate-400 shrink-0 w-36">{item.time}</span>
                        <div className="flex-1">
                          <div className="font-semibold text-slate-200">
                            <ExamInteractiveText text={item.activity} enabled themeVariant="dark" inheritClassName />
                          </div>
                          {item.speakerOrLocation && (
                            <div className="text-[11px] text-slate-400">
                              <ExamInteractiveText text={item.speakerOrLocation} enabled themeVariant="dark" inheritClassName />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Prompt Text (for Q5-7, Q8-10, Q11) */}
              <div className="p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-500/30 text-xs text-indigo-200">
                <span className="font-bold uppercase tracking-wider text-[10px] text-indigo-400 block mb-1">
                  Yêu cầu trả lời:
                </span>
                <p className="font-medium text-sm text-white mb-1">
                  <ExamInteractiveText text={activeQuestion.promptText} enabled themeVariant="dark" inheritClassName />
                </p>
                <p className="text-slate-400">{activeQuestion.promptVi}</p>
              </div>

              {/* Speech Recording Component */}
              <div className="pt-2 flex flex-col items-center gap-2">
                <SpeechRecorder
                  onTranscript={(transcript) => {
                    setRecordedTranscripts((prev) => ({
                      ...prev,
                      [activeQuestion.questionNumber]: transcript,
                    }));
                    toast.success(`Đã ghi nhận câu trả lời cho Q${activeQuestion.questionNumber}`);
                  }}
                />
                {recordedTranscripts[activeQuestion.questionNumber] && (
                  <div className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-300">
                    <strong>Nội dung nhận diện giọng nói:</strong> &ldquo;
                    <ExamInteractiveText text={recordedTranscripts[activeQuestion.questionNumber]} enabled themeVariant="dark" inheritClassName />
                    &rdquo;
                  </div>
                )}
              </div>
            </div>

            {/* Navigation buttons */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                disabled={currentQIndex === 0 || examMode === 'simulation'}
                className="bg-slate-800/90 text-slate-100 border-slate-700 hover:bg-slate-700 hover:text-white disabled:opacity-40 text-xs"
              >
                <ChevronLeft className="size-4 mr-1" /> Câu trước
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentQIndex((prev) => Math.min(currentExam.questions.length - 1, prev + 1))}
                disabled={currentQIndex === currentExam.questions.length - 1 || examMode === 'simulation'}
                className="bg-slate-800/90 text-slate-100 border-slate-700 hover:bg-slate-700 hover:text-white disabled:opacity-40 text-xs"
              >
                Câu tiếp theo <ChevronRight className="size-4 ml-1" />
              </Button>
            </div>
          </div>

          {/* Model Answers & Scoring Rubric (5 cols) — Hidden during live timed simulation */}
          <div className="lg:col-span-5 space-y-4">
            {examMode === 'simulation' && simPhase !== 'review' ? (
              <div className="p-6 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-3 text-center">
                <div className="mx-auto w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Clock className="size-5" />
                </div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Đáp án mẫu đang tạm ẩn
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Bạn đang ở chế độ thi thử bấm giờ. Toàn bộ bài mẫu Level 6/8, tiêu chí chấm và mẹo trả lời sẽ được mở lại sau khi hoàn thành cả 11 câu hoặc thoát chế độ thi thử.
                </p>
              </div>
            ) : (
            <>
            {/* Level Toggle & Sample Speech */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-indigo-400" /> Câu trả lời mẫu chuẩn ETS
                </h3>

                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModelLevel('level6')}
                    className={`whitespace-nowrap px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono transition-colors cursor-pointer ${
                      modelLevel === 'level6' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Level 6 (140đ)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModelLevel('level8')}
                    className={`whitespace-nowrap px-2.5 py-1.5 rounded-lg text-xs font-bold font-mono transition-colors cursor-pointer ${
                      modelLevel === 'level8' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Level 8 (200đ)
                  </button>
                </div>
              </div>

              {/* Sample text block */}
              {(() => {
                const sample = modelLevel === 'level6' ? activeQuestion.sampleAnswerLevel6 : activeQuestion.sampleAnswerLevel8;
                const levelLabel = modelLevel === 'level8' ? 'Level 8 (200đ)' : 'Level 6 (140đ)';
                return (
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                    <p className="text-xs text-slate-200 leading-relaxed italic">
                      &ldquo;
                      {renderSpeakingTextWithProsody(sample)}
                      &rdquo;
                    </p>
                    <div className="pt-2 border-t border-slate-800/80 flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleNarrate(sample)}
                        className="text-xs bg-slate-900 border-slate-700 hover:bg-slate-800 hover:text-indigo-200 text-indigo-300 min-h-[36px]"
                      >
                        {isNarrating ? <VolumeX className="size-3.5 mr-1" /> : <Volume2 className="size-3.5 mr-1" />}
                        {isNarrating ? 'Dừng đọc' : `Nghe giọng mẫu ${levelLabel}`}
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Rubrics & Tips */}
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <h3 className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
                <Lightbulb className="size-3.5" /> Tiêu chí chấm điểm & Mẹo ăn điểm
              </h3>

              <div className="space-y-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="font-bold text-slate-300">Phát âm & Ngữ điệu:</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{activeQuestion.scoringRubricVi.pronunciationAndStress}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="font-bold text-slate-300">Ngữ pháp & Từ vựng:</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{activeQuestion.scoringRubricVi.grammarAndVocabulary}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                  <span className="font-bold text-slate-300">Mạch lạc & Đầy đủ ý:</span>
                  <p className="text-[11px] text-slate-400 mt-0.5">{activeQuestion.scoringRubricVi.coherenceAndRelevance}</p>
                </div>
              </div>

              {/* Key tips list */}
              {activeQuestion.keyTipsVi && activeQuestion.keyTipsVi.length > 0 && (
                <div className="pt-2 border-t border-slate-800">
                  <span className="text-[11px] font-bold text-slate-400">Chiến thuật then chốt:</span>
                  <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 mt-1">
                    {activeQuestion.keyTipsVi.map((tip, tIdx) => (
                      <li key={tIdx}>{renderKeyTipWithSlots(tip)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Key vocabulary tags */}
              {activeQuestion.keyVocabulary && activeQuestion.keyVocabulary.length > 0 && (
                <div className="pt-2 border-t border-slate-800">
                  <span className="text-[11px] font-bold text-slate-400">Từ vựng ghi điểm:</span>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {activeQuestion.keyVocabulary.map((v, vIdx) => (
                      <div key={vIdx} className="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300">
                        <span className="font-bold text-indigo-300">
                          <ExamInteractiveText text={v.term} enabled themeVariant="dark" inheritClassName />
                        </span>{' '}
                        {v.ipa && <span className="text-slate-500 font-mono">[{v.ipa}]</span>}: {v.meaningVi}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
