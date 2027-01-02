'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  X,
  Zap,
  BookOpen,
  Headphones,
  FileText,
  Keyboard,
  Target,
  Layers,
  Video,
  Check,
  ArrowLeft,
  SlidersHorizontal,
  Sparkles,
  Gamepad2,
  Mic,
  GraduationCap,
  PenLine,
} from 'lucide-react';
import { getNetworkPolicy } from '@/lib/offline/network-policy';
import { trackFeatureEvent } from '@/lib/feature-analytics';
import {
  ALL_ITEM_MODES,
  ITEM_MODE_OPTIONS,
  parseCustomItemModes,
  type ItemMode,
} from '@/lib/review-modes';
import { readUnifiedToeicStudySummary } from '@/lib/use-toeic-encyclopedia';

export type ActionSelectionType =
  | 'review'
  | 'listening'
  | 'learn'
  | 'reading'
  | 'toeic'
  | 'practice'
  | 'exams';

interface ModalOption {
  id: string;
  icon: React.ReactNode;
  title: string;
  description?: string;
  href?: string;
  onClick?: () => void;
  badge?: string;
  badgeColor?: string;
  iconBg?: string;
}

interface ActionSelectionModalProps {
  type: ActionSelectionType | null;
  onClose: () => void;
  reviewDueCount?: number;
  newCount?: number;
  currentClassScope?: string | null;
  embedMode?: boolean;
}

const CUSTOM_MODES_STORAGE_KEY = 'lingopro_review_custom_modes_v1';
const PRESET_MCQ_ONLY: readonly ItemMode[] = ['mcq_vi_en', 'mcq_en_vi', 'cloze_mcq', 'listen_mcq'];
const PRESET_TYPE_ONLY: readonly ItemMode[] = ['type_vi_en', 'cloze_type', 'listen_type'];

