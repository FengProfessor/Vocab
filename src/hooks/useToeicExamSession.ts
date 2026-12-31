'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type {
  ToeicOptionKey,
  ToeicUnifiedQuestion,
  ToeicScoreResult,
  ToeicExamMode,
  ToeicSubmitApiResponse,
  ToeicClientQuestion,
} from '@/types/toeic';
import { calculateToeicScore } from '@/lib/toeic-scoring';
import { authFetch } from '@/lib/auth-fetch';

export interface UseToeicExamSessionOptions {
  testId: string;
  questions: ToeicClientQuestion[];
  initialTimeSeconds?: number; // Default 120 * 60 = 7200s
  mode?: ToeicExamMode; // Default 'real'
  autoRestore?: boolean; // Default true
  defaultSubmitOptions?: {
    part?: number;
    limit?: number;
    sessionToken?: string;
  };
  onTimeExpired?: () => void;
  onSubmit?: (
    result: ToeicScoreResult,
    answers: Record<number, ToeicOptionKey>,
    reviewQuestions?: (ToeicUnifiedQuestion | ToeicClientQuestion)[],
    meta?: {
      savedToHistory?: boolean;
      isGuest?: boolean;
      reviewLocked?: boolean;
      reviewLockReason?: string;
    }
  ) => void;
}

interface SavedSessionDraft {
  testId: string;
  answers: Record<number, ToeicOptionKey>;
  flagged: number[];
  currentQNum: number;
  timeRemainingSeconds: number;
  mode: ToeicExamMode;
  updatedAt: number;
}

