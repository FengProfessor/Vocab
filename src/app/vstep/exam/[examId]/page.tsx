'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  Headphones,
  BookOpen,
  PenTool,
  Mic,
  RotateCcw,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Layers,
  ArrowLeft,
  ShieldCheck,
  Info,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  VstepExam,
  VstepSection,
  VstepTask,
  VstepQuestion,
  VstepScoreResult,
  VstepSkillType
} from '@/lib/vstep-types';
import type { WritingEvalResult } from '@/app/api/vstep/writing-eval/route';
import { getCefrDescription } from '@/lib/vstep-scoring';
import { trackFeatureEvent } from '@/lib/feature-analytics';
import {
  batchRecordVstepAnswers,
  recordVstepExamAttempt,
  getAnsweredVstepQuestionIds,
  getIncorrectVstepQuestionIds,
} from '@/lib/vstep-history';
import { stripHtmlTags } from '@/components/toeic/ToeicSplitPane';
import { authFetch } from '@/lib/auth-fetch';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';

function getVstepQuestionKey(question: VstepQuestion): string {
  return question.canonicalId || question.id;
}

function VstepExamPageInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const examId = params.examId as string;
  const filterMode = searchParams.get('filter') || 'unseen';
  const skillParam = searchParams.get('skill') || '';
  const draftStorageKey = `vstep_draft_${examId}_${filterMode}${skillParam ? `_${skillParam}` : ''}`;
  const writingEvalsStorageKey = `vstep_writing_evals_${examId}`;

  // State nạp đề
  const [exam, setExam] = useState<VstepExam | null>(null);
  const [sessionToken, setSessionToken] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // State phòng thi
  const [activeSectionIdx, setActiveSectionIdx] = useState<number>(0);
  const [activeTaskIdx, setActiveTaskIdx] = useState<number>(0);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, number>>({});
  const [writingAnswers, setWritingAnswers] = useState<Record<string, string>>({});
  const [writingEvals, setWritingEvals] = useState<Record<string, WritingEvalResult>>({});
  const [evaluatingWritingTaskId, setEvaluatingWritingTaskId] = useState<string | null>(null);
  const [showWritingSuggestion, setShowWritingSuggestion] = useState<Record<string, boolean>>({});
  const [flaggedQuestionIds, setFlaggedQuestionIds] = useState<Set<string>>(new Set());
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);

  // Đồng hồ đếm ngược
  const [timeLeft, setTimeLeft] = useState<number>(172 * 60);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submissionStartedRef = useRef<boolean>(false);
  const hasTrackedStartRef = useRef<boolean>(false);
  const autoSubmitRef = useRef<() => void>(() => {});
  const [submitModalOpen, setSubmitModalOpen] = useState<boolean>(false);

  // Màn hình kết quả
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [scoreResult, setScoreResult] = useState<VstepScoreResult | null>(null);
  const [reviewExam, setReviewExam] = useState<VstepExam | null>(null);

  // Mobile pane toggle ('stimulus' | 'questions') để tránh 3 thanh cuộn lồng nhau trên màn hình nhỏ
  const [mobileActiveTab, setMobileActiveTab] = useState<'stimulus' | 'questions'>('stimulus');

  // Giải thích từng câu theo yêu cầu (On-Demand Explain) khi luyện đơn kỹ năng
  const [onDemandExplanations, setOnDemandExplanations] = useState<
    Record<string, { answer?: number; explanationVi?: string | null; tapescript?: string | null }>
  >({});
  const [explainingQuestionKey, setExplainingQuestionKey] = useState<string | null>(null);

  // Audio Player State cho Listening
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioVolume, setAudioVolume] = useState<number>(1.0);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [isAudioLoading, setIsAudioLoading] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Nạp dữ liệu đề thi
  useEffect(() => {
    async function fetchExam() {
      try {
        setLoading(true);
        setError(null);
        setExam(null);
        setSessionToken('');
        setActiveSectionIdx(0);
        setActiveTaskIdx(0);
        setActiveQuestionIdx(0);
        setUserAnswers({});
        setWritingAnswers({});
        setWritingEvals({});
        setFlaggedQuestionIds(new Set());
        setOnDemandExplanations({});
        setExplainingQuestionKey(null);
        setIsCompleted(false);
        setScoreResult(null);
        setReviewExam(null);
        submissionStartedRef.current = false;
        hasTrackedStartRef.current = false;
        const answeredIds = Array.from(getAnsweredVstepQuestionIds());
        const mistakeIds = Array.from(getIncorrectVstepQuestionIds());

        const res = await fetch('/api/vstep/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testId: examId,
            skill: skillParam || undefined,
            filterMode,
            excludedIds: answeredIds,
            mistakeIds,
          }),
        });
        const data = await res.json();

        if (!data.success || !data.exam) {
          setError(data.error || 'Không tìm thấy đề thi.');
          return;
        }

        const loadedExam: VstepExam = data.exam;
        setExam(loadedExam);
        setSessionToken(data.sessionToken || '');
        const maxDurationSeconds = loadedExam.duration * 60;
        setTimeLeft(maxDurationSeconds);

        // Khôi phục kết quả chấm bài Writing đã lưu riêng (nếu có)
        let loadedWritingEvals: Record<string, WritingEvalResult> = {};
        try {
          const savedEvalsRaw = localStorage.getItem(writingEvalsStorageKey);
          if (savedEvalsRaw) {
            const parsedEvals = JSON.parse(savedEvalsRaw);
            if (parsedEvals && typeof parsedEvals === 'object') {
              loadedWritingEvals = parsedEvals;
            }
          }
        } catch {
          // ignore
        }

        // Khôi phục câu trả lời, thời gian & vị trí câu hỏi từ localStorage nếu làm dang dở
        const savedDraft =
          localStorage.getItem(draftStorageKey) ||
          (filterMode === 'unseen' && !skillParam ? localStorage.getItem(`vstep_draft_${examId}`) : null);
        if (savedDraft) {
          try {
            const parsed = JSON.parse(savedDraft);
            if (parsed.answers) setUserAnswers(parsed.answers);
            if (parsed.writing) setWritingAnswers(parsed.writing);
            if (parsed.writingEvals && typeof parsed.writingEvals === 'object') {
              loadedWritingEvals = { ...loadedWritingEvals, ...parsed.writingEvals };
            }
            if (parsed.flags) setFlaggedQuestionIds(new Set(parsed.flags));
            if (typeof parsed.timeLeft === 'number' && parsed.timeLeft > 0) {
              setTimeLeft(Math.min(maxDurationSeconds, parsed.timeLeft));
            }
            if (
              typeof parsed.activeSectionIdx === 'number' &&
              parsed.activeSectionIdx >= 0 &&
              parsed.activeSectionIdx < loadedExam.sections.length
            ) {
              const secIdx = parsed.activeSectionIdx;
              setActiveSectionIdx(secIdx);
              const sec = loadedExam.sections[secIdx];
              if (
                sec &&
                typeof parsed.activeTaskIdx === 'number' &&
                parsed.activeTaskIdx >= 0 &&
                parsed.activeTaskIdx < sec.tasks.length
              ) {
                const tskIdx = parsed.activeTaskIdx;
                setActiveTaskIdx(tskIdx);
                const tsk = sec.tasks[tskIdx];
                const validQuestions =
                  sec.type === 'listening' || sec.type === 'reading'
                    ? (tsk?.questions || []).filter(
                        (q) => typeof q === 'object' && q !== null && Array.isArray(q.options)
                      )
                    : [];
                if (
                  typeof parsed.activeQuestionIdx === 'number' &&
                  parsed.activeQuestionIdx >= 0 &&
                  (validQuestions.length === 0 || parsed.activeQuestionIdx < validQuestions.length)
                ) {
                  setActiveQuestionIdx(parsed.activeQuestionIdx);
                }
              }
            }
          } catch {
            // ignore
          }
        }
        setWritingEvals(loadedWritingEvals);
      } catch (err) {
        console.error('Lỗi khi tải đề thi:', err);
        setError('Không thể kết nối máy chủ để tải đề thi.');
      } finally {
        setLoading(false);
      }
    }

    if (examId) fetchExam();
  }, [draftStorageKey, examId, filterMode, skillParam, writingEvalsStorageKey]);

  // Tự động lưu tiến độ vào localStorage
  useEffect(() => {
    if (!exam || isCompleted) return;
    const draft = {
      examId,
      skill: skillParam || 'all',
      answers: userAnswers,
      writing: writingAnswers,
      writingEvals,
      flags: Array.from(flaggedQuestionIds),
      timeLeft,
      activeSectionIdx,
      activeTaskIdx,
      activeQuestionIdx,
      updatedAt: Date.now(),
    };
    localStorage.setItem(draftStorageKey, JSON.stringify(draft));
  }, [
    examId,
    skillParam,
    userAnswers,
    writingAnswers,
    writingEvals,
    flaggedQuestionIds,
    timeLeft,
    activeSectionIdx,
    activeTaskIdx,
    activeQuestionIdx,
    exam,
    draftStorageKey,
    isCompleted,
  ]);

  const examHasTasks = Boolean(exam?.sections.some((section) => section.tasks.length > 0));

  // Đếm ngược thời gian
  useEffect(() => {
    if (loading || isCompleted || !examHasTasks) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [examHasTasks, loading, isCompleted]);

  useEffect(() => {
    if (!loading && !isCompleted && examHasTasks && timeLeft === 0) {
      autoSubmitRef.current();
    }
  }, [examHasTasks, isCompleted, loading, timeLeft]);

  // Format thời gian MM:SS hoặc HH:MM:SS
  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Section & Task hiện tại
  const currentExam = isCompleted && reviewExam ? reviewExam : exam;
  const currentSection: VstepSection | undefined = currentExam?.sections[activeSectionIdx];
  const currentTask: VstepTask | undefined = currentSection?.tasks[activeTaskIdx];
  const currentQuestions: VstepQuestion[] =
    currentSection?.type === 'listening' || currentSection?.type === 'reading'
      ? (currentTask?.questions || []).filter(
          (question) => typeof question === 'object' && question !== null && Array.isArray(question.options)
        )
      : [];
  const currentQuestion: VstepQuestion | undefined = currentQuestions[activeQuestionIdx];
  const currentQuestionKey = currentQuestion ? getVstepQuestionKey(currentQuestion) : '';
  const currentOnDemandItem = currentQuestionKey ? onDemandExplanations[currentQuestionKey] : undefined;
  const currentRevealedAnswer = isCompleted
    ? currentQuestion?.answer
    : currentOnDemandItem?.answer;
  const isCurrentQuestionRevealed = Boolean(
    isCompleted ||
      (currentQuestion && (typeof currentRevealedAnswer === 'number' || Boolean(currentOnDemandItem)))
  );

  // Danh sách toàn bộ câu hỏi để hiển thị Question Palette
  const allFlattenedQuestions = useMemo(() => {
    if (!currentExam) return [];
    const list: Array<{
      q: VstepQuestion;
      sectionIdx: number;
      taskIdx: number;
      qIdx: number;
      globalNumber: number;
      sectionType: VstepSkillType;
      partLabel: string;
    }> = [];

    let count = 1;
    currentExam.sections.forEach((sec, sIdx) => {
      if (sec.type !== 'listening' && sec.type !== 'reading') return;
      sec.tasks.forEach((tsk, tIdx) => {
        if (tsk.questions) {
          tsk.questions.forEach((q, qIdx) => {
            if (typeof q !== 'object' || q === null || !Array.isArray(q.options)) return;
            list.push({
              q,
              sectionIdx: sIdx,
              taskIdx: tIdx,
              qIdx,
              globalNumber: count++,
              sectionType: sec.type,
              partLabel: `${sec.label} - ${tsk.id?.toUpperCase() || `P${tIdx + 1}`}`,
            });
          });
        }
      });
    });

    return list;
  }, [currentExam]);

  const answeredQuestionCount = useMemo(
    () =>
      allFlattenedQuestions.filter(({ q }) => {
        const key = getVstepQuestionKey(q);
        return typeof userAnswers[key] === 'number' || typeof userAnswers[q.id] === 'number';
      }).length,
    [allFlattenedQuestions, userAnswers]
  );

  const currentAudioSrc = currentTask?.media?.audio;

  // Điều khiển Play / Pause an toàn
  const toggleAudioPlay = () => {
    if (!audioRef.current || !currentAudioSrc) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      setIsAudioLoading(true);
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          setIsAudioLoading(false);
          setAudioError(null);
        })
        .catch((err) => {
          console.warn('Audio play failed:', err);
          setIsPlaying(false);
          setIsAudioLoading(false);
          if (err.name === 'NotAllowedError') {
            toast.info('Trình duyệt yêu cầu tương tác để phát âm thanh.');
          } else {
            setAudioError('Không thể phát âm thanh. Vui lòng bấm thử lại.');
          }
        });
    }
  };

  // Thử lại khi gặp sự cố tải audio
  const handleAudioRetry = () => {
    if (!audioRef.current || !currentAudioSrc) return;
    setAudioError(null);
    setIsAudioLoading(true);
    audioRef.current.src = currentAudioSrc;
    audioRef.current.load();
    audioRef.current
      .play()
      .then(() => {
        setIsPlaying(true);
        setIsAudioLoading(false);
      })
      .catch((e) => {
        console.error('Retry play failed:', e);
        setIsPlaying(false);
        setIsAudioLoading(false);
        setAudioError('Không thể tải tệp âm thanh. Vui lòng kiểm tra kết nối.');
      });
  };

  // Thay đổi tốc độ phát
  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  };

  // Tua lùi / tiến
  const handleSeekDelta = (seconds: number) => {
    if (!audioRef.current) return;
    const target = Math.max(0, Math.min(audioDuration || 0, audioRef.current.currentTime + seconds));
    audioRef.current.currentTime = target;
    setCurrentTime(target);
  };

  // Bật/tắt âm thanh
  const toggleAudioMute = () => {
    if (!audioRef.current) return;
    const next = !isAudioMuted;
    setIsAudioMuted(next);
    audioRef.current.muted = next;
    if (!next && audioVolume === 0) {
      setAudioVolume(1.0);
      audioRef.current.volume = 1.0;
    }
  };

  // Thay đổi âm lượng
  const handleVolumeChange = (vol: number) => {
    setAudioVolume(vol);
    if (audioRef.current) {
      audioRef.current.volume = vol;
      audioRef.current.muted = vol === 0;
    }
    setIsAudioMuted(vol === 0);
  };

  // Chọn đáp án
  const handleSelectOption = (questionId: string, optionIdx: number) => {
    if (isCompleted || onDemandExplanations[questionId]) return;
    if (!hasTrackedStartRef.current) {
      hasTrackedStartRef.current = true;
      trackFeatureEvent({
        feature: 'vstep',
        eventType: 'start',
        mode: exam?.id.startsWith('vstep-practice-') ? 'practice' : 'exam',
        meta: { examId, trigger: 'answer' },
      });
    }
    setUserAnswers((prev) => ({
      ...prev,
      [questionId]: optionIdx,
    }));
  };

  // Gắn cờ Flag
  const handleToggleFlag = (questionId: string) => {
    setFlaggedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  // Nhảy tới câu hỏi bất kỳ
  const jumpToQuestion = (sIdx: number, tIdx: number, qIdx: number) => {
    setActiveSectionIdx(sIdx);
    setActiveTaskIdx(tIdx);
    setActiveQuestionIdx(qIdx);
    setMobileActiveTab('questions');
    setPaletteOpen(false);
  };

  // Chấm điểm bài viết VSTEP Writing theo Rubric 4 tiêu chí
  const handleEvaluateWriting = async (task: VstepTask) => {
    const taskId = task.id || 'part1';
    const text = (writingAnswers[taskId] || '').trim();
    const wordCount = text ? text.split(/\s+/).length : 0;
    if (wordCount < 5) {
      toast.error('Bài viết cần tối thiểu 5 từ để chấm điểm nhận xét.');
      return;
    }
    setEvaluatingWritingTaskId(taskId);
    try {
      const promptText = [task.title, task.content, task.description]
        .filter(Boolean)
        .map((s) => stripHtmlTags(String(s)))
        .join('\n');
      const res = await fetch('/api/vstep/writing-eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examType: 'vstep',
          taskId,
          taskTitle: task.title ? stripHtmlTags(task.title) : taskId.toUpperCase(),
          prompt: promptText,
          minWords: task.minWords || (taskId === 'part1' ? 120 : 250),
          text,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.evaluation) {
        throw new Error(data.error || 'Không thể chấm bài viết lúc này.');
      }
      setWritingEvals((prev) => {
        const next = { ...prev, [taskId]: data.evaluation as WritingEvalResult };
        try {
          localStorage.setItem(writingEvalsStorageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      toast.success('Đã hoàn tất chấm điểm & nhận xét bài viết VSTEP!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối khi chấm bài viết.';
      toast.error(msg);
    } finally {
      setEvaluatingWritingTaskId(null);
    }
  };

  // Xem giải thích từng câu theo yêu cầu (On-Demand Explain) khi luyện tập đơn kỹ năng
  const handleExplainQuestion = async (question: VstepQuestion) => {
    const qKey = getVstepQuestionKey(question);
    if (onDemandExplanations[qKey] || explainingQuestionKey === qKey) return;
    setExplainingQuestionKey(qKey);
    try {
      const res = await fetch('/api/vstep/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: examId,
          questionId: qKey,
          sessionToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Không thể tải giải thích cho câu hỏi này.');
        return;
      }
      setOnDemandExplanations((prev) => ({
        ...prev,
        [qKey]: {
          answer: typeof data.answer === 'number' ? data.answer : undefined,
          explanationVi: data.explanationVi || 'Chưa có giải thích chi tiết cho câu hỏi này.',
          tapescript: data.tapescript || null,
        },
      }));
    } catch {
      toast.error('Không thể kết nối máy chủ để tải giải thích.');
    } finally {
      setExplainingQuestionKey(null);
    }
  };

  const submitExam = async () => {
    if (submissionStartedRef.current || isSubmitting || !exam) return;
    submissionStartedRef.current = true;
    setIsSubmitting(true);
    setSubmitModalOpen(false);

    try {
      const practiceSkill = exam.id.startsWith('vstep-practice-') ? exam.sections[0]?.type : undefined;
      const isPracticeSession = practiceSkill === 'listening' || practiceSkill === 'reading';
      const res = await authFetch('/api/vstep/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-LingoPro-Request': '1' },
        body: JSON.stringify({
          testId: examId,
          examMode: isPracticeSession ? 'practice' : 'full_simulation',
          practiceSkill: isPracticeSession ? practiceSkill : undefined,
          answers: userAnswers,
          questionIds: allFlattenedQuestions.map((item) => getVstepQuestionKey(item.q)),
          writingSubmissions: writingAnswers,
          sessionToken,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        toast.error(data.error || 'Có lỗi khi nộp bài.');
        submissionStartedRef.current = false;
        setIsSubmitting(false);
        return;
      }

      setScoreResult(data.scoreResult);
      setReviewExam(data.reviewExam);
      setIsCompleted(true);
      trackFeatureEvent({
        feature: 'vstep',
        eventType: 'complete',
        mode: isPracticeSession ? 'practice' : 'exam',
        meta: {
          examId,
          overallScore: data.scoreResult?.overallScore ?? null,
          cefrLevel: data.scoreResult?.cefrLevel ?? null,
        },
      });

      // Cập nhật lịch sử câu hỏi vào localStorage
      const historyItems: Array<{
        questionId: string;
        skill: VstepSkillType;
        part: string;
        isCorrect: boolean;
        selectedOption?: number;
        examId?: string;
      }> = [];

      for (const section of data.reviewExam.sections) {
        for (const task of section.tasks) {
          if (task.questions) {
            for (const q of task.questions) {
              const questionKey = getVstepQuestionKey(q);
              const uAns = userAnswers[questionKey] ?? userAnswers[q.id];
              historyItems.push({
                questionId: questionKey,
                skill: section.type,
                part: task.id || 'part1',
                isCorrect: uAns === q.answer,
                selectedOption: uAns,
                examId,
              });
            }
          }
        }
      }

      batchRecordVstepAnswers(historyItems);

      // Ghi nhận lịch sử đề thi vào localStorage
      const lCorrect = data.scoreResult.listeningCorrect || 0;
      const rCorrect = data.scoreResult.readingCorrect || 0;
      const lTotal =
        data.scoreResult.listeningTotal ||
        (exam.sections.find((s: VstepSection) => s.type === 'listening')?.tasks.reduce((a: number, t: VstepTask) => a + (t.questions?.length || 0), 0) || 0);
      const rTotal =
        data.scoreResult.readingTotal ||
        (exam.sections.find((s: VstepSection) => s.type === 'reading')?.tasks.reduce((a: number, t: VstepTask) => a + (t.questions?.length || 0), 0) || 0);
      const totalQuestionsCount = Math.max(1, lTotal + rTotal);
      const totalCorrect = lCorrect + rCorrect;
      const accuracyRate = Math.round((totalCorrect / totalQuestionsCount) * 100);

      recordVstepExamAttempt({
        examId,
        examTitle: exam.title,
        category:
          exam.category ||
          (exam.sections.length > 1 ? 'full_mock' : exam.sections[0]?.type || 'listening'),
        completedAt: new Date().toISOString(),
        durationSeconds: (exam.duration || 172) * 60 - Math.max(0, timeLeft),
        overallScore: data.scoreResult.overallScore,
        cefrLevel: data.scoreResult.cefrLevel,
        accuracyRate,
        totalQuestionsAnswered: Object.keys(userAnswers).length,
        totalQuestionsCorrect: totalCorrect,
        listeningScore: data.scoreResult.listeningScore,
        readingScore: data.scoreResult.readingScore,
        writingScore: data.scoreResult.writingScore,
        speakingScore: data.scoreResult.speakingScore,
        listeningCorrect: data.scoreResult.listeningCorrect,
        readingCorrect: data.scoreResult.readingCorrect,
        targetLevel: exam.targetLevel || 'B2',
      });

      localStorage.removeItem(draftStorageKey);
      localStorage.removeItem(`vstep_draft_${examId}`);
      toast.success('Nộp bài thành công! Bảng điểm VSTEP đã sẵn sàng.');
    } catch (err) {
      console.error('Lỗi nộp bài:', err);
      toast.error('Không thể kết nối máy chủ để nộp bài.');
      submissionStartedRef.current = false;
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    autoSubmitRef.current = () => {
      toast.warning('Đã hết thời gian làm bài! Hệ thống đang tự động nộp bài...');
      void submitExam();
    };
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-slate-500">Đang khởi tạo phòng thi máy tính VSTEP...</p>
        </div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-center space-y-4 shadow-sm">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Không Thể Tải Đề Thi</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{error}</p>
          <Link
            href="/vstep"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay Lại Danh Mục
          </Link>
        </div>
      </div>
    );
  }

  if (!examHasTasks) {
    const isMistakeMode = filterMode === 'mistakes';
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-lg w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 text-center space-y-5 shadow-sm">
          <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto" />
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {isMistakeMode ? 'Không còn câu sai cần ôn' : 'Bạn đã hoàn thành toàn bộ câu mới'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isMistakeMode
                ? 'Hiện không có câu trả lời sai nào trong lịch sử của bạn cho bộ luyện tập này.'
                : 'Chế độ “Chưa từng làm” không lặp lại câu cũ. Bạn có thể luyện ngẫu nhiên hoặc quay lại danh mục.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2">
            <Link
              href={`/vstep/exam/${encodeURIComponent(examId)}?filter=all_random${skillParam ? `&skill=${encodeURIComponent(skillParam)}` : ''}`}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700"
            >
              <Layers className="w-4 h-4" /> Luyện ngẫu nhiên
            </Link>
            <Link
              href="/vstep"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="w-4 h-4" /> Về danh mục
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const supportsQuestionFilter =
    exam.sections.length === 1 &&
    (exam.sections[0]?.type === 'listening' || exam.sections[0]?.type === 'reading');

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* ── HEADER PHÒNG THI STICKY TECHNICAL MINIMALIST ── */}
      <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-3 shadow-sm select-none">
        <div className="flex min-w-0 w-full md:w-auto items-center gap-2 sm:gap-3">
          <Link
            href="/vstep"
            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
            title="Thoát phòng thi"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div className="min-w-0 flex-1 md:flex-none">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300 font-semibold">
                VSTEP TEST
              </span>
              {supportsQuestionFilter && filterMode === 'unseen' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded font-medium">
                  <ShieldCheck className="w-3 h-3" /> Chế độ: Chưa từng làm
                </span>
              )}
              {supportsQuestionFilter && filterMode === 'mistakes' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-1.5 py-0.5 rounded font-medium">
                  <RotateCcw className="w-3 h-3" /> Chế độ: Luyện câu sai
                </span>
              )}
              {supportsQuestionFilter && filterMode === 'all_random' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded font-medium">
                  <Layers className="w-3 h-3" /> Chế độ: Ngẫu nhiên
                </span>
              )}
              <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[calc(100vw-110px)] sm:max-w-md">
                {exam.title}
              </h1>
            </div>
          </div>
        </div>

        {/* Section Navigation Pills */}
        <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-md text-xs font-medium">
          {currentExam?.sections.map((sec, idx) => (
            <button
              key={sec.type}
              type="button"
              onClick={() => {
                setActiveSectionIdx(idx);
                setActiveTaskIdx(0);
                setActiveQuestionIdx(0);
              }}
              className={`px-3 py-1 rounded transition-colors ${
                activeSectionIdx === idx
                  ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* Đồng hồ + Điều khiển Question Palette + Nộp bài */}
        <div className="flex w-full md:w-auto items-center justify-between md:justify-start gap-2">
          {!isCompleted && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-mono font-bold tabular-nums ${
                timeLeft < 300
                  ? 'bg-rose-50 border-rose-300 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 animate-pulse'
                  : 'bg-slate-100 border-slate-200 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{formatTime(timeLeft)}</span>
            </div>
          )}

          {/* Nút bật Palette */}
          <button
            type="button"
            onClick={() => setPaletteOpen(!paletteOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-mono font-medium text-slate-700 dark:text-slate-300"
          >
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Câu hỏi:</span>
            <span className="font-bold text-blue-600">{answeredQuestionCount}/{allFlattenedQuestions.length}</span>
          </button>

          {!isCompleted ? (
            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              className="px-3.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nộp Bài</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => router.push('/vstep')}
              className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              Hoàn Thành
            </button>
          )}
        </div>
      </header>

      {/* Mobile section switcher: full mocks must allow moving across all 4 skills. */}
      {currentExam && currentExam.sections.length > 1 && (
        <div className="md:hidden flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 scrollbar-none select-none">
          {currentExam.sections.map((sec, idx) => (
            <button
              key={`mobile-${sec.type}`}
              type="button"
              onClick={() => {
                setActiveSectionIdx(idx);
                setActiveTaskIdx(0);
                setActiveQuestionIdx(0);
              }}
              className={`shrink-0 px-3 py-1.5 rounded-md border text-[11px] font-medium transition-colors ${
                activeSectionIdx === idx
                  ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>
      )}

      {/* ── MÀN HÌNH BÁO CÁO KẾT QUẢ KHI NỘP BÀI ── */}
      {isCompleted && scoreResult && (
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm">
          <div className="max-w-5xl mx-auto space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[11px] font-mono uppercase text-slate-400">Kết quả khảo thí chính thức</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Chứng Nhận Năng Lực VSTEP B1-B2-C1
                </h2>
              </div>

              {/* CEFR Level Box */}
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-2xl sm:text-3xl font-mono font-black text-blue-600">
                    {scoreResult.overallScore.toFixed(1)} <span className="text-xs text-slate-400">/ 10</span>
                  </div>
                  <div className="text-xs font-bold text-slate-500 uppercase">Điểm quy đổi MOET</div>
                </div>

                <div className={`px-4 py-2 rounded-lg border text-center font-mono font-bold ${getCefrDescription(scoreResult.cefrLevel).colorClass}`}>
                  <div className="text-lg leading-none">{scoreResult.cefrLevel}</div>
                  <div className="text-[10px] uppercase mt-0.5">Xếp Bậc</div>
                </div>
              </div>
            </div>

            {/* Sub-skill scores */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px] uppercase">Nghe (Listening)</span>
                <span className="text-base font-bold text-slate-800 dark:text-slate-200">
                  {scoreResult.listeningScore?.toFixed(1) ?? 'N/A'}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  {scoreResult.listeningCorrect} / {scoreResult.listeningTotal} câu
                </span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px] uppercase">Đọc (Reading)</span>
                <span className="text-base font-bold text-slate-800 dark:text-slate-200">
                  {scoreResult.readingScore?.toFixed(1) ?? 'N/A'}
                </span>
                <span className="text-[11px] text-slate-400 block">
                  {scoreResult.readingCorrect} / {scoreResult.readingTotal} câu
                </span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px] uppercase">Viết (Writing)</span>
                <span className="text-base font-bold text-slate-800 dark:text-slate-200">
                  {Object.keys(writingAnswers).length > 0 ? 'Đã ghi nhận' : 'Chưa làm'}
                </span>
                <span className="text-[11px] text-slate-400 block">Task 1 & Task 2</span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px] uppercase">Đánh giá chung</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block truncate">
                  {getCefrDescription(scoreResult.cefrLevel).badgeVi}
                </span>
                <span className="text-[10px] text-emerald-600 font-semibold">Đã lưu lịch sử</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Thanh chuyển đổi Đề bài / Câu hỏi trên thiết bị di động (tránh 3 thanh cuộn lồng nhau) */}
      <div className="md:hidden flex border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 gap-2 select-none">
        <button
          type="button"
          onClick={() => setMobileActiveTab('stimulus')}
          className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileActiveTab === 'stimulus'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          {currentSection?.type === 'listening' ? (
            <Headphones className="w-3.5 h-3.5" />
          ) : (
            <BookOpen className="w-3.5 h-3.5" />
          )}
          <span>Đề bài ({currentTask?.id?.toUpperCase() || `P${activeTaskIdx + 1}`})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileActiveTab('questions')}
          className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileActiveTab === 'questions'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>
            {currentSection?.type === 'writing'
              ? 'Làm bài viết'
              : currentSection?.type === 'speaking'
              ? 'Hướng dẫn nói'
              : `Câu hỏi (${currentQuestions.length > 0 ? `${activeQuestionIdx + 1}/${currentQuestions.length}` : 0})`}
          </span>
        </button>
      </div>

      {/* ── BỐ CỤC CHÍNH SPLIT-PANE 2 CỘT TỐI ƯU ── */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        {/* ── CỘT TRÁI: STIMULUS (TÀI LIỆU BÀI ĐỌC / AUDIO / ĐỀ BÀI) ── */}
        <div
          className={`${
            mobileActiveTab === 'stimulus' ? 'block' : 'hidden'
          } md:block w-full md:w-1/2 border-r border-slate-200 dark:border-slate-800 p-4 sm:p-6 overflow-y-auto bg-white dark:bg-slate-900 md:max-h-[calc(100vh-60px)]`}
        >
          {currentSection && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="text-xs font-mono font-bold uppercase text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                  {currentSection.type === 'listening' && <Headphones className="w-4 h-4" />}
                  {currentSection.type === 'reading' && <BookOpen className="w-4 h-4" />}
                  {currentSection.type === 'writing' && <PenTool className="w-4 h-4" />}
                  {currentSection.type === 'speaking' && <Mic className="w-4 h-4" />}
                  {currentSection.label} — {currentTask?.id?.toUpperCase() || `Phần ${activeTaskIdx + 1}`}
                </span>

                {currentSection.tasks.length > 1 && (
                  <div className="flex items-center gap-1">
                    {currentSection.tasks.map((_, tIdx) => (
                      <button
                        key={tIdx}
                        type="button"
                        onClick={() => {
                          setActiveTaskIdx(tIdx);
                          setActiveQuestionIdx(0);
                        }}
                        className={`px-2 py-0.5 text-xs font-mono rounded ${
                          activeTaskIdx === tIdx
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        P{tIdx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Instructions */}
              {currentTask?.instructions && (
                <div
                  className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded text-xs text-slate-600 dark:text-slate-300 italic border border-slate-200 dark:border-slate-700"
                  dangerouslySetInnerHTML={{ __html: currentTask.instructions }}
                />
              )}

              {/* LISTENING: Audio Player CDN */}
              {currentSection.type === 'listening' && currentTask?.media?.audio && (
                <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 shadow-xs">
                  {/* Top Bar: Title + Speed selector */}
                  <div className="flex items-center justify-between text-xs font-mono select-none">
                    <div className="flex items-center gap-2">
                      <div className="p-1 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300">
                        <Headphones className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        Bài Nghe VSTEP — {currentTask.id?.toUpperCase() || `Phần ${activeTaskIdx + 1}`}
                      </span>
                    </div>

                    {/* Speed Selector Pills */}
                    <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-700/60 p-0.5 rounded-md text-[11px]">
                      {[0.75, 1.0, 1.25, 1.5].map((speed) => (
                        <button
                          key={speed}
                          type="button"
                          onClick={() => handleSpeedChange(speed)}
                          className={`px-1.5 py-0.5 rounded transition-colors ${
                            playbackSpeed === speed
                              ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 font-bold shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {speed}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <audio
                    key={currentAudioSrc}
                    ref={audioRef}
                    src={currentAudioSrc}
                    onLoadStart={() => {
                      setIsPlaying(false);
                      setCurrentTime(0);
                      setAudioDuration(0);
                      setAudioError(null);
                      setIsAudioLoading(true);
                    }}
                    onTimeUpdate={() => {
                      if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
                    }}
                    onLoadedMetadata={() => {
                      if (audioRef.current) {
                        audioRef.current.playbackRate = playbackSpeed;
                        audioRef.current.volume = isAudioMuted ? 0 : audioVolume;
                        audioRef.current.muted = isAudioMuted;
                        setAudioDuration(audioRef.current.duration);
                        setIsAudioLoading(false);
                        setAudioError(null);
                      }
                    }}
                    onCanPlay={() => setIsAudioLoading(false)}
                    onWaiting={() => setIsAudioLoading(true)}
                    onPlaying={() => {
                      setIsPlaying(true);
                      setIsAudioLoading(false);
                    }}
                    onPause={() => setIsPlaying(false)}
                    onEnded={() => setIsPlaying(false)}
                    onError={() => {
                      setIsPlaying(false);
                      setIsAudioLoading(false);
                      setAudioError('Không thể tải file âm thanh bài nghe. Vui lòng bấm thử lại.');
                    }}
                    preload="auto"
                  />

                  {/* Error Notification with Retry */}
                  {audioError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300 select-none">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                        <span>{audioError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleAudioRetry}
                        className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1 text-[11px] shadow-xs cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Thử lại
                      </button>
                    </div>
                  )}

                  {/* Main Audio Controls */}
                  <div className="flex items-center gap-2.5 select-none">
                    {/* Play / Pause button */}
                    <button
                      type="button"
                      onClick={toggleAudioPlay}
                      className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-sm active:scale-95 cursor-pointer shrink-0 disabled:opacity-50"
                      title={isPlaying ? 'Tạm dừng bài nghe' : 'Phát bài nghe'}
                      disabled={isAudioLoading}
                    >
                      {isAudioLoading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>

                    {/* Seek -5s */}
                    <button
                      type="button"
                      onClick={() => handleSeekDelta(-5)}
                      className="p-1.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 text-[11px] font-mono"
                      title="Lùi 5 giây"
                    >
                      -5s
                    </button>

                    {/* Seek range slider */}
                    <input
                      type="range"
                      min={0}
                      max={audioDuration || 100}
                      step={0.1}
                      value={currentTime}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setCurrentTime(val);
                        if (audioRef.current) audioRef.current.currentTime = val;
                      }}
                      className="flex-1 h-1.5 bg-slate-300 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />

                    {/* Seek +5s */}
                    <button
                      type="button"
                      onClick={() => handleSeekDelta(5)}
                      className="p-1.5 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 text-[11px] font-mono"
                      title="Tiến 5 giây"
                    >
                      +5s
                    </button>

                    {/* Time Counter */}
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                      {formatTime(Math.floor(currentTime))} / {formatTime(Math.floor(audioDuration))}
                    </div>

                    {/* Volume Mute & Slider */}
                    <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={toggleAudioMute}
                        className="p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                        title={isAudioMuted ? 'Bật âm lượng' : 'Tắt âm'}
                      >
                        {isAudioMuted || audioVolume === 0 ? (
                          <VolumeX className="w-4 h-4 text-rose-500" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isAudioMuted ? 0 : audioVolume}
                        onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                        className="w-16 h-1 bg-slate-300 dark:bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        title={`Âm lượng: ${Math.round((isAudioMuted ? 0 : audioVolume) * 100)}%`}
                      />
                    </div>
                  </div>

                  {/* Tapescript khi xem lại bài hoặc khi mở giải thích từng câu */}
                  {(() => {
                    const activeExplainTapescript = currentQuestion
                      ? onDemandExplanations[getVstepQuestionKey(currentQuestion)]?.tapescript
                      : null;
                    const resolvedTapescript =
                      (isCompleted ? currentTask.tapescript : null) || activeExplainTapescript;
                    if (!resolvedTapescript) return null;
                    return (
                      <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-2">
                          📜 Tapescript Bài Nghe:
                        </span>
                        <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 p-3 rounded border border-slate-200 dark:border-slate-700 whitespace-pre-line font-sans select-text">
                          <ExamInteractiveText text={stripHtmlTags(resolvedTapescript)} enabled={true} />
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* READING: Passage Text */}
              {currentSection.type === 'reading' && currentTask?.passage && (
                <div className="space-y-3">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-1 select-text">
                    {isCurrentQuestionRevealed ? (
                      <ExamInteractiveText text={stripHtmlTags(currentTask.passage.title)} enabled={true} />
                    ) : (
                      currentTask.passage.title
                    )}
                  </h3>
                  {isCurrentQuestionRevealed ? (
                    <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 space-y-3 font-serif whitespace-pre-line select-text">
                      <ExamInteractiveText text={stripHtmlTags(currentTask.passage.text)} enabled={true} />
                    </div>
                  ) : (
                    <div
                      className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 space-y-3 font-serif select-text"
                      dangerouslySetInnerHTML={{ __html: currentTask.passage.text }}
                    />
                  )}
                </div>
              )}

              {/* WRITING: Task Prompt */}
              {currentSection.type === 'writing' && currentTask && (
                <div className="space-y-4">
                  {currentTask.title && (
                    isCompleted ? (
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 whitespace-pre-line select-text">
                        <ExamInteractiveText text={stripHtmlTags(currentTask.title)} enabled={true} />
                      </div>
                    ) : (
                      <div
                        className="text-sm font-semibold text-slate-800 dark:text-slate-200 select-text"
                        dangerouslySetInnerHTML={{ __html: currentTask.title }}
                      />
                    )
                  )}
                  {currentTask.content && (
                    isCompleted ? (
                      <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line select-text">
                        <ExamInteractiveText text={stripHtmlTags(currentTask.content)} enabled={true} />
                      </div>
                    ) : (
                      <div
                        className="p-4 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed select-text"
                        dangerouslySetInnerHTML={{ __html: currentTask.content }}
                      />
                    )
                  )}
                  {currentTask.description && (
                    <p className="text-xs text-slate-500 italic select-text">
                      {isCompleted ? (
                        <ExamInteractiveText text={stripHtmlTags(currentTask.description)} enabled={true} />
                      ) : (
                        currentTask.description
                      )}
                    </p>
                  )}
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded border border-blue-200 dark:border-blue-800 text-xs font-mono text-blue-800 dark:text-blue-300">
                    Yêu cầu: Viết tối thiểu <strong>{currentTask.minWords || 120} từ</strong> trong khoảng <strong>{currentTask.id === 'part1' ? '20' : '40'} phút</strong>.
                  </div>
                  {(isCompleted || Boolean(skillParam)) && currentTask.suggestion && (
                    <div className="mt-3 space-y-2">
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowWritingSuggestion((prev) => ({
                              ...prev,
                              [currentTask.id || 'part1']: !prev[currentTask.id || 'part1'],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {showWritingSuggestion[currentTask.id || 'part1']
                              ? 'Ẩn bài mẫu / gợi ý dàn bài'
                              : 'Xem bài mẫu / gợi ý dàn bài'}
                          </span>
                        </button>
                      )}
                      {(isCompleted || showWritingSuggestion[currentTask.id || 'part1']) && (
                        <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded border border-emerald-200 dark:border-emerald-800">
                          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block mb-1">
                            Bài mẫu / Gợi ý dàn bài:
                          </span>
                          <div
                            className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: currentTask.suggestion }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SPEAKING: Prompt */}
              {currentSection.type === 'speaking' && currentTask && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    Chủ đề Nói: {currentTask.type?.toUpperCase()}
                  </h3>
                  {currentTask.questions && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-600 uppercase">Câu hỏi gợi ý:</span>
                      <ul className="list-disc pl-5 text-xs text-slate-700 dark:text-slate-300 space-y-1 select-text">
                        {currentTask.questions.map((qText, idx) => {
                          const rawQ = typeof qText === 'string' ? qText : qText.question;
                          return (
                            <li key={idx}>
                              <ExamInteractiveText text={stripHtmlTags(rawQ)} enabled={isCompleted} />
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                  {currentTask.suggestion && (
                    <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                      <span className="text-xs font-bold text-slate-700 block mb-1">Gợi ý trả lời:</span>
                      <div
                        className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: currentTask.suggestion }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── CỘT PHẢI: CÂU HỎI TRẮC NGHIỆM HOẶC KHUNG SOẠN THẢO VIẾT ── */}
        <div
          className={`${
            mobileActiveTab === 'questions' ? 'flex' : 'hidden'
          } md:flex w-full md:w-1/2 p-4 sm:p-6 overflow-y-auto md:max-h-[calc(100vh-60px)] flex-col justify-between`}
        >
          {currentSection?.type === 'writing' ? (
            /* Khung Soạn Thảo Cho Phần Thi Viết */
            <div className="flex flex-col h-full space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Bài Viết Của Bạn — {currentTask?.id?.toUpperCase()}
                </span>
                {(() => {
                  const taskId = currentTask?.id || 'part1';
                  const essay = writingAnswers[taskId] || '';
                  const words = essay.trim() ? essay.trim().split(/\s+/).length : 0;
                  const minReq = currentTask?.minWords || 120;
                  const isMet = words >= minReq;
                  return (
                    <div className="flex items-center gap-2">
                      <span className={`font-semibold ${isMet ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {words} / {minReq} từ {isMet && '✓ Đủ độ dài'}
                      </span>
                      {currentTask && (
                        <button
                          type="button"
                          disabled={words < 5 || evaluatingWritingTaskId === taskId}
                          onClick={() => void handleEvaluateWriting(currentTask)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-mono font-bold border transition-colors ${
                            words >= 5 && evaluatingWritingTaskId !== taskId
                              ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700 cursor-pointer'
                              : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {evaluatingWritingTaskId === taskId
                              ? 'Đang chấm bài...'
                              : writingEvals[taskId]
                                ? 'Chấm lại (Rubric VSTEP)'
                                : 'Chấm điểm & Nhận xét'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              <textarea
                value={writingAnswers[currentTask?.id || 'part1'] || ''}
                onChange={(e) => {
                  if (isCompleted) return;
                  const val = e.target.value;
                  if (!hasTrackedStartRef.current && val.trim().length >= 5) {
                    hasTrackedStartRef.current = true;
                    trackFeatureEvent({
                      feature: 'vstep',
                      eventType: 'start',
                      mode: exam?.id.startsWith('vstep-practice-') ? 'practice' : 'exam',
                      meta: { examId, trigger: 'writing' },
                    });
                  }
                  setWritingAnswers((prev) => ({
                    ...prev,
                    [currentTask?.id || 'part1']: val,
                  }));
                }}
                disabled={isCompleted}
                placeholder="Bắt đầu gõ bài luận hoặc thư của bạn tại đây bằng tiếng Anh... (Tự động lưu nháp khi gõ)"
                className="flex-1 w-full p-4 text-sm font-serif leading-relaxed bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y min-h-[260px]"
              />

              {/* Kết quả chấm bài Writing 4 tiêu chí VSTEP */}
              {currentTask && writingEvals[currentTask.id || 'part1'] && (() => {
                const evalData = writingEvals[currentTask.id || 'part1'];
                return (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-indigo-200 dark:border-indigo-900 rounded-lg space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5 font-mono font-bold text-indigo-900 dark:text-indigo-200">
                        <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span>NHẬN XÉT BÀI VIẾT VSTEP (4 TIÊU CHÍ MOET)</span>
                      </div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="px-2 py-0.5 bg-indigo-600 text-white font-bold rounded">
                          {evalData.overallScore.toFixed(1)} / 10.0
                        </span>
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-800 rounded">
                          Band: {evalData.cefrBand}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                        <div className="flex items-center justify-between font-mono font-bold text-slate-700 dark:text-slate-200 mb-1">
                          <span>1. Task Fulfillment</span>
                          <span className="text-indigo-600 dark:text-indigo-400">{evalData.criteria.taskFulfillment.score.toFixed(1)}/10</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {evalData.criteria.taskFulfillment.feedback}
                        </p>
                      </div>
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                        <div className="flex items-center justify-between font-mono font-bold text-slate-700 dark:text-slate-200 mb-1">
                          <span>2. Organization</span>
                          <span className="text-indigo-600 dark:text-indigo-400">{evalData.criteria.organization.score.toFixed(1)}/10</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {evalData.criteria.organization.feedback}
                        </p>
                      </div>
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                        <div className="flex items-center justify-between font-mono font-bold text-slate-700 dark:text-slate-200 mb-1">
                          <span>3. Vocabulary</span>
                          <span className="text-indigo-600 dark:text-indigo-400">{evalData.criteria.vocabulary.score.toFixed(1)}/10</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {evalData.criteria.vocabulary.feedback}
                        </p>
                      </div>
                      <div className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded">
                        <div className="flex items-center justify-between font-mono font-bold text-slate-700 dark:text-slate-200 mb-1">
                          <span>4. Grammar</span>
                          <span className="text-indigo-600 dark:text-indigo-400">{evalData.criteria.grammar.score.toFixed(1)}/10</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {evalData.criteria.grammar.feedback}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="space-y-1">
                        <div className="font-mono font-bold text-[11px] text-emerald-700 dark:text-emerald-400 uppercase">
                          ✓ Điểm mạnh:
                        </div>
                        <ul className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside">
                          {evalData.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-1">
                        <div className="font-mono font-bold text-[11px] text-amber-700 dark:text-amber-400 uppercase">
                          ⚡ Cần cải thiện:
                        </div>
                        <ul className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside">
                          {evalData.improvements.map((imp, i) => (
                            <li key={i}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : currentSection?.type === 'speaking' ? (
            <div className="flex flex-col items-center justify-center min-h-[320px] text-center px-6 space-y-3">
              <Mic className="w-9 h-9 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Trả lời thành tiếng</h3>
              <p className="max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Đọc câu hỏi ở khung đề bên trái và trả lời theo thời lượng của từng phần. Dùng các nút Phần ở phía trên để chuyển giữa Part 1, Part 2 và Part 3.
              </p>
              <Link
                href="/vstep/speaking"
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 underline underline-offset-2"
              >
                Mở Speaking Lab để luyện ghi âm riêng
              </Link>
            </div>
          ) : currentQuestion ? (
            /* Giao Diện Câu Hỏi Trắc Nghiệm (Listening / Reading) */
            <div className="space-y-4">
              {/* Question Header */}
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                    Câu {activeQuestionIdx + 1} / {currentQuestions.length}
                  </span>
                  {flaggedQuestionIds.has(getVstepQuestionKey(currentQuestion)) && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-600 font-semibold">
                      <Flag className="w-3 h-3 fill-current" /> Đã gắn cờ
                    </span>
                  )}
                </div>

                {!isCompleted && (
                  <button
                    type="button"
                    onClick={() => handleToggleFlag(getVstepQuestionKey(currentQuestion))}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors ${
                      flaggedQuestionIds.has(getVstepQuestionKey(currentQuestion))
                        ? 'border-amber-400 text-amber-700 bg-amber-50 dark:bg-amber-950 dark:text-amber-300'
                        : 'border-slate-200 text-slate-500 hover:text-slate-800 dark:border-slate-700'
                    }`}
                  >
                    <Flag className={`w-3.5 h-3.5 ${flaggedQuestionIds.has(getVstepQuestionKey(currentQuestion)) ? 'fill-current' : ''}`} />
                    <span>Gắn cờ</span>
                  </button>
                )}
              </div>

              {/* Question Text */}
              {isCurrentQuestionRevealed ? (
                <div className="text-sm font-semibold text-slate-900 dark:text-white leading-snug select-text">
                  <ExamInteractiveText text={stripHtmlTags(currentQuestion.question)} enabled={true} />
                </div>
              ) : (
                <div
                  className="text-sm font-semibold text-slate-900 dark:text-white leading-snug select-text"
                  dangerouslySetInnerHTML={{ __html: currentQuestion.question }}
                />
              )}

              {/* Options A, B, C, D */}
              <div role="radiogroup" aria-label="Các lựa chọn đáp án" className="space-y-2.5 pt-2">
                {currentQuestion.options.map((optText, optIdx) => {
                  const selectedAnswer = userAnswers[currentQuestionKey] ?? userAnswers[currentQuestion.id];
                  const isSelected = selectedAnswer === optIdx;
                  const revealedAnswer = currentRevealedAnswer;
                  const isRevealed = isCurrentQuestionRevealed;
                  const isCorrect = isRevealed && revealedAnswer === optIdx;
                  const isWrong = isRevealed && isSelected && !isCorrect;

                  let cardStyle = 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900';
                  if (isSelected && !isRevealed) {
                    cardStyle = 'border-blue-600 dark:border-blue-500 bg-blue-50/60 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 ring-1 ring-blue-600';
                  } else if (isCorrect) {
                    cardStyle = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500 font-bold';
                  } else if (isWrong) {
                    cardStyle = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 ring-1 ring-rose-500 line-through';
                  }

                  const optLetter = String.fromCharCode(65 + optIdx);

                  return (
                    <div
                      key={optIdx}
                      role="radio"
                      aria-checked={isSelected}
                      aria-disabled={isRevealed}
                      tabIndex={isRevealed ? -1 : 0}
                      onClick={(e) => {
                        if (isRevealed) return;
                        const target = e.target as HTMLElement | null;
                        if (
                          target?.closest?.('.exam-lookup-trigger') ||
                          target?.closest?.('.exam-lookup-card')
                        ) {
                          return;
                        }
                        const sel = typeof window !== 'undefined' ? window.getSelection() : null;
                        if (
                          sel &&
                          !sel.isCollapsed &&
                          sel.toString().trim().length > 0 &&
                          sel.anchorNode &&
                          e.currentTarget.contains(sel.anchorNode)
                        ) {
                          return;
                        }
                        handleSelectOption(currentQuestionKey, optIdx);
                      }}
                      onKeyDown={(e) => {
                        if (isRevealed) return;
                        const target = e.target as HTMLElement | null;
                        if (
                          target?.closest?.('.exam-lookup-trigger') ||
                          target?.closest?.('.exam-lookup-card')
                        ) {
                          return;
                        }
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectOption(currentQuestionKey, optIdx);
                        }
                      }}
                      className={`p-3 rounded-lg border flex items-start gap-3 transition-all ${
                        isRevealed ? 'cursor-default select-text' : 'cursor-pointer select-none'
                      } ${cardStyle}`}
                    >
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 mt-0.5 select-none ${
                        isSelected && !isRevealed
                          ? 'bg-blue-600 text-white'
                          : isCorrect
                          ? 'bg-emerald-600 text-white'
                          : isWrong
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}>
                        {optLetter}
                      </span>
                      <span className="text-xs sm:text-sm leading-relaxed">
                        {isRevealed ? (
                          <ExamInteractiveText text={stripHtmlTags(optText)} enabled={true} />
                        ) : (
                          <span dangerouslySetInnerHTML={{ __html: optText }} />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Nút Xem giải thích từng câu (On-Demand Explain) khi luyện đơn kỹ năng */}
              {supportsQuestionFilter && !isCompleted && (
                <div className="pt-1">
                  {!onDemandExplanations[getVstepQuestionKey(currentQuestion)] && (
                    <button
                      type="button"
                      disabled={explainingQuestionKey === getVstepQuestionKey(currentQuestion)}
                      onClick={() => handleExplainQuestion(currentQuestion)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors disabled:opacity-50"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>
                        {explainingQuestionKey === getVstepQuestionKey(currentQuestion)
                          ? 'Đang tải lời giải...'
                          : 'Kiểm tra đáp án & Giải thích câu này'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Lời giải chi tiết khi hoàn thành bài thi hoặc khi mở On-Demand Explain */}
              {(() => {
                const currentQuestionKey = getVstepQuestionKey(currentQuestion);
                const explanationText =
                  (isCompleted ? currentQuestion.explanationVi : null) ||
                  onDemandExplanations[currentQuestionKey]?.explanationVi;
                if (!explanationText) return null;
                return (
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-lg text-xs leading-relaxed text-blue-900 dark:text-blue-200 space-y-1">
                    <span className="font-bold flex items-center gap-1 text-blue-800 dark:text-blue-300">
                      <Info className="w-3.5 h-3.5" /> Giải thích chi tiết:
                    </span>
                    <div className="whitespace-pre-line select-text">
                      <p>{stripHtmlTags(explanationText)}</p>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 text-xs font-mono">
              Chưa có câu hỏi nào trong phần này.
            </div>
          )}

          {/* Navigation Buttons: Previous / Next (hỗ trợ chuyển mượt qua ranh giới giữa các Section) */}
          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-6 flex items-center justify-between select-none">
            <button
              type="button"
              disabled={activeQuestionIdx === 0 && activeTaskIdx === 0 && activeSectionIdx === 0}
              onClick={() => {
                if (activeQuestionIdx > 0) {
                  setActiveQuestionIdx(activeQuestionIdx - 1);
                } else if (activeTaskIdx > 0) {
                  const prevTask = currentSection?.tasks[activeTaskIdx - 1];
                  const prevQuestions =
                    currentSection?.type === 'listening' || currentSection?.type === 'reading'
                      ? (prevTask?.questions || []).filter(
                          (q) => typeof q === 'object' && q !== null && Array.isArray(q.options)
                        )
                      : [];
                  setActiveTaskIdx(activeTaskIdx - 1);
                  setActiveQuestionIdx(Math.max(0, prevQuestions.length - 1));
                } else if (activeSectionIdx > 0 && currentExam) {
                  const prevSectionIdx = activeSectionIdx - 1;
                  const prevSection = currentExam.sections[prevSectionIdx];
                  const prevTaskIdx = Math.max(0, (prevSection?.tasks.length || 1) - 1);
                  const prevTask = prevSection?.tasks[prevTaskIdx];
                  const prevQuestions =
                    prevSection?.type === 'listening' || prevSection?.type === 'reading'
                      ? (prevTask?.questions || []).filter(
                          (q) => typeof q === 'object' && q !== null && Array.isArray(q.options)
                        )
                      : [];
                  setActiveSectionIdx(prevSectionIdx);
                  setActiveTaskIdx(prevTaskIdx);
                  setActiveQuestionIdx(Math.max(0, prevQuestions.length - 1));
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Câu Trước
            </button>

            <button
              type="button"
              disabled={
                (currentQuestions.length === 0 || activeQuestionIdx >= currentQuestions.length - 1) &&
                activeTaskIdx >= (currentSection?.tasks.length || 1) - 1 &&
                activeSectionIdx >= (currentExam?.sections.length || 1) - 1
              }
              onClick={() => {
                if (activeQuestionIdx < currentQuestions.length - 1) {
                  setActiveQuestionIdx(activeQuestionIdx + 1);
                } else if (activeTaskIdx < (currentSection?.tasks.length || 1) - 1) {
                  setActiveTaskIdx(activeTaskIdx + 1);
                  setActiveQuestionIdx(0);
                } else if (activeSectionIdx < (currentExam?.sections.length || 1) - 1) {
                  setActiveSectionIdx(activeSectionIdx + 1);
                  setActiveTaskIdx(0);
                  setActiveQuestionIdx(0);
                }
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
            >
              Câu Kế Tiếp <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── QUESTION PALETTE MATRIX DRAWER / MODAL ── */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 select-none">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Bảng Điều Hướng Câu Hỏi Toàn Diện
                </h3>
                <p className="text-xs text-slate-500">Nhấp vào số câu để chuyển ngay lập tức.</p>
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {/* Trạng thái màu ghi chú */}
            <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 text-xs font-mono">
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border border-slate-300 bg-white" /> Chưa làm
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded bg-slate-800 text-white" /> Đã trả lời
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border-2 border-blue-600 bg-white" /> Đang xem
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border border-amber-400 bg-amber-50" /> Gắn cờ (Flag)
              </span>
            </div>

            {/* Grid câu hỏi */}
            <div className="p-4 overflow-y-auto flex-1 space-y-4">
              {currentExam?.sections.map((sec, sIdx) => {
                const sectionQuestions = allFlattenedQuestions.filter((item) => item.sectionIdx === sIdx);
                if (sectionQuestions.length === 0) return null;

                return (
                  <div key={sec.type} className="space-y-2">
                    <span className="text-xs font-mono font-bold uppercase text-slate-500 block">
                      {sec.label} ({sectionQuestions.length} câu)
                    </span>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                      {sectionQuestions.map((item) => {
                        const isCurrent =
                          activeSectionIdx === item.sectionIdx &&
                          activeTaskIdx === item.taskIdx &&
                          activeQuestionIdx === item.qIdx;
                        const questionKey = getVstepQuestionKey(item.q);
                        const isAnswered =
                          typeof userAnswers[questionKey] === 'number' || typeof userAnswers[item.q.id] === 'number';
                        const isFlagged = flaggedQuestionIds.has(questionKey);

                        let btnClass = 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                        if (isCurrent) {
                          btnClass = 'ring-2 ring-blue-600 font-bold bg-white text-blue-700';
                        } else if (isFlagged) {
                          btnClass = 'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-400 font-semibold';
                        } else if (isAnswered) {
                          btnClass = 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 font-semibold';
                        }

                        return (
                          <button
                            key={item.q.id}
                            type="button"
                            onClick={() => jumpToQuestion(item.sectionIdx, item.taskIdx, item.qIdx)}
                            className={`h-9 rounded border text-xs font-mono flex items-center justify-center transition-all ${btnClass}`}
                          >
                            {item.globalNumber}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-right">
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="px-4 py-1.5 rounded text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900"
              >
                Đóng Bảng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL XÁC NHẬN NỘP BÀI (SUBMIT CONFIRMATION) ── */}
      {submitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 select-none">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Xác Nhận Nộp Bài Khảo Thí VSTEP
            </h3>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded">
                <span className="text-slate-500">Tổng số câu trắc nghiệm:</span>
                <span className="font-bold text-slate-900 dark:text-white">{allFlattenedQuestions.length} câu</span>
              </div>
              <div className="flex items-center justify-between p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded text-emerald-700 dark:text-emerald-300">
                <span>Số câu đã trả lời:</span>
                <span className="font-bold">{answeredQuestionCount} câu</span>
              </div>
              <div className="flex items-center justify-between p-2 bg-rose-50 dark:bg-rose-950/40 rounded text-rose-700 dark:text-rose-300">
                <span>Số câu chưa làm:</span>
                <span className="font-bold">{allFlattenedQuestions.length - answeredQuestionCount} câu</span>
              </div>
              <div className="flex items-center justify-between p-2 bg-amber-50 dark:bg-amber-950/40 rounded text-amber-700 dark:text-amber-300">
                <span>Số câu đang gắn cờ (Flag):</span>
                <span className="font-bold">{flaggedQuestionIds.size} câu</span>
              </div>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Bạn có chắc chắn muốn nộp bài? Sau khi nộp, hệ thống sẽ chấm điểm và hiển thị kết quả quy đổi CEFR B1/B2/C1.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="px-3.5 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100"
              >
                Tiếp Tục Làm Bài
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={submitExam}
                className="px-4 py-1.5 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center gap-1.5"
              >
                {isSubmitting ? 'Đang Chấm...' : 'Xác Nhận Nộp'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VstepExamPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
          <div className="text-center space-y-3">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-mono text-slate-500">Đang khởi tạo phòng thi máy tính VSTEP...</p>
          </div>
        </div>
      }
    >
      <VstepExamPageInner />
    </React.Suspense>
  );
}
