'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, ArrowRight, AlertTriangle, Loader2 } from 'lucide-react';
import { StudentShell } from '@/components/student/StudentShell';
import {
  SplitPaneLayout,
  SpeakingStimulusPane,
  SpeakingInteractionPane,
  type SpeakingStimulusData,
  type SpeakingEvaluationFeedback,
} from '@/components/speaking/split-pane';
import type { TopicLibraryItem } from '@/types/speaking-topic-library';
import { createSTTService, type ISTTService, type STTRecognitionResult } from '@/lib/speaking/stt';
import { useAudioRecorder } from '@/hooks/use-audio-recorder';
import { silenceSpeech } from '@/lib/study';
import { trackFeatureEvent } from '@/lib/feature-analytics';

export default function SpeakingTopicDetailPage() {
  const params = useParams();
  const router = useRouter();
  const topicId = params?.topicId as string;

  const [topic, setTopic] = useState<TopicLibraryItem | null>(null);
  const [nextTopic, setNextTopic] = useState<{ id: string; titleEn: string } | null>(null);
  const [loadingTopic, setLoadingTopic] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [evaluation, setEvaluation] = useState<SpeakingEvaluationFeedback | null>(null);

  const sttServiceRef = useRef<ISTTService | null>(null);
  const attemptSeqRef = useRef(1);
  const startedAttemptRef = useRef<string | null>(null);
  const completedAttemptRef = useRef<string | null>(null);
  const {
    startRecording: startMediaRecording,
    stopRecording: stopMediaRecording,
    audioUrl: recordedAudioUrl,
    audioLevel,
    reset: resetAudioRecorder,
  } = useAudioRecorder({ maxDurationSeconds: 120 });

  useEffect(() => {
    if (!topicId) {
      setLoadingTopic(false);
      return;
    }
    const controller = new AbortController();
    setLoadingTopic(true);
    fetch(`/api/speaking/topics?id=${encodeURIComponent(topicId)}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { success?: boolean; topic?: TopicLibraryItem; nextTopic?: { id: string; titleEn: string } | null }) => {
        if (controller.signal.aborted) return;
        setTopic(data?.success && data.topic ? data.topic : null);
        setNextTopic(data?.nextTopic ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setTopic(null);
          setNextTopic(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingTopic(false);
      });
    return () => controller.abort();
  }, [topicId]);

  useEffect(() => {
    const service = createSTTService('auto', {
      lang: 'en-US',
      continuous: true,
      interimResults: true,
    });
    sttServiceRef.current = service;

    return () => {
      service.abort();
      silenceSpeech();
    };
  }, []);

  const evaluateSpeech = useCallback(
    (transcriptText: string) => {
      if (!topic || !transcriptText.trim()) return;

      const lower = transcriptText.toLowerCase();
      const allTargetWords = (topic.keyVocabulary || []).map((v) => v.term.toLowerCase());

      const matched: string[] = [];
      const missed: string[] = [];

      allTargetWords.forEach((term) => {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const boundaryRe = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
        if (boundaryRe.test(lower)) {
          matched.push(term);
        } else {
          missed.push(term);
        }
      });

      const total = allTargetWords.length;
      const score = total > 0 ? Math.round((matched.length / total) * 100) : 85;

      const attemptKey = `${topic.id}:${attemptSeqRef.current}`;
      if (completedAttemptRef.current !== attemptKey) {
        completedAttemptRef.current = attemptKey;
        trackFeatureEvent({
          feature: 'speaking',
          eventType: 'complete',
          mode: `topic:${topic.id}`.slice(0, 64),
          meta: { score, matched: matched.length, total },
        });
      }

      setEvaluation({
        score,
        passed: score >= 60,
        matchedKeywords: matched,
        missedKeywords: missed,
        feedbackVi:
          score >= 80
            ? 'Bạn đã vận dụng tốt các từ vựng mục tiêu trong ngữ cảnh hội thoại này!'
            : score >= 60
              ? 'Khá tốt! Bạn đã đưa được các từ khóa chính vào câu nói. Hãy thử ghép thêm các cụm hành động gợi ý.'
              : 'Hãy nghe lại mẫu câu và thử đặt câu hoàn chỉnh chứa các từ khóa gợi ý bên dưới nhé.',
      });
    },
    [topic],
  );

  const handleStartRecording = async () => {
    setEvaluation(null);
    setInterimTranscript('');
    setFinalTranscript('');

    try {
      await startMediaRecording();
      setIsRecording(true);
      if (topic) {
        const attemptKey = `${topic.id}:${attemptSeqRef.current}`;
        if (startedAttemptRef.current !== attemptKey) {
          startedAttemptRef.current = attemptKey;
          trackFeatureEvent({
            feature: 'speaking',
            eventType: 'start',
            mode: `topic:${topic.id}`.slice(0, 64),
          });
        }
      }

      const stt = sttServiceRef.current;
      if (stt) {
        stt.onResult((res: STTRecognitionResult) => {
          if (res.isFinal) {
            setFinalTranscript((prev) => (prev ? `${prev} ${res.transcript}` : res.transcript));
            setInterimTranscript('');
          } else {
            setInterimTranscript(res.transcript);
          }
        });

        stt.onError((err) => {
          console.warn('[STT Error]', err);
        });

        await stt.start();
      }
    } catch (err) {
      console.error('[Start Recording Failed]', err);
      setIsRecording(false);
    }
  };

  const handleStopRecording = async () => {
    setIsRecording(false);

    try {
      await stopMediaRecording();
      const stt = sttServiceRef.current;
      if (stt) {
        await stt.stop();
      }

      setTimeout(() => {
        const fullTranscript = `${finalTranscript} ${interimTranscript}`.trim();
        evaluateSpeech(fullTranscript);
      }, 300);
    } catch (err) {
      console.error('[Stop Recording Failed]', err);
    }
  };

  const handleReset = () => {
    attemptSeqRef.current += 1;
    resetAudioRecorder();
    setInterimTranscript('');
    setFinalTranscript('');
    setEvaluation(null);
    setIsRecording(false);
  };

  if (loadingTopic) {
    return (
      <StudentShell title="Đang tải chủ đề luyện nói...">
        <div className="flex min-h-[60svh] items-center justify-center">
          <Loader2 className="size-6 animate-spin text-slate-400" />
        </div>
      </StudentShell>
    );
  }

  if (!topic) {
    return (
      <StudentShell title="Không tìm thấy bài học">
        <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-4">
          <div className="inline-flex p-3 bg-amber-500/10 text-amber-500 rounded-none border border-amber-500/30">
            <AlertTriangle className="size-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Chủ đề không tồn tại hoặc đã được chuyển dời
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-mono">
            ID: {topicId || 'unknown'}
          </p>
          <div className="pt-4">
            <Link
              href="/student/speaking/topics"
              className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-mono text-xs uppercase hover:opacity-90 transition-opacity"
            >
              <ChevronLeft className="size-4" /> Quay lại thư viện chủ đề
            </Link>
          </div>
        </div>
      </StudentShell>
    );
  }

  const stimulusData: SpeakingStimulusData = {
    titleEn: topic.titleEn,
    titleVi: topic.titleVi,
    category: topic.subcategory || topic.category,
    level: topic.level,
    imageUrl:
      topic.imageUrl ||
      topic.keyVocabulary?.find((v) => Boolean(v.imageUrl))?.imageUrl ||
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=800&q=80',
    imageAlt: topic.titleEn,
    situationVi: topic.situationVi,
    promptQuestionEn: topic.titleEn,
    cueCardBullets: topic.sampleDialogue?.map((turn) => {
      const rec = turn as unknown as Record<string, string | undefined>;
      const vi = (turn.textVi || rec.translationVi || rec.vi || '').trim();
      return vi ? `${turn.speaker}: ${turn.text} (${vi})` : `${turn.speaker}: ${turn.text}`;
    }) || [
      'Gợi ý: Trả lời rõ ràng, phát âm đủ âm đuôi.',
      'Sử dụng các cấu trúc mẫu được gợi ý bên phải.',
    ],
    keyVocabulary: topic.keyVocabulary,
  };

  const actionPhrases = (topic.keyVocabulary || []).flatMap(
    (v) => v.associatedActions?.map((a) => a.en) || [],
  );

  const rawPhrases = (topic.usefulPhrases || [])
    .map((p) => (typeof p === 'string' ? p : p.phrase || p.text || ''))
    .filter(Boolean);

  const starters = [...rawPhrases, ...actionPhrases].slice(0, 6);

  const rawHints = (topic.usefulPhrases || [])
    .map((p) => (typeof p === 'string' ? p : p.meaningVi || p.phrase || p.text || ''))
    .filter(Boolean);

  const actionHints = (topic.keyVocabulary || []).flatMap(
    (v) => v.associatedActions?.map((a) => `${v.term}: ${a.vi}`) || [],
  );

  const hintsVi = [...rawHints, ...actionHints].slice(0, 5);
  const targetKeywords = (topic.keyVocabulary || []).map((v) => v.term);

  return (
    <StudentShell title={`Luyện nói: ${topic.titleEn}`}>
      <div className="w-full flex flex-col h-[calc(100svh-4rem)] overflow-hidden">
        <div className="min-h-[44px] px-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0 text-xs">
          <Link
            href="/student/speaking/topics"
            className="inline-flex min-h-[44px] items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 font-mono transition-colors"
          >
            <ChevronLeft className="size-4" />
            <span>Thư viện chủ đề</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-slate-400">
              Cấp độ: <strong className="text-slate-700 dark:text-slate-200">{topic.level}</strong>
            </span>
            {nextTopic && (
              <button
                type="button"
                onClick={() => router.push(`/student/speaking/topics/${nextTopic.id}`)}
                className="inline-flex min-h-[44px] items-center gap-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <span>Chủ đề tiếp theo</span>
                <ArrowRight className="size-3" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          <SplitPaneLayout
            ratio="50/50"
            leftPane={
              <div className="p-3 sm:p-5 h-full overflow-y-auto">
                <SpeakingStimulusPane stimulus={stimulusData} isRecording={isRecording} />
              </div>
            }
            rightPane={
              <div className="p-3 sm:p-5 h-full flex flex-col justify-center items-center overflow-y-auto">
                <div className="w-full max-w-xl">
                  <SpeakingInteractionPane
                    taskPrompt={`Thực hành nói theo ngữ cảnh: "${topic.titleEn}"`}
                    contextVietnamese={topic.situationVi}
                    targetKeywords={targetKeywords}
                    suggestedStarters={starters}
                    hintsVi={hintsVi}
                    isRecording={isRecording}
                    audioLevel={audioLevel}
                    onStartRecording={handleStartRecording}
                    onStopRecording={handleStopRecording}
                    interimTranscript={interimTranscript}
                    finalTranscript={finalTranscript}
                    recordedAudioUrl={recordedAudioUrl}
                    evaluation={evaluation}
                    onReset={handleReset}
                    onRetry={handleReset}
                    onNextTask={() => {
                      if (nextTopic) {
                        router.push(`/student/speaking/topics/${nextTopic.id}`);
                      }
                    }}
                  />
                </div>
              </div>
            }
          />
        </div>
      </div>
    </StudentShell>
  );
}