export function useToeicExamSession({
  testId,
  questions,
  initialTimeSeconds = 120 * 60,
  mode = 'real',
  autoRestore = true,
  defaultSubmitOptions,
  onTimeExpired,
  onSubmit,
}: UseToeicExamSessionOptions) {
  const storageKey = useMemo(() => `lingo_toeic_session_${testId}`, [testId]);

  // Determine first question number
  const minQNum = questions.length > 0 ? questions[0].questionNumber : 1;

  // Initialize states
  const [answers, setAnswers] = useState<Record<number, ToeicOptionKey>>({});
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [currentQNum, setCurrentQNum] = useState<number>(minQNum);
  const [timeRemainingSeconds, setTimeRemainingSeconds] = useState<number>(initialTimeSeconds);
  const [timeSpentSeconds, setTimeSpentSeconds] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [scoreResult, setScoreResult] = useState<ToeicScoreResult | undefined>(undefined);
  const [hasRestoredDraft, setHasRestoredDraft] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [savedToHistory, setSavedToHistory] = useState<boolean>(false);
  const [isGuest, setIsGuest] = useState<boolean>(false);

  // Keep references for timer & auto-submit
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveTimeRef = useRef<number>(0);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSubmittedRef = useRef<boolean>(isSubmitted);
  const defaultSubmitOptionsRef = useRef(defaultSubmitOptions);
  useEffect(() => {
    isSubmittedRef.current = isSubmitted;
  }, [isSubmitted]);
  useEffect(() => {
    defaultSubmitOptionsRef.current = defaultSubmitOptions;
  }, [defaultSubmitOptions]);

  // ── 1. Restore draft from localStorage on mount ──
  useEffect(() => {
    if (!autoRestore || typeof window === 'undefined') return;

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const draft: SavedSessionDraft & { timeSpentSeconds?: number } = JSON.parse(raw);
        if (draft && draft.testId === testId) {
          setAnswers(draft.answers || {});
          setFlagged(new Set(draft.flagged || []));
          if (draft.currentQNum) {
            setCurrentQNum(draft.currentQNum);
          }
          if (typeof draft.timeRemainingSeconds === 'number') {
            setTimeRemainingSeconds(draft.timeRemainingSeconds);
          }
          if (typeof draft.timeSpentSeconds === 'number') {
            setTimeSpentSeconds(draft.timeSpentSeconds);
          }
          setHasRestoredDraft(true);
        }
      }
    } catch (e) {
      console.warn('[useToeicExamSession] Failed to restore draft:', e);
    }
  }, [autoRestore, storageKey, testId]);

  // Update currentQNum when questions first load if default minQNum changed
  useEffect(() => {
    if (questions.length > 0 && !hasRestoredDraft) {
      setCurrentQNum((prev) => {
        const exists = questions.some((q) => q.questionNumber === prev);
        return exists ? prev : questions[0].questionNumber;
      });
    }
  }, [questions, hasRestoredDraft]);

  // ── 2. Throttled Autosave (every 2s max) ──
  const scheduleAutosave = useCallback(
    (
      currentAnswers: Record<number, ToeicOptionKey>,
      currentFlagged: Set<number>,
      qNum: number,
      timeRemaining: number,
      timeSpent: number
    ) => {
      if (typeof window === 'undefined' || isSubmittedRef.current) return;

      const now = Date.now();
      const timeSinceLastSave = now - lastSaveTimeRef.current;

      const performSave = () => {
        try {
          const draft: SavedSessionDraft & { timeSpentSeconds: number } = {
            testId,
            answers: currentAnswers,
            flagged: Array.from(currentFlagged),
            currentQNum: qNum,
            timeRemainingSeconds: timeRemaining,
            timeSpentSeconds: timeSpent,
            mode,
            updatedAt: Date.now(),
          };
          localStorage.setItem(storageKey, JSON.stringify(draft));
          lastSaveTimeRef.current = Date.now();
        } catch (e) {
          console.warn('[useToeicExamSession] Autosave error:', e);
        }
      };

      if (timeSinceLastSave >= 2000) {
        if (saveTimeoutRef.current) {
          clearTimeout(saveTimeoutRef.current);
          saveTimeoutRef.current = null;
        }
        performSave();
      } else {
        if (!saveTimeoutRef.current) {
          saveTimeoutRef.current = setTimeout(() => {
            performSave();
            saveTimeoutRef.current = null;
          }, 2000 - timeSinceLastSave);
        }
      }
    },
    [mode, storageKey, testId]
  );

  // ── 3. Submit Exam Method (Server-Side Scoring with Local Fallback) ──
  const submitExam = useCallback(
    async (options?: {
      honeypot?: string;
      part?: number;
      limit?: number;
      questionIds?: string[];
      sessionToken?: string;
    }) => {
      if (isSubmittedRef.current || isSubmitting) return;
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
        saveTimeoutRef.current = null;
      }
      setIsSubmitting(true);

      const elapsed =
        mode === 'practice'
          ? Math.max(0, timeSpentSeconds)
          : Math.max(0, initialTimeSeconds - timeRemainingSeconds);

      // Extract clean testId without mode/filter suffixes
      const cleanTestId = testId
        .replace(/_(real|practice|full_simulation|practice_part)$/, '')
        .replace(/_(top|dom)_[^_]+/g, '')
        .replace(/_part[1-7]/g, '')
        .replace(/_lim\d+/g, '');

      const mergedDefaults = defaultSubmitOptionsRef.current;

      try {
        // Attempt secure server-side scoring & submission
        const res = await authFetch('/api/toeic/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testId: cleanTestId,
            examMode: mode,
            part: options?.part ?? mergedDefaults?.part,
            limit: options?.limit ?? mergedDefaults?.limit,
            questionIds: options?.questionIds || questions.map((q) => q.id),
            answers,
            timeSpentSeconds: Math.max(0, elapsed),
            honeypot: options?.honeypot || '',
            sessionToken: options?.sessionToken ?? mergedDefaults?.sessionToken ?? undefined,
          }),
        });

        if (res.ok) {
          const data: ToeicSubmitApiResponse = await res.json();
          if (data.success && data.scoreResult) {
            // ONLY remove draft after submission successfully finishes
            if (typeof window !== 'undefined') {
              try {
                localStorage.removeItem(storageKey);
              } catch (e) {
                console.warn('[useToeicExamSession] Failed to remove draft on submit:', e);
              }
            }

            const isHistorySaved = Boolean(data.savedToHistory);
            const isGuestUser = Boolean(data.isGuest);

            setIsSubmitted(true);
            isSubmittedRef.current = true;
            setScoreResult(data.scoreResult);
            setSavedToHistory(isHistorySaved);
            setIsGuest(isGuestUser);
            setIsSubmitting(false);

            if (onSubmit) {
              onSubmit(data.scoreResult, answers, data.reviewQuestions, {
                savedToHistory: isHistorySaved,
                isGuest: isGuestUser,
                reviewLocked: Boolean(data.reviewLocked),
                reviewLockReason: data.reviewLockReason,
              });
            }
            return {
              success: true,
              scoreResult: data.scoreResult,
              reviewQuestions: data.reviewQuestions,
              reviewLocked: Boolean(data.reviewLocked),
              reviewLockReason: data.reviewLockReason,
              savedToHistory: isHistorySaved,
              isGuest: isGuestUser,
            };
          } else {
            console.warn('[useToeicExamSession] Submit error payload:', data.error);
          }
        } else {
          console.warn('[useToeicExamSession] Submit HTTP status error:', res.status);
        }
      } catch (e) {
        console.warn('[useToeicExamSession] Server submit exception:', e);
      }

      // Check if questions have master keys (unit test mocks / local dev without backend)
      const hasLocalMasterKeys =
        questions.length > 0 && questions.some((q) => Boolean(q.correctAnswer));

      if (hasLocalMasterKeys) {
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem(storageKey);
          } catch (e) {
            console.warn('[useToeicExamSession] Failed to remove draft:', e);
          }
        }

        const computedResult = calculateToeicScore(answers, questions, Math.max(0, elapsed));
        setIsSubmitted(true);
        isSubmittedRef.current = true;
        setScoreResult(computedResult);
        setIsSubmitting(false);

        if (onSubmit) {
          onSubmit(computedResult, answers, questions, {
            savedToHistory: false,
            isGuest: false,
          });
        }
        return {
          success: true,
          scoreResult: computedResult,
          reviewQuestions: questions,
          savedToHistory: false,
          isGuest: true,
        };
      }

      // Client questions are sanitized and server submission failed:
      // DO NOT mark exam as submitted with a false 0 score. Preserve draft!
      setIsSubmitting(false);
      return {
        success: false,
        error:
          'Không thể nộp bài do sự cố kết nối máy chủ. Câu trả lời của bạn đã được bảo lưu an toàn. Vui lòng thử nộp lại!',
      };
    },
    [
      answers,
      initialTimeSeconds,
      isSubmitting,
      mode,
      onSubmit,
      questions,
      storageKey,
      testId,
      timeRemainingSeconds,
    ]
  );

  // ── 4. Timer Engine (Countdown for Real Exam, Count-up / Untimed for Practice) ──
  useEffect(() => {
    if (isSubmitted || isPaused) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      if (mode === 'practice') {
        // Practice mode: TẮT thời gian giới hạn, chỉ ghi nhận thời gian làm bài (count-up)
        setTimeSpentSeconds((prev) => prev + 1);
      } else {
        // Real exam mode: Đếm ngược thời gian thi, tự động nộp bài khi hết giờ
        setTimeRemainingSeconds((prev) => {
          if (prev <= 1) {
            // Timer reached 00:00 -> auto submit
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
            setTimeout(() => {
              if (onTimeExpired) onTimeExpired();
              submitExam();
            }, 0);
            return 0;
          }
          return prev - 1;
        });
        setTimeSpentSeconds((prev) => prev + 1);
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPaused, isSubmitted, mode, onTimeExpired, submitExam]);

  // Save on time changes periodically (every 5 seconds)
  useEffect(() => {
    if (!isSubmitted && !isPaused && (timeRemainingSeconds % 5 === 0 || timeSpentSeconds % 5 === 0)) {
      scheduleAutosave(answers, flagged, currentQNum, timeRemainingSeconds, timeSpentSeconds);
    }
  }, [answers, currentQNum, flagged, isPaused, isSubmitted, scheduleAutosave, timeRemainingSeconds, timeSpentSeconds]);

  // ── 5. User Interaction Actions ──

  const selectAnswer = useCallback(
    (qNum: number, option: ToeicOptionKey) => {
      if (isSubmitted) return;
      setAnswers((prev) => {
        const next = { ...prev, [qNum]: option };
        scheduleAutosave(next, flagged, currentQNum, timeRemainingSeconds, timeSpentSeconds);
        return next;
      });
    },
    [currentQNum, flagged, isSubmitted, scheduleAutosave, timeRemainingSeconds, timeSpentSeconds]
  );

  const toggleFlag = useCallback(
    (qNum: number) => {
      if (isSubmitted) return;
      setFlagged((prev) => {
        const next = new Set(prev);
        if (next.has(qNum)) {
          next.delete(qNum);
        } else {
          next.add(qNum);
        }
        scheduleAutosave(answers, next, currentQNum, timeRemainingSeconds, timeSpentSeconds);
        return next;
      });
    },
    [answers, currentQNum, isSubmitted, scheduleAutosave, timeRemainingSeconds, timeSpentSeconds]
  );

  const goToQuestion = useCallback(
    (qNum: number) => {
      setCurrentQNum(qNum);
      scheduleAutosave(answers, flagged, qNum, timeRemainingSeconds, timeSpentSeconds);
    },
    [answers, flagged, scheduleAutosave, timeRemainingSeconds, timeSpentSeconds]
  );

  const nextQuestion = useCallback(() => {
    const currentIndex = questions.findIndex((q) => q.questionNumber === currentQNum);
    if (currentIndex >= 0 && currentIndex < questions.length - 1) {
      const nextQ = questions[currentIndex + 1].questionNumber;
      goToQuestion(nextQ);
    }
  }, [currentQNum, goToQuestion, questions]);

  const prevQuestion = useCallback(() => {
    const currentIndex = questions.findIndex((q) => q.questionNumber === currentQNum);
    if (currentIndex > 0) {
      const prevQ = questions[currentIndex - 1].questionNumber;
      goToQuestion(prevQ);
    }
  }, [currentQNum, goToQuestion, questions]);

  const pauseExam = useCallback(() => {
    if (isSubmitted) return;
    setIsPaused(true);
    // Persist immediately on pause
    scheduleAutosave(answers, flagged, currentQNum, timeRemainingSeconds, timeSpentSeconds);
  }, [answers, currentQNum, flagged, isSubmitted, scheduleAutosave, timeRemainingSeconds, timeSpentSeconds]);

  const resumeExam = useCallback(() => {
    setIsPaused(false);
  }, []);

  const resetExam = useCallback(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(storageKey);
      } catch (e) {
        console.warn('[useToeicExamSession] Reset failed to remove key:', e);
      }
    }
    setAnswers({});
    setFlagged(new Set());
    setCurrentQNum(minQNum);
    setTimeRemainingSeconds(initialTimeSeconds);
    setTimeSpentSeconds(0);
    setIsPaused(false);
    setIsSubmitted(false);
    isSubmittedRef.current = false;
    setScoreResult(undefined);
  }, [initialTimeSeconds, minQNum, storageKey]);

  // ── 6. Computed Metrics ──

  const totalQuestions = questions.length;
  const answeredCount = useMemo(() => {
    let count = 0;
    for (const q of questions) {
      if (answers[q.questionNumber]) count++;
    }
    return count;
  }, [answers, questions]);

  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const flaggedCount = useMemo(() => {
    let count = 0;
    for (const q of questions) {
      if (flagged.has(q.questionNumber)) count++;
    }
    return count;
  }, [flagged, questions]);

  // Warning when less than 5 minutes (300 seconds) - ONLY in real exam mode
  const isTimeWarning =
    mode === 'real' && timeRemainingSeconds <= 300 && timeRemainingSeconds > 0;

  // Active question object
  const currentQuestion = useMemo(() => {
    return questions.find((q) => q.questionNumber === currentQNum) || questions[0];
  }, [currentQNum, questions]);

  // Formatted timer: count-up for practice mode, count-down for real exam mode
  const formattedTime = useMemo(() => {
    const targetSeconds = mode === 'practice' ? timeSpentSeconds : timeRemainingSeconds;
    const hours = Math.floor(targetSeconds / 3600);
    const minutes = Math.floor((targetSeconds % 3600) / 60);
    const seconds = targetSeconds % 60;

    const pad = (n: number) => n.toString().padStart(2, '0');

    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  }, [mode, timeRemainingSeconds, timeSpentSeconds]);

  return {
    // States
    answers,
    flagged,
    currentQNum,
    currentQuestion,
    timeRemainingSeconds,
    timeSpentSeconds,
    formattedTime,
    isPaused,
    isSubmitted,
    isSubmitting,
    savedToHistory,
    isGuest,
    scoreResult,
    hasRestoredDraft,
    isTimeWarning,

    // Counts
    totalQuestions,
    answeredCount,
    unansweredCount,
    flaggedCount,

    // Actions
    selectAnswer,
    toggleFlag,
    goToQuestion,
    nextQuestion,
    prevQuestion,
    pauseExam,
    resumeExam,
    submitExam,
    resetExam,
  };
}
