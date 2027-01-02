'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  Gauge,
  Sparkles,
  Headphones,
  Check,
} from 'lucide-react';
import type { TheoryLesson } from '@/data/toeic/theory/types';
import { silenceSpeech, type SpeakLang } from '@/lib/study';
import { ExamInteractiveText } from '@/components/exam/ExamInteractiveText';

export interface ToeicAudioNarratorProps {
  lesson: TheoryLesson;
  className?: string;
}

interface AudioTrackItem {
  id: string;
  title: string;
  category: 'formula' | 'rule' | 'example' | 'trap';
  textToSpeak: string;
  lang: SpeakLang;
}

type NarratorAccent = 'US' | 'UK' | 'AU' | 'CA';

const ACCENT_CYCLE: readonly { code: NarratorAccent; label: string; lang: SpeakLang }[] = [
  { code: 'US', label: 'US', lang: 'en-US' },
  { code: 'UK', label: 'UK', lang: 'en-GB' },
  { code: 'AU', label: 'AU', lang: 'en-AU' as SpeakLang },
  { code: 'CA', label: 'CA', lang: 'en-CA' as SpeakLang },
];

const VIET_DIACRITIC_RE = /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/g;

function isEnglishSpeakable(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  const vietCount = (cleaned.match(VIET_DIACRITIC_RE) || []).length;
  return vietCount < 2;
}

function langToAccent(lang: SpeakLang): NarratorAccent {
  const norm = String(lang).toLowerCase();
  if (norm.startsWith('en-gb')) return 'UK';
  if (norm.startsWith('en-au')) return 'AU';
  if (norm.startsWith('en-ca')) return 'CA';
  return 'US';
}