export function ActionSelectionModal({
  type,
  onClose,
  reviewDueCount = 0,
  newCount = 0,
  currentClassScope,
  embedMode = false,
}: ActionSelectionModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const canPrefetch = getNetworkPolicy().canPrefetchRoutes;

  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [selectedModes, setSelectedModes] = useState<ItemMode[]>(['mcq_vi_en', 'cloze_mcq']);
  const [freeReviewOverride, setFreeReviewOverride] = useState<boolean | null>(null);
  const freeReview = freeReviewOverride ?? reviewDueCount === 0;

  const handleClose = useCallback(() => {
    setShowCustomPicker(false);
    setFreeReviewOverride(null);
    onClose();
  }, [onClose]);

  // Nạp các dạng chơi đã chọn từ localStorage (an toàn SSR)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(CUSTOM_MODES_STORAGE_KEY);
      if (saved) {
        const parsed = parseCustomItemModes(saved);
        if (parsed.length > 0) {
          queueMicrotask(() => setSelectedModes(parsed));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Đóng khi ấn Escape & prefetch modal routes khi mở (nếu mạng cho phép)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    if (type) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      if (getNetworkPolicy().canPrefetchRoutes) {
        const routesByType: Record<ActionSelectionType, string[]> = {
          review: ['/review/session', '/flashcard'],
          listening: ['/practice/listening', '/toeic?tab=practice_parts&part=1'],
          reading: ['/practice/reading-library', '/toeic?tab=practice_parts&part=5'],
          learn: ['/flashcard', '/import', '/library'],
          toeic: ['/toeic', '/toeic?tab=practice_parts&part=1', '/toeic/learn'],
          practice: ['/practice/verb-drill', '/flashcard?mode=free', '/practice/games'],
          exams: ['/toeic', '/vstep', '/vnu-bac-3'],
        };
        for (const r of routesByType[type] ?? []) {
          try {
            router.prefetch(r);
          } catch {
            // ignore
          }
        }
      }
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [type, handleClose, router]);

  if (!type) return null;

  const withClass = (href: string) => {
    if (!currentClassScope || currentClassScope === '__personal__') return href;
    const join = href.includes('?') ? '&' : '?';
    return `${href}${join}class=${encodeURIComponent(currentClassScope)}`;
  };

  const buildReviewHref = (rawPath: string) => {
    const url = new URL(rawPath, 'http://localhost');
    if (currentClassScope && currentClassScope !== '__personal__') {
      url.searchParams.set('class', currentClassScope);
    }
    if (freeReview) {
      if (url.pathname === '/flashcard') {
        url.searchParams.set('mode', 'free');
      } else {
        url.searchParams.set('free', '1');
      }
    }
    if (embedMode) {
      url.searchParams.set('embed', '1');
      url.searchParams.set('from', 'hub');
    }
    return `${url.pathname}${url.search}`;
  };

  const persistSelectedModes = (next: ItemMode[]) => {
    setSelectedModes(next);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(CUSTOM_MODES_STORAGE_KEY, next.join(','));
      } catch {
        // ignore
      }
    }
  };

  const toggleItemMode = (modeId: ItemMode) => {
    if (selectedModes.includes(modeId)) {
      persistSelectedModes(selectedModes.filter((m) => m !== modeId));
    } else {
      const nextSet = new Set([...selectedModes, modeId]);
      persistSelectedModes(ALL_ITEM_MODES.filter((m) => nextSet.has(m)));
    }
  };

  const isGroupFull = (groupModes: readonly ItemMode[]) =>
    groupModes.every((m) => selectedModes.includes(m));

  const toggleGroup = (groupModes: readonly ItemMode[]) => {
    if (isGroupFull(groupModes)) {
      const groupSet = new Set<ItemMode>(groupModes);
      persistSelectedModes(selectedModes.filter((m) => !groupSet.has(m)));
    } else {
      const nextSet = new Set<ItemMode>([...selectedModes, ...groupModes]);
      persistSelectedModes(ALL_ITEM_MODES.filter((m) => nextSet.has(m)));
    }
  };

  let title = '';
  let titleBadge: React.ReactNode = null;
  let subtitle = '';
  let gridLayout = 'grid grid-cols-3 gap-2.5 py-1 md:gap-3.5';
  let modalMaxWidth = 'md:max-w-[540px]';
  let options: ModalOption[] = [];

  switch (type) {
    case 'review':
      if (showCustomPicker) {
        title = 'Tự chọn dạng chơi';
        subtitle = 'Chỉ xuất hiện đúng các dạng bạn chọn';
        modalMaxWidth = 'md:max-w-[520px]';
      } else {
        title = 'Ôn tập';
        titleBadge = (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tabular-nums shadow-3xs">
            {reviewDueCount > 0 ? `${reviewDueCount} từ` : '0 từ'}
          </span>
        );
        subtitle = 'Chọn dạng bài bạn muốn luyện · FSRS';
        gridLayout = 'grid grid-cols-3 gap-2 py-1 md:gap-3';
        modalMaxWidth = 'md:max-w-[560px]';
        options = [
          {
            id: 'mixed',
            icon: <Zap className="w-4 h-4 text-indigo-600" />,
            title: 'Hỗn hợp',
            description: 'Kết hợp đa dạng bài tập FSRS',
            href: buildReviewHref('/review/session?mode=mixed'),
            badge: reviewDueCount > 0 ? `${reviewDueCount} từ` : 'FSRS',
            badgeColor: 'bg-indigo-600 text-white',
            iconBg: 'bg-indigo-50/80 text-indigo-600',
          },
          {
            id: 'mcq',
            icon: <Target className="w-4 h-4 text-sky-600" />,
            title: 'Trắc nghiệm',
            description: 'Chỉ chọn đáp án EN ↔ VI',
            href: buildReviewHref('/review/session?mode=mcq'),
            badge: '4 đáp án',
            badgeColor: 'bg-sky-100 text-sky-800',
            iconBg: 'bg-sky-50/80 text-sky-600',
          },
          {
            id: 'type',
            icon: <Keyboard className="w-4 h-4 text-amber-600" />,
            title: 'Gõ từ',
            description: 'Chỉ gõ chính tả từ tiếng Anh',
            href: buildReviewHref('/review/session?mode=type'),
            badge: 'Gõ phím',
            badgeColor: 'bg-amber-100 text-amber-800',
            iconBg: 'bg-amber-50/80 text-amber-600',
          },
          {
            id: 'cloze',
            icon: <Layers className="w-4 h-4 text-emerald-600" />,
            title: 'Điền từ',
            description: 'Điền từ vào câu ví dụ',
            href: buildReviewHref('/review/session?mode=cloze'),
            badge: 'Ngữ cảnh',
            badgeColor: 'bg-emerald-100 text-emerald-800',
            iconBg: 'bg-emerald-50/80 text-emerald-600',
          },
          {
            id: 'listen',
            icon: <Headphones className="w-4 h-4 text-purple-600" />,
            title: 'Luyện nghe',
            description: 'Nghe phát âm nhận diện từ',
            href: buildReviewHref('/review/session?mode=listen'),
            badge: 'Audio',
            badgeColor: 'bg-purple-100 text-purple-800',
            iconBg: 'bg-purple-50/80 text-purple-600',
          },
          {
            id: 'flashcard',
            icon: <BookOpen className="w-4 h-4 text-rose-600" />,
            title: 'Flashcard',
            description: 'Lật thẻ & tự chấm độ nhớ',
            href: buildReviewHref('/flashcard'),
            badge: 'Lật thẻ',
            badgeColor: 'bg-rose-100 text-rose-800',
            iconBg: 'bg-rose-50/80 text-rose-600',
          },
        ];
      }
      break;

    case 'listening':
      title = 'Chọn chế độ Luyện nghe';
      subtitle = 'Kho video đời sống & Part 1-4 TOEIC';
      gridLayout = 'grid grid-cols-2 gap-2.5 max-w-[240px] mx-auto w-full py-1 md:max-w-none md:gap-4';
      modalMaxWidth = 'md:max-w-[460px]';
      options = [
        {
          id: 'video',
          icon: <Video className="w-4 h-4 text-purple-600" />,
          title: 'Video ngắn',
          description: 'Hội thoại thực tế có phụ đề song ngữ',
          href: '/practice/listening',
          badge: 'Kho video',
          badgeColor: 'bg-purple-600 text-white',
          iconBg: 'bg-purple-50/80 text-purple-600',
        },
        {
          id: 'toeic-listening',
          icon: (
            <Image
              src="/images/exams/toeic.png"
              alt="TOEIC"
              width={40}
              height={14}
              className="h-3.5 w-auto object-contain"
            />
          ),
          title: 'Part 1-4 TOEIC',
          description: 'Luyện nghe 100 đề chuẩn cấu trúc ETS',
          href: '/toeic?tab=practice_parts&part=1',
          badge: '100 đề',
          badgeColor: 'bg-indigo-600 text-white',
          iconBg: 'bg-white border border-slate-200/80',
        },
      ];
      break;

    case 'reading':
      title = 'Chọn chế độ Luyện đọc';
      subtitle = 'Thư viện 619 bài đọc A1–C2 & Part 5-7 TOEIC';
      gridLayout = 'grid grid-cols-2 gap-2.5 max-w-[240px] mx-auto w-full py-1 md:max-w-none md:gap-4';
      modalMaxWidth = 'md:max-w-[460px]';
      options = [
        {
          id: 'level-reading',
          icon: <Layers className="w-4 h-4 text-emerald-600" />,
          title: 'Thư viện bài đọc',
          description: 'Kho 619 bài A1–C2, 15 chủ đề có bản dịch & quiz',
          href: '/practice/reading-library',
          badge: '619 bài',
          badgeColor: 'bg-emerald-600 text-white',
          iconBg: 'bg-emerald-50/80 text-emerald-600',
        },
        {
          id: 'toeic-reading',
          icon: (
            <Image
              src="/images/exams/toeic.png"
              alt="TOEIC"
              width={40}
              height={14}
              className="h-3.5 w-auto object-contain"
            />
          ),
          title: 'Part 5-7 TOEIC',
          description: 'Đọc hiểu & điền câu chuẩn TOEIC',
          href: '/toeic?tab=practice_parts&part=5',
          badge: 'Reading',
          badgeColor: 'bg-indigo-600 text-white',
          iconBg: 'bg-white border border-slate-200/80',
        },
      ];
      break;

    case 'learn':
      title = 'Chọn phương thức Nạp từ';
      subtitle = 'Lựa chọn phương thức hiệu quả nhất';
      gridLayout = 'grid grid-cols-3 gap-2.5 py-1 md:gap-3.5';
      modalMaxWidth = 'md:max-w-[540px]';
      options = [
        {
          id: 'flashcard',
          icon: <BookOpen className="w-4 h-4 text-indigo-600" />,
          title: 'Flashcard',
          description: 'Học từ mới với thẻ lật thông minh',
          href: withClass('/flashcard?mode=learn'),
          badge: newCount > 0 ? `${newCount} từ` : 'FSRS',
          badgeColor: 'bg-indigo-600 text-white',
          iconBg: 'bg-indigo-50/80 text-indigo-600',
        },
        {
          id: 'import',
          icon: <FileText className="w-4 h-4 text-emerald-600" />,
          title: 'Tự nạp từ',
          description: 'Dán danh sách, tải file hoặc quét ảnh',
          href: '/import',
          badge: 'Import',
          badgeColor: 'bg-emerald-100 text-emerald-800',
          iconBg: 'bg-emerald-50/80 text-emerald-600',
        },
        {
          id: 'library',
          icon: <Target className="w-4 h-4 text-amber-600" />,
          title: 'Thư viện từ',
          description: 'Khám phá các gói từ theo chủ đề',
          href: '/library',
          badge: 'Chuẩn',
          badgeColor: 'bg-amber-100 text-amber-800',
          iconBg: 'bg-amber-50/80 text-amber-600',
        },
      ];
      break;

    case 'toeic': {
      let toeicLessonsDone = 0;
      let toeicChaptersDone = 0;
      let toeicStudyTotal = 0;
      let toeicExamsDone = 0;
      let toeicQuestionsDone = 0;
      if (typeof window !== 'undefined') {
        try {
          const summary = readUnifiedToeicStudySummary();
          toeicLessonsDone = summary.completedLessonsCount;
          toeicChaptersDone = summary.completedChaptersCount;
          toeicStudyTotal = summary.totalStudyUnitsDone;

          const uniqueExams = new Set<string>();
          const rawExams = localStorage.getItem('lingo_toeic_exam_history');
          if (rawExams) {
            const parsed = JSON.parse(rawExams);
            if (Array.isArray(parsed)) {
              for (const r of parsed) {
                const id = r?.examId || r?.testId;
                if (typeof id === 'string' && id) uniqueExams.add(id);
              }
            }
          }
          const rawPending = localStorage.getItem('lingo_pending_toeic_save');
          if (rawPending) {
            const pending = JSON.parse(rawPending);
            if (pending?.testId && Object.keys(pending?.answers || {}).length > 0) {
              uniqueExams.add(String(pending.testId));
            }
          }
          toeicExamsDone = uniqueExams.size;

          const rawQHistory = localStorage.getItem('lingo_toeic_question_history');
          if (rawQHistory) {
            const parsedQ = JSON.parse(rawQHistory);
            const records = parsedQ?.records || parsedQ;
            if (records && typeof records === 'object') {
              toeicQuestionsDone = Object.values(records).filter(
                (r: unknown) => r && typeof r === 'object' && ((r as { attemptCount?: number }).attemptCount ?? 1) > 0
              ).length;
            }
          }
        } catch {
          // ignore
        }
      }

      const studyBadge =
        toeicStudyTotal > 0
          ? toeicChaptersDone > 0 && toeicLessonsDone > 0
            ? `${toeicChaptersDone} ch · ${toeicLessonsDone} bài`
            : `${toeicStudyTotal} mục xong`
          : '0–990';

      title = 'Luyện thi TOEIC';
      subtitle = 'Chọn làm Full Test, luyện từng Part hoặc học theo lộ trình';
      gridLayout = 'grid grid-cols-3 gap-2.5 py-1 md:gap-3.5';
      modalMaxWidth = 'md:max-w-[540px]';
      options = [
        {
          id: 'toeic-exam',
          icon: <FileText className="w-4 h-4 text-indigo-600" />,
          title: 'Full Test',
          description: 'Thi thử 200 câu 120 phút chuẩn ETS',
          href: '/toeic',
          badge: toeicExamsDone > 0 ? `Đã thi ${toeicExamsDone}` : '200 câu',
          badgeColor: 'bg-indigo-600 text-white',
          iconBg: 'bg-indigo-50/80 text-indigo-600',
        },
        {
          id: 'toeic-parts',
          icon: <Target className="w-4 h-4 text-sky-600" />,
          title: 'Luyện từng Part',
          description: 'Chọn Part 1–7 & luyện theo câu sai',
          href: '/toeic?tab=practice_parts&part=1',
          badge: toeicQuestionsDone > 0 ? `${toeicQuestionsDone} câu` : '7 Parts',
          badgeColor: 'bg-sky-600 text-white',
          iconBg: 'bg-sky-50/80 text-sky-600',
        },
        {
          id: 'toeic-placement',
          icon: <Target className="w-4 h-4 text-amber-600" />,
          title: 'Test Đầu Vào Thích Ứng',
          description: '26 câu (~15p) · Định vị điểm L&R & đề xuất lộ trình cá nhân',
          href: '/toeic/placement',
          badge: '15p Miễn phí',
          badgeColor: 'bg-amber-600 text-white',
          iconBg: 'bg-amber-50/80 text-amber-600',
        },
        {
          id: 'toeic-vocab',
          icon: <BookOpen className="w-4 h-4 text-emerald-600" />,
          title: 'Học Lộ Trình & Lý Thuyết',
          description: 'Từ mất gốc 0–350 đến 990 · Từ vựng & Chiến thuật',
          href: '/toeic/learn?view=syllabus',
          badge: studyBadge,
          badgeColor: 'bg-emerald-600 text-white',
          iconBg: 'bg-emerald-50/80 text-emerald-600',
        },
      ];
      break;
    }

    case 'practice':
      title = 'Trung tâm Luyện tập';
      subtitle = 'Chọn nhanh kỹ năng & hoạt động muốn luyện ngay';
      gridLayout = 'grid grid-cols-3 gap-2 py-1 md:gap-3';
      modalMaxWidth = 'md:max-w-[560px]';
      options = [
        {
          id: 'verb-drill',
          icon: <Zap className="w-4 h-4 text-violet-600" />,
          title: 'Quiz nhớ nhanh',
          description: 'Trắc nghiệm nhanh A·B·C·D',
          href: withClass('/practice/verb-drill'),
          badge: 'A·B·C·D',
          badgeColor: 'bg-violet-600 text-white',
          iconBg: 'bg-violet-50/80 text-violet-600',
        },
        {
          id: 'flashcard-free',
          icon: <BookOpen className="w-4 h-4 text-indigo-600" />,
          title: 'Flashcard tự do',
          description: 'Lật thẻ không chờ hạn FSRS',
          href: withClass('/flashcard?mode=free'),
          badge: 'Không chờ',
          badgeColor: 'bg-indigo-100 text-indigo-800',
          iconBg: 'bg-indigo-50/80 text-indigo-600',
        },
        {
          id: 'games',
          icon: <Gamepad2 className="w-4 h-4 text-fuchsia-600" />,
          title: 'Sân chơi Game',
          description: 'WordCrush 1v1 & mini games',
          href: '/practice/games',
          badge: 'Mini game',
          badgeColor: 'bg-fuchsia-100 text-fuchsia-800',
          iconBg: 'bg-fuchsia-50/80 text-fuchsia-600',
        },
        {
          id: 'vocab-station',
          icon: <Sparkles className="w-4 h-4 text-amber-600" />,
          title: '100 Động từ cốt lõi',
          description: 'Đọc, đục lỗ & ghép câu S-V-O',
          href: '/practice/vocab-station',
          badge: 'A0–A1',
          badgeColor: 'bg-amber-100 text-amber-800',
          iconBg: 'bg-amber-50/80 text-amber-600',
        },
        {
          id: 'codemix',
          icon: <PenLine className="w-4 h-4 text-sky-600" />,
          title: 'Đặt câu CodeMix',
          description: 'Viết câu từ vựng & AI gợi ý',
          href: '/practice/codemix',
          badge: 'Viết câu',
          badgeColor: 'bg-sky-100 text-sky-800',
          iconBg: 'bg-sky-50/80 text-sky-600',
        },
        {
          id: 'reading-library',
          icon: <FileText className="w-4 h-4 text-emerald-600" />,
          title: 'Thư viện bài đọc',
          description: '619 bài đọc song ngữ A1–C2',
          href: '/practice/reading-library',
          badge: '619 bài',
          badgeColor: 'bg-emerald-100 text-emerald-800',
          iconBg: 'bg-emerald-50/80 text-emerald-600',
        },
        {
          id: 'listening-video',
          icon: <Headphones className="w-4 h-4 text-purple-600" />,
          title: 'Luyện nghe Video',
          description: 'Phụ đề song ngữ đồng bộ',
          href: '/practice/listening',
          badge: 'Song ngữ',
          badgeColor: 'bg-purple-100 text-purple-800',
          iconBg: 'bg-purple-50/80 text-purple-600',
        },
        {
          id: 'speaking-ai',
          icon: <Mic className="w-4 h-4 text-rose-600" />,
          title: 'Luyện nói AI',
          description: 'Phản xạ nói & sửa phát âm',
          href: '/student/speaking/foundation',
          badge: 'A0–C1',
          badgeColor: 'bg-rose-100 text-rose-800',
          iconBg: 'bg-rose-50/80 text-rose-600',
        },
        {
          id: 'toeic-practice',
          icon: <GraduationCap className="w-4 h-4 text-blue-600" />,
          title: 'Thi thử TOEIC',
          description: 'Luyện đề & Part 1–7 chuẩn ETS',
          href: '/toeic',
          badge: 'ETS',
          badgeColor: 'bg-blue-100 text-blue-800',
          iconBg: 'bg-blue-50/80 text-blue-600',
        },
      ];
      break;

    case 'exams':
      title = 'Thi thử & Khảo thí';
      subtitle = 'Chọn kỳ thi chuẩn hóa bạn muốn luyện';
      gridLayout = 'grid grid-cols-3 gap-2.5 py-1 md:gap-3.5';
      modalMaxWidth = 'md:max-w-[540px]';
      options = [
        {
          id: 'exam-toeic',
          icon: (
            <Image
              src="/images/exams/toeic.png"
              alt="TOEIC"
              width={44}
              height={16}
              className="h-4 w-auto object-contain"
            />
          ),
          title: 'TOEIC',
          description: 'Full Test 200 câu & Luyện Part 1–7',
          href: '/toeic',
          badge: '7 Parts',
          badgeColor: 'bg-indigo-600 text-white',
          iconBg: 'bg-white border border-slate-200/80',
        },
        {
          id: 'exam-vstep',
          icon: (
            <Image
              src="/images/exams/vstep.png"
              alt="VSTEP"
              width={44}
              height={16}
              className="h-4 w-auto object-contain"
            />
          ),
          title: 'VSTEP',
          description: 'Đề thi & luyện 4 kỹ năng Bộ GD&ĐT',
          href: '/vstep',
          badge: 'B1–B2–C1',
          badgeColor: 'bg-blue-600 text-white',
          iconBg: 'bg-white border border-slate-200/80',
        },
        {
          id: 'exam-vnu',
          icon: (
            <Image
              src="/images/exams/vnu-test.png"
              alt="VNU Test"
              width={44}
              height={16}
              className="h-4 w-auto object-contain"
            />
          ),
          title: 'VNU Test',
          description: 'Chuẩn đầu ra Bậc 3 · ULIS ĐHQGHN',
          href: '/vnu-bac-3',
          badge: 'Bậc 3 / B1',
          badgeColor: 'bg-emerald-600 text-white',
          iconBg: 'bg-white border border-slate-200/80',
        },
      ];
      break;
  }

  const handleStartCustomReview = () => {
    if (selectedModes.length === 0) return;
    trackFeatureEvent({
      feature: 'popup_action',
      eventType: 'click',
      mode: 'review:custom',
      meta: { modalType: type, items: selectedModes },
    });
    const href = buildReviewHref(
      `/review/session?mode=custom&items=${selectedModes.join(',')}`,
    );
    handleClose();
    router.push(href);
  };

  const mcqOptions = ITEM_MODE_OPTIONS.filter((o) => o.group === 'mcq');
  const typeOptions = ITEM_MODE_OPTIONS.filter((o) => o.group === 'type');

  const renderGroupPills = (groupOpts: typeof ITEM_MODE_OPTIONS) => (
    <div className="grid grid-cols-2 gap-1.5">
      {groupOpts.map((opt) => {
        const checked = selectedModes.includes(opt.id);
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={checked}
            onClick={() => toggleItemMode(opt.id)}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer active:scale-[0.98] ${
              checked
                ? 'border-indigo-500 bg-indigo-50/75 ring-1 ring-indigo-500/25'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <span className="text-sm shrink-0 leading-none">{opt.emoji}</span>
            <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-slate-800">
              {opt.title}
            </span>
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                checked
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-300 bg-white text-transparent'
              }`}
            >
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 md:p-6 bg-black/40 md:bg-black/45 backdrop-blur-[2px] md:backdrop-blur-[3px] animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === overlayRef.current) handleClose();
      }}
    >
      <div
        className={`w-full max-w-[350px] ${modalMaxWidth} max-h-[90dvh] bg-white rounded-2xl md:rounded-3xl border border-slate-200/90 shadow-2xl p-4 md:p-6 flex flex-col gap-3 md:gap-4 animate-in zoom-in-95 duration-150 overflow-y-auto`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {/* Modal Header */}
        <div className="flex items-center md:items-start justify-between border-b border-slate-100 pb-2.5 md:pb-3.5 shrink-0 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {type === 'review' && showCustomPicker && (
              <button
                type="button"
                onClick={() => setShowCustomPicker(false)}
                className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer"
                aria-label="Quay lại"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 md:gap-2">
                <h2 className="text-sm md:text-lg font-black tracking-tight text-slate-900 leading-tight truncate">
                  {title}
                </h2>
                {titleBadge}
              </div>
              <p className="text-[10.5px] md:text-xs text-slate-500 font-medium mt-0.5 md:mt-1 truncate">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center shrink-0 -mr-1 -mt-1 md:mr-0 md:mt-0 text-xs md:text-sm font-bold active:scale-95 transition-all cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main 6-card Grid OR Custom 2-group Picker */}
        {type === 'review' && showCustomPicker ? (
          <div className="space-y-3 py-0.5">
            {/* Group 1: Chọn 4 đáp án */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-sky-700">
                  Chọn 4 đáp án
                </span>
                <button
                  type="button"
                  onClick={() => toggleGroup(PRESET_MCQ_ONLY)}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  {isGroupFull(PRESET_MCQ_ONLY) ? 'Bỏ nhóm' : 'Chọn nhóm'}
                </button>
              </div>
              {renderGroupPills(mcqOptions)}
            </div>

            {/* Group 2: Tự gõ phím */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[11px] font-black uppercase tracking-wider text-amber-700">
                  Tự gõ phím
                </span>
                <button
                  type="button"
                  onClick={() => toggleGroup(PRESET_TYPE_ONLY)}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  {isGroupFull(PRESET_TYPE_ONLY) ? 'Bỏ nhóm' : 'Chọn nhóm'}
                </button>
              </div>
              {renderGroupPills(typeOptions)}
            </div>

            <button
              type="button"
              disabled={selectedModes.length === 0}
              onClick={handleStartCustomReview}
              className="w-full h-10 md:h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs md:text-sm font-black shadow-sm transition active:scale-[0.99] cursor-pointer disabled:cursor-not-allowed"
            >
              {selectedModes.length > 0
                ? `Bắt đầu ôn (${selectedModes.length} dạng đã chọn) →`
                : 'Chọn ít nhất 1 dạng bài để bắt đầu'}
            </button>
          </div>
        ) : (
          <div className={gridLayout}>
            {options.map((opt) => {
              const cardInner = (
                <div className="group relative flex flex-col items-center justify-center w-full min-h-[72px] md:min-h-[112px] rounded-xl md:rounded-2xl border border-slate-200/90 bg-white hover:border-indigo-400 hover:bg-slate-50 md:hover:bg-indigo-50/30 md:hover:shadow-md active:scale-95 md:active:scale-[0.98] transition-all shadow-3xs md:shadow-none cursor-pointer text-center p-2 md:p-3.5">
                  {opt.badge && (
                    <span
                      className={`absolute -top-1.5 -right-1 md:-top-2 md:right-2.5 text-[7.5px] md:text-[10px] font-black px-1.5 md:px-2 py-0.2 md:py-0.5 rounded-full shadow-3xs md:shadow-xs whitespace-nowrap ring-1 md:ring-2 ring-white ${
                        opt.badgeColor || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  )}
                  <div
                    className={`w-7 h-7 md:w-10 md:h-10 rounded-lg md:rounded-xl flex items-center justify-center mb-1 md:mb-2 shrink-0 md:transition-transform md:group-hover:scale-105 ${
                      opt.iconBg || 'bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-center md:scale-115">
                      {opt.icon}
                    </div>
                  </div>
                  <span className="text-[10px] md:text-sm font-black text-slate-800 leading-tight md:leading-snug line-clamp-2 md:line-clamp-none max-w-full group-hover:text-indigo-600 transition-colors">
                    {opt.title}
                  </span>
                  {opt.description && (
                    <span className="hidden md:block mt-1 text-[11px] font-medium text-slate-500 leading-tight line-clamp-2">
                      {opt.description}
                    </span>
                  )}
                </div>
              );

              if (opt.href) {
                return (
                  <Link
                    key={opt.id}
                    href={opt.href}
                    prefetch={canPrefetch ? undefined : false}
                    onClick={() => {
                      trackFeatureEvent({
                        feature: 'popup_action',
                        eventType: 'click',
                        mode: `${type}:${opt.id}`,
                        path: opt.href,
                        meta: { modalType: type, optionId: opt.id, badge: opt.badge ?? null },
                      });
                      handleClose();
                    }}
                    className="block w-full"
                  >
                    {cardInner}
                  </Link>
                );
              }

              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => {
                    trackFeatureEvent({
                      feature: 'popup_action',
                      eventType: 'click',
                      mode: `${type}:${opt.id}`,
                      meta: { modalType: type, optionId: opt.id, badge: opt.badge ?? null },
                    });
                    opt.onClick?.();
                    handleClose();
                  }}
                  className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl md:rounded-2xl"
                >
                  {cardInner}
                </button>
              );
            })}
          </div>
        )}

        {/* Free review toggle (chỉ hiện khi reviewDueCount === 0 để tránh rối mắt) */}
        {type === 'review' && reviewDueCount === 0 && (
          <label
            className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition select-none shrink-0 ${
              freeReview
                ? 'border-amber-300 bg-amber-50/80 text-amber-950'
                : 'border-indigo-200 bg-indigo-50/50 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Sparkles
                className={`w-3.5 h-3.5 shrink-0 ${
                  freeReview ? 'text-amber-600' : 'text-indigo-500'
                }`}
              />
              <span className="truncate text-[11px] md:text-xs font-bold leading-tight">
                Hết từ đến hạn · Ôn tự do (tất cả từ đã học)
              </span>
            </div>
            <input
              type="checkbox"
              checked={freeReview}
              onChange={(e) => setFreeReviewOverride(e.target.checked)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                freeReview ? 'bg-amber-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  freeReview ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
          </label>
        )}

        {/* Modal Footer */}
        <div className="pt-2 md:pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] md:text-xs text-slate-400 shrink-0">
          {type === 'review' && !showCustomPicker ? (
            <button
              type="button"
              onClick={() => setShowCustomPicker(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100 active:scale-95 transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>🎛️ Tự chọn dạng chơi</span>
            </button>
          ) : (
            <>
              <span className="flex items-center gap-1 md:hidden">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {type === 'review'
                  ? 'Chọn đúng các dạng bạn muốn luyện'
                  : 'Chạm ô vuông để bắt đầu'}
              </span>
              <span className="hidden md:flex items-center gap-1.5 font-medium">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                {type === 'review'
                  ? 'Chỉ ra đúng các dạng bài bạn đã chọn · ESC để đóng'
                  : 'Chọn một chế độ để bắt đầu · Nhấn ESC để đóng'}
              </span>
            </>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="font-bold text-slate-500 hover:text-slate-800 active:scale-95 transition-all cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