export function ToeicAudioNarrator({ lesson, className = '' }: ToeicAudioNarratorProps) {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [selectedAccent, setSelectedAccent] = useState<NarratorAccent>('US');
  const selectedLang: SpeakLang = useMemo(
    () => ACCENT_CYCLE.find((a) => a.code === selectedAccent)?.lang || 'en-US',
    [selectedAccent]
  );

  const checkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const playTokenRef = useRef<number>(0);

  // Build playlist STRICTLY from English-speakable sentences so Vietnamese prose is never read by English TTS
  const playlist = useMemo<AudioTrackItem[]>(() => {
    const tracks: AudioTrackItem[] = [];

    if (isEnglishSpeakable(lesson.englishTitle)) {
      tracks.push({
        id: 'intro-en',
        title: `Tiêu đề bài (English): ${lesson.englishTitle}`,
        category: 'rule',
        textToSpeak: `Lesson ${lesson.targetPart ? `Part ${lesson.targetPart}` : ''}: ${lesson.englishTitle}.`,
        lang: selectedLang,
      });
    }

    lesson.sections.forEach((sec, sIdx) => {
      if (sec.formula && isEnglishSpeakable(sec.formula.pattern)) {
        const extraNote = sec.formula.notes && isEnglishSpeakable(sec.formula.notes)
          ? ` ${sec.formula.notes}`
          : '';
        tracks.push({
          id: `formula-${sIdx}`,
          title: `Công thức (${sec.title})`,
          category: 'formula',
          textToSpeak: `${sec.formula.pattern}.${extraNote}`,
          lang: selectedLang,
        });
      }

      if (sec.examples && sec.examples.length > 0) {
        sec.examples.forEach((ex, eIdx) => {
          if (isEnglishSpeakable(ex.english)) {
            tracks.push({
              id: `ex-${sIdx}-${eIdx}`,
              title: `Ví dụ: ${ex.context}`,
              category: 'example',
              textToSpeak: ex.english,
              lang: selectedLang,
            });
          }
        });
      }

      if (sec.trapAlert?.distractorExample) {
        const d = sec.trapAlert.distractorExample;
        if (isEnglishSpeakable(d.correctChoice)) {
          tracks.push({
            id: `trap-${sIdx}`,
            title: `Câu đúng chống bẫy: ${sec.trapAlert.trapName}`,
            category: 'trap',
            textToSpeak: d.correctChoice,
            lang: selectedLang,
          });
        }
      }
    });

    if (tracks.length === 0) {
      tracks.push({
        id: 'fallback-en',
        title: 'Chưa có câu tiếng Anh mẫu trong bài',
        category: 'rule',
        textToSpeak: `TOEIC Part ${lesson.targetPart} practice lesson.`,
        lang: selectedLang,
      });
    }

    return tracks;
  }, [lesson, selectedLang]);

  const currentTrack = playlist[currentTrackIndex] || playlist[0];

  const stopAllPlayback = useCallback(() => {
    playTokenRef.current += 1;
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }
    if (fallbackAudioRef.current) {
      try {
        fallbackAudioRef.current.onended = null;
        fallbackAudioRef.current.onerror = null;
        fallbackAudioRef.current.pause();
      } catch {
        // Ignore
      }
    }
    silenceSpeech();
  }, []);

  const speakWithFallback = useCallback(
    (track: AudioTrackItem, rate: number) => {
      stopAllPlayback();
      const myToken = playTokenRef.current;
      const cleanText = String(track.textToSpeak || '').trim();
      if (!cleanText) {
        setIsPlaying(false);
        return;
      }

      const finish = () => {
        if (myToken !== playTokenRef.current) return;
        if (checkIntervalRef.current) {
          clearInterval(checkIntervalRef.current);
          checkIntervalRef.current = null;
        }
        setIsPlaying(false);
      };

      const playServerTts = () => {
        if (myToken !== playTokenRef.current) return;
        try {
          if (!fallbackAudioRef.current) {
            fallbackAudioRef.current = new Audio();
          }
          const audio = fallbackAudioRef.current;
          audio.pause();
          audio.playbackRate = Math.max(0.75, Math.min(1.5, rate));
          const words = cleanText.split(/\s+/).filter(Boolean);
          const chunks: string[] = [];
          let cur = '';
          for (const w of words) {
            if (!cur) {
              cur = w.slice(0, 420);
            } else if (cur.length + 1 + w.length <= 420) {
              cur = `${cur} ${w}`;
            } else {
              chunks.push(cur);
              cur = w.slice(0, 420);
            }
          }
          if (cur) chunks.push(cur);
          if (chunks.length === 0) {
            finish();
            return;
          }
          const accent = langToAccent(track.lang);
          let idx = 0;
          const playNextChunk = () => {
            if (myToken !== playTokenRef.current) return;
            if (idx >= chunks.length) {
              finish();
              return;
            }
            const seg = chunks[idx++];
            audio.src = `/api/tts?q=${encodeURIComponent(seg)}&accent=${encodeURIComponent(accent)}`;
            audio.onended = playNextChunk;
            audio.onerror = finish;
            const p = audio.play();
            if (p) p.catch(finish);
          };
          setIsPlaying(true);
          playNextChunk();
        } catch {
          finish();
        }
      };

      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        playServerTts();
        return;
      }

      try {
        const voices = window.speechSynthesis.getVoices();
        const prefix = track.lang.toLowerCase().slice(0, 2);
        const exactMatch = voices.find((v) =>
          v.lang.toLowerCase().replace('_', '-').startsWith(track.lang.toLowerCase())
        );
        const englishVoice =
          exactMatch ||
          voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
          voices.find((v) => /^en/i.test(v.lang));

        // On Zalo WebView / Android devices without English local voices, use /api/tts directly
        if (voices.length > 0 && !englishVoice) {
          playServerTts();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = track.lang;
        utterance.rate = Math.max(0.5, Math.min(2.0, rate));
        if (englishVoice) utterance.voice = englishVoice;
        utterance.onend = finish;
        utterance.onerror = () => {
          if (myToken !== playTokenRef.current) return;
          playServerTts();
        };

        setIsPlaying(true);
        window.speechSynthesis.speak(utterance);

        // Safety watchdog in case a WebView never fires onend
        checkIntervalRef.current = setInterval(() => {
          if (myToken !== playTokenRef.current) {
            if (checkIntervalRef.current) {
              clearInterval(checkIntervalRef.current);
              checkIntervalRef.current = null;
            }
            return;
          }
          if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
            finish();
          }
        }, 500);
      } catch {
        playServerTts();
      }
    },
    [stopAllPlayback]
  );

  // Stop speech when component unmounts or lesson changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTrackIndex(0);
    return () => {
      stopAllPlayback();
    };
  }, [lesson.id, stopAllPlayback]);

  const handlePlayCurrent = useCallback(() => {
    if (!currentTrack) return;
    speakWithFallback(currentTrack, playbackRate);
  }, [currentTrack, playbackRate, speakWithFallback]);

  const handlePause = useCallback(() => {
    stopAllPlayback();
    setIsPlaying(false);
  }, [stopAllPlayback]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      handlePause();
    } else {
      handlePlayCurrent();
    }
  };

  const handleNextTrack = () => {
    stopAllPlayback();
    setIsPlaying(false);
    if (currentTrackIndex < playlist.length - 1) {
      setCurrentTrackIndex((prev) => prev + 1);
    } else {
      setCurrentTrackIndex(0);
    }
  };

  const handlePrevTrack = () => {
    stopAllPlayback();
    setIsPlaying(false);
    if (currentTrackIndex > 0) {
      setCurrentTrackIndex((prev) => prev - 1);
    } else {
      setCurrentTrackIndex(playlist.length - 1);
    }
  };

  const handleSelectTrack = (idx: number) => {
    stopAllPlayback();
    setIsPlaying(false);
    setCurrentTrackIndex(idx);
  };

  const cycleSpeed = () => {
    const speeds = [0.75, 1.0, 1.25, 1.5];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    const newSpeed = speeds[nextIdx];
    setPlaybackRate(newSpeed);
    if (isPlaying && currentTrack) {
      speakWithFallback(currentTrack, newSpeed);
    }
  };

  return (
    <div
      className={`rounded-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs ${className}`}
    >
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xs bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs bg-amber-500 text-slate-950">
                AI Audio Walkthrough
              </span>
              <span className="font-mono text-xs text-slate-300">
                Part {lesson.targetPart} ·{' '}
                <ExamInteractiveText
                  text={lesson.englishTitle}
                  enabled={true}
                  themeVariant="minimalist"
                  inheritClassName
                />
              </span>
            </div>
            <h3 className="font-mono text-sm sm:text-base font-bold text-white mt-0.5">
              Bài Giảng Âm Thanh & Luyện Phát Âm Chuẩn ETS
            </h3>
          </div>
        </div>

        {/* Speed & Accent Controls */}
        <div className="flex items-center gap-2">
          {/* Accent cycle (US / UK / AU / CA) */}
          <button
            type="button"
            onClick={() => {
              const idx = ACCENT_CYCLE.findIndex((a) => a.code === selectedAccent);
              setSelectedAccent(ACCENT_CYCLE[(idx + 1) % ACCENT_CYCLE.length].code);
            }}
            className="px-2 py-1 rounded-xs border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            title="Chuyển đổi giọng Anh-Mỹ (US) / Anh-Anh (UK) / Anh-Úc (AU) / Anh-Canada (CA)"
          >
            Giọng {selectedAccent}
          </button>

          {/* Speed cycle */}
          <button
            type="button"
            onClick={cycleSpeed}
            className="flex items-center gap-1 px-2.5 py-1 rounded-xs border border-slate-700 bg-slate-800 hover:bg-slate-700 text-amber-400 font-mono text-xs font-bold transition cursor-pointer"
            title="Điều chỉnh tốc độ phát"
          >
            <Gauge className="h-3.5 w-3.5" />
            <span>{playbackRate}x</span>
          </button>
        </div>
      </div>

      {/* Main Player Display */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Current track title & category */}
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-xs bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Đang phát ({currentTrackIndex + 1}/{playlist.length})
              </span>
              {isPlaying && (
                <span className="flex items-center gap-1 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Đang đọc mẫu...
                </span>
              )}
            </div>

            <p className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              <ExamInteractiveText
                text={currentTrack?.title ?? ''}
                enabled={Boolean(currentTrack?.title)}
                themeVariant="minimalist"
                inheritClassName
              />
            </p>

            {/* Speaking snippet preview */}
            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 italic bg-white dark:bg-slate-900 p-2.5 rounded-xs border border-slate-200/80 dark:border-slate-800">
              &quot;
              <ExamInteractiveText
                text={currentTrack?.textToSpeak ?? ''}
                enabled={Boolean(currentTrack?.textToSpeak)}
                themeVariant="minimalist"
                inheritClassName
              />
              &quot;
            </p>
          </div>

          {/* Playback Buttons */}
          <div className="flex items-center justify-center gap-2 shrink-0">
            {/* Prev Track */}
            <button
              type="button"
              onClick={handlePrevTrack}
              className="p-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Bài trước"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            {/* Main Play / Pause */}
            <button
              type="button"
              onClick={handleTogglePlay}
              className={`p-3 rounded-xs font-mono font-bold flex items-center justify-center transition cursor-pointer shadow-xs ${
                isPlaying
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100'
              }`}
              title={isPlaying ? 'Tạm dừng' : 'Nghe bài giảng'}
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current ml-0.5" />
              )}
            </button>

            {/* Next Track */}
            <button
              type="button"
              onClick={handleNextTrack}
              className="p-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Bài tiếp theo"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Playlist Selector Accordion */}
      <div className="p-4 space-y-2">
        <div className="flex items-center justify-between font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-2">
          <span>DANH SÁCH ĐOẠN AUDIO BÀI HỌC ({playlist.length})</span>
          <span className="text-[11px]">Nhấp để phát từng câu</span>
        </div>

        <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
          {playlist.map((track, idx) => {
            const isSelected = idx === currentTrackIndex;
            const triggerTrack = () => {
              setCurrentTrackIndex(idx);
              speakWithFallback(track, playbackRate);
            };
            return (
              <div
                key={track.id}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest?.('.exam-lookup-trigger, .exam-lookup-card')) return;
                  if (typeof window !== 'undefined' && window.getSelection()?.toString().trim()) return;
                  triggerTrack();
                }}
                onKeyDown={(e) => {
                  if ((e.target as HTMLElement)?.closest?.('.exam-lookup-trigger, .exam-lookup-card')) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    triggerTrack();
                  }
                }}
                className={`w-full text-left p-2.5 rounded-xs flex items-center justify-between gap-3 text-xs transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 font-semibold text-slate-900 dark:text-white'
                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] text-slate-400 w-5 shrink-0">
                    #{idx + 1}
                  </span>
                  <span className="truncate">
                    <ExamInteractiveText
                      text={track.title}
                      enabled={true}
                      themeVariant="minimalist"
                      inheritClassName
                    />
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isSelected && isPlaying ? (
                    <Volume2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <Play className="h-3 w-3 text-slate-400" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
