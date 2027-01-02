'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Flag,
  Headphones,
  Layers,
  Mic,
  Play,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  getEncyclopediaChapterMeta,
} from '@/lib/toeic-encyclopedia-meta';
import {
  playToeicSentenceAudio,
  stopToeicAudio,
  type EncyclopediaProgressState,
} from '@/lib/use-toeic-encyclopedia';
import { buildBankPracticeRoute } from '@/lib/toeic-practice-types';

export interface ToeicFourSkillsExpeditionRoadmapProps {
  progress: EncyclopediaProgressState;
  learningTrack?: 'lr_only' | 'four_skills';
  targetBand?: '350' | '450' | '600' | '730' | '860' | '990';
  onOpenChapter: (chId: string) => void;
  onOpenLesson?: (lessonId: string) => void;
  onOpenWordFamilyStudio: () => void;
  onOpenSpeakingWritingStudio: () => void;
  onOpenCertificate: () => void;
}

const SW_ONLY_CHAPTERS = new Set<string>([
  'ch36', 'ch37', 'ch38', 'ch39', 'ch40', 'ch41', 'ch42', 'ch43', 'ch44', 'ch45', 'ch46', 'ch47',
]);

interface RoadmapWeekSpec {
  week: number;
  fastWeekLabel: string;
  scoreBand: string;
  focusTitle: string;
  chapterIds: readonly string[];
  fsrsTarget: string;
  speakingDaysLabel: string;
  speakingDays: readonly number[];
  bankDrillLabel: string;
  bankHref: string;
}

interface RoadmapStageSpec {
  stage: 1 | 2 | 3 | 4;
  title: string;
  scoreLeap: string;
  swTarget: string;
  stdDuration: string;
  fastDuration: string;
  cliffDay: string;
  cliffSymptom: string;
  safetyValveTitle: string;
  safetyValveAction: string;
  exitGates: readonly string[];
  weeks: readonly RoadmapWeekSpec[];
}

const EXPEDITION_STAGES: readonly RoadmapStageSpec[] = [
  {
    stage: 1,
    title: 'Chặng 1 · Khóa Xương Sống Tốc Độ & Tả Tranh Nền',
    scoreLeap: 'L&R 550 → 700',
    swTarget: 'S&W 130/200',
    stdDuration: 'Tuần 1–2 (Ngày 01–14)',
    fastDuration: 'Tuần 1 Fast-Track',
    cliffDay: 'Điểm gãy Ngày 4 · Tụt hứng khởi ban đầu',
    cliffSymptom: 'Bận tăng ca 1 buổi dễ sinh tâm lý bỏ luôn cả tuần.',
    safetyValveTitle: 'Khiên Cứu Hộ 3 Phút (Streak Saver)',
    safetyValveAction:
      'Bật Khiên 3 Phút ngay bên dưới: nghe 3 cụm C1 + nhìn 1 ảnh thật đọc to 2 câu mô tả rồi nghỉ ngay, không dồn nợ bài sang hôm sau.',
    exitGates: [
      'Part 5 ngữ pháp cốt lõi: giải ≤ 25 giây/câu, đạt độ chính xác ≥ 75%',
      'Listening Part 1 ảnh thật (4 giọng US/UK/AU/CA): nghe mù đạt ≥ 80%',
      'Speaking Q1–Q2 đọc đúng ngắt nhịp; Q3–Q4 tả ảnh đủ 30s với ≤ 4 lần khựng > 0,8s',
      'Writing Q1–Q5: viết chuẩn 1 câu duy nhất chứa đủ 2 từ khóa bắt buộc (không lỗi tách câu)',
    ],
    weeks: [
      {
        week: 1,
        fastWeekLabel: 'Nửa đầu Tuần 1',
        scoreBand: '550 → 630',
        focusTitle: 'Gọt giới từ 5 giây, Part 1 ảnh thật & Nhịp đọc to Q1–Q2',
        chapterIds: ['ch01', 'ch02', 'ch08', 'ch15', 'ch29', 'ch36', 'ch44'],
        fsrsTarget: 'Ch29 · 100 thẻ Họ từ khối A–L (10 thẻ Audio-Cloze/ngày)',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 01–04 + Kịch bản Read Aloud Ch36',
        speakingDays: [1, 2, 3, 4],
        bankDrillLabel: '10 câu Part 1 + 15 câu Part 5 chưa làm',
        bankHref: buildBankPracticeRoute({
          part: 5,
          limit: 15,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'pos-word-form',
        }),
      },
      {
        week: 2,
        fastWeekLabel: 'Nửa sau Tuần 1',
        scoreBand: '630 → 700',
        focusTitle: 'Phân từ/Đại từ, Part 2 nền, Tả tranh 30s lưới 5 vùng & Câu tranh Q1–Q5',
        chapterIds: ['ch03', 'ch04', 'ch09', 'ch16', 'ch30', 'ch37', 'ch40'],
        fsrsTarget: 'Ch30 · 100 thẻ Họ từ khối M–Z & cặp tính từ cùng gốc',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 05–07 + Tả ảnh 30s & Viết 1 câu theo ảnh',
        speakingDays: [5, 6, 7],
        bankDrillLabel: '20 câu Part 5 ép tốc độ + 15 câu Part 2 trực diện',
        bankHref: buildBankPracticeRoute({
          part: 2,
          limit: 15,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'p2-direct-traps',
        }),
      },
    ],
  },
  {
    stage: 2,
    title: 'Chặng 2 · Mở Khóa Nghe 4 Giọng & Phản Xạ 3 Giây',
    scoreLeap: 'L&R 700 → 830',
    swTarget: 'S&W 160/200',
    stdDuration: 'Tuần 3–4 (Ngày 15–28)',
    fastDuration: 'Tuần 2 Fast-Track',
    cliffDay: 'Điểm gãy Ngày 14 · Bức tường nối âm 4 giọng Anh – Mỹ – Úc – Canada',
    cliffSymptom: 'Nghe Part 2 gián tiếp và Part 3 nhanh dễ nản vì tưởng mình "điếc tiếng Anh".',
    safetyValveTitle: 'Phanh Thính Giác: 10 Thẻ Audio-Cloze',
    safetyValveAction:
      'Tạm ngừng làm đề nghe dài 48 giờ; chuyển sang nghe điền 10 thẻ câu ví dụ FSRS để tai bắt lại cụm biến âm trước khi quay lại đề ETS.',
    exitGates: [
      'Part 5 nâng cao (Đảo ngữ, Giả định, Hòa hợp S–V): giải ≤ 18 giây/câu, đúng ≥ 85%',
      'Listening Part 2 gián tiếp (ẩn chữ hoàn toàn): bắt đúng bẫy bác bỏ tiền đề ≥ 80%',
      'Speaking Auto-WPM đạt ≥ 110 từ/phút ở vòng 45s; Q5–Q7 mở lời trong ≤ 1,5 giây',
      'Writing Email Q6–Q7: hoàn thành khung 5 phần trong 10 phút với 0 lỗi giới từ L1',
    ],
    weeks: [
      {
        week: 3,
        fastWeekLabel: 'Nửa đầu Tuần 2',
        scoreBand: '700 → 770',
        focusTitle: 'Đảo ngữ/Giả định C1, Part 2 trả lời vòng (+159%) & Phản xạ Q5–Q7',
        chapterIds: ['ch05', 'ch06', 'ch10', 'ch17', 'ch31', 'ch38', 'ch45'],
        fsrsTarget: 'Ch31 · 100 Trạng từ sát thủ Part 5',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 08–11 + Phản xạ phỏng vấn 3s Q5–Q7',
        speakingDays: [8, 9, 10, 11],
        bankDrillLabel: '20 câu Part 2 gián tiếp ẩn chữ',
        bankHref: buildBankPracticeRoute({
          part: 2,
          limit: 20,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'p2-indirect-pragmatic',
        }),
      },
      {
        week: 4,
        fastWeekLabel: 'Nửa sau Tuần 2',
        scoreBand: '770 → 830',
        focusTitle: 'Hội thoại Part 3 ba người, Lịch trình ẩn chữ Q8–Q10 & Email 10 phút',
        chapterIds: ['ch07', 'ch11', 'ch18', 'ch19', 'ch20', 'ch32', 'ch41'],
        fsrsTarget: 'Ch32 · 120 Động từ đơn đa dụng & đồng nghĩa Part 7',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 12–15 + Q8–Q10 (Q10 nghe 2 lần) + 2 Email Q6–Q7',
        speakingDays: [12, 13, 14, 15],
        bankDrillLabel: '12 câu Part 3 hội thoại 3 người & hàm ý trích dẫn',
        bankHref: buildBankPracticeRoute({
          part: 3,
          limit: 12,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'p3-three-speaker-implied',
        }),
      },
    ],
  },
  {
    stage: 3,
    title: 'Chặng 3 · Phá Bẫy C1, Bản Vẽ Mặt Bằng & Lập Luận 60 Giây',
    scoreLeap: 'L&R 830 → 930',
    swTarget: 'S&W 180/200',
    stdDuration: 'Tuần 5–6 (Ngày 29–42)',
    fastDuration: 'Tuần 3 Fast-Track',
    cliffDay: 'Điểm gãy Ngày 28 · Quá tải đọc dài & Trắng não trước đồng hồ 30s/60s',
    cliffSymptom: 'Vừa đọc chuỗi Group Chat dài vừa phải nói 60s dễ gây căng thẳng ngừng nói.',
    safetyValveTitle: 'Khung Cứng Lưới 5 Vùng & PREP-Concession',
    safetyValveAction:
      'Không ứng biến tự do: bật Lưới 5 vùng trên ảnh thật (nói đúng 1 câu/vùng) và dùng đúng 6 câu chuyện doanh nghiệp đa năng cho mọi đề Q11.',
    exitGates: [
      'Reading Part 6 (4 đoạn = 16 câu, gồm 4 câu chèn câu): hoàn tất trọn vẹn ≤ 8 phút',
      'Listening Part 3–4 kèm bản vẽ mặt bằng, hóa đơn & biểu đồ: đạt độ chính xác ≥ 85%',
      'Speaking Auto-WPM đạt ≥ 130 từ/phút ở vòng nén 30s (≤ 2 lần khựng); Q11 đủ cấu trúc nhượng bộ',
      'Writing Email nâng cao (Ch42): xử lý trọn 6 kịch bản khiếu nại/đổi lịch với 0 bẫy L1',
    ],
    weeks: [
      {
        week: 5,
        fastWeekLabel: 'Nửa đầu Tuần 3',
        scoreBand: '830 → 885',
        focusTitle: 'Từ đa nghĩa, Part 4 đổi ý, Mặt bằng Exhibition Hall C & Lập luận Q11 60s',
        chapterIds: ['ch12', 'ch13', 'ch21', 'ch22', 'ch33', 'ch39', 'ch46'],
        fsrsTarget: 'Ch12–13 & Ch33 · Phrasal Verbs, Giới từ C1 & 120 Tính từ phân hóa',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 16–19 + Gắn 80 Cụm Nói C1 (Ch46) vào Q11',
        speakingDays: [16, 17, 18, 19],
        bankDrillLabel: '9 câu Part 3–4 biểu đồ & mặt bằng',
        bankHref: buildBankPracticeRoute({
          part: 3,
          limit: 9,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'p34-graphic',
        }),
      },
      {
        week: 6,
        fastWeekLabel: 'Nửa sau Tuần 3',
        scoreBand: '885 → 930',
        focusTitle: 'Tháp Kin 120, Part 6 chèn câu, Group Chat 5 người & Khóa 16 bẫy giới từ L1',
        chapterIds: ['ch14', 'ch23', 'ch24', 'ch25', 'ch34', 'ch42'],
        fsrsTarget: 'Ch14, Ch34 & Ch46 · 120 Kin no Phrase + 120 Danh từ Người/Vật + 80 Cụm Nói',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 20–23 + Soát sạch 16 bẫy L1 trong Email Q6–Q7',
        speakingDays: [20, 21, 22, 23],
        bankDrillLabel: '16 câu Part 6 mạch văn & 15 câu Part 7 chuỗi chat',
        bankHref: buildBankPracticeRoute({
          part: 6,
          limit: 16,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'part6-cohesion',
        }),
      },
    ],
  },
  {
    stage: 4,
    title: 'Chặng 4 · Đỉnh Tháp 990 L&R & Lưu Loát Tự Động 200/200',
    scoreLeap: 'L&R 930 → 990',
    swTarget: 'S&W 200/200',
    stdDuration: 'Tuần 7–8 (Ngày 43–56)',
    fastDuration: 'Tuần 4 Fast-Track',
    cliffDay: 'Điểm gãy Ngày 45 · Chững điểm vùng cao 930–960 (Plateau)',
    cliffSymptom: 'Cày thêm nhiều đề mới nhưng vẫn mất 2–3 câu bẫy suy luận cuối đề.',
    safetyValveTitle: 'Quy Trình Hiro Maeda 3-Try Reset',
    safetyValveAction:
      'Ngừng làm đề mới tràn lan 72 giờ; gom riêng câu sai giải lại 3 lượt (Lượt 1 bấm giờ -> Lượt 2 không giới hạn giờ -> Lượt 3 đối chiếu cặp Paraphrase Ch35).',
    exitGates: [
      'Đạt chuẩn 5 mốc đồng hồ IIG 75 phút: câu 131 (còn 65p) → 147 (57p) → 176 (32p) → 186 (20p) → 200 (02p)',
      'Tam giác hóa Part 7 Đoạn Kép & Đoạn Ba (Q176–Q200): đạt tỷ lệ đúng ≥ 92%',
      'Full Listening 100 câu đạt 475–495/495; Speaking Auto-WPM ổn định 140–155 từ/phút (0–1 lần khựng)',
      'Writing Luận Q8 đạt 320–380 từ trong 30 phút qua Khung 4 bước, tích hợp ≥ 4 cụm diễn ngôn C1 Ch47',
    ],
    weeks: [
      {
        week: 7,
        fastWeekLabel: 'Nửa đầu Tuần 4',
        scoreBand: '930 → 965',
        focusTitle: 'Tam giác hóa Đoạn Kép/Ba, Đồng hồ 75p IIG & Bài luận Q8 4 bước (320+ từ)',
        chapterIds: ['ch26', 'ch27', 'ch28', 'ch35', 'ch43'],
        fsrsTarget: 'Ch35 · 200 Cụm Paraphrase tần suất cao theo 8 kịch bản',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 24–27 + Soạn 2 bài luận Q8 trên Khung 4 ô C1',
        speakingDays: [24, 25, 26, 27],
        bankDrillLabel: '15 câu Part 7 Đoạn Ba (Q186–Q200) bấm giờ gắt',
        bankHref: buildBankPracticeRoute({
          part: 7,
          limit: 15,
          mode: 'practice',
          filterMode: 'unseen',
          topic: 'p7-triple-passage',
        }),
      },
      {
        week: 8,
        fastWeekLabel: 'Nửa sau Tuần 4',
        scoreBand: 'Đỉnh 990 & 200',
        focusTitle: '80 Cụm Viết Điều Hành C1, Xóa sạch hồ sơ câu sai 3-Try & Tổng duyệt Full Test',
        chapterIds: ['ch47'],
        fsrsTarget: 'Ch47 · 80 Cụm Email & Luận C1 + Duyệt thẻ FSRS chu kỳ 21d/45d',
        speakingDaysLabel: 'Nói 4/3/2 Ngày 28–30 + 2 Đề Thi Thử Full 11 Câu Speaking',
        speakingDays: [28, 29, 30],
        bankDrillLabel: 'Phòng Thi Thử Full Test 200 Câu Chuẩn Giờ IIG',
        bankHref: '/toeic?tab=full_test',
      },
    ],
  },
] as const;

const RESCUE_CHUNKS: ReadonlyArray<{ en: string; vi: string }> = [
  {
    en: 'To be honest, my top priority when handling tight deadlines is clear team alignment.',
    vi: 'Mở câu phản xạ 1,5 giây (Q5–Q7 & Q11)',
  },
  {
    en: 'We kindly request that the revised schedule be circulated prior to Friday afternoon.',
    vi: 'Cấu trúc giảm nhẹ lịch sự C1 (Email Q6–Q7 & Part 6)',
  },
  {
    en: 'Admittedly, the initial cost is higher; nevertheless, long-term productivity gains far outweigh it.',
    vi: 'Cặp nhượng bộ – phản biện ăn điểm tuyệt đối (Q11 & Essay Q8)',
  },
];

const RESCUE_CHUNKS_FOUNDATION: ReadonlyArray<{ en: string; vi: string }> = [
  {
    en: 'The woman is typing on a laptop at her desk.',
    vi: 'Part 1 cơ bản: Ai + is V-ing + ở đâu',
  },
  {
    en: 'Where is the meeting room? Down the hall on your left.',
    vi: 'Part 2 Where -> trả lời nơi chốn, bỏ qua Yes/No',
  },
  {
    en: 'Please send the signed form before five o’clock.',
    vi: 'Câu đơn văn phòng: Động từ + Tân ngữ + Thời gian',
  },
];

export function ToeicFourSkillsExpeditionRoadmap({
  progress,
  learningTrack = 'lr_only',
  targetBand = '450',
  onOpenChapter,
  onOpenLesson,
  onOpenWordFamilyStudio,
  onOpenSpeakingWritingStudio,
  onOpenCertificate,
}: ToeicFourSkillsExpeditionRoadmapProps) {
  const isLrOnly = learningTrack === 'lr_only';
  const isFoundationUser =
    targetBand === '350' ||
    (progress.placement !== undefined && progress.placement.estimatedTotal < 450);
  const completedChSet = useMemo(
    () => new Set(progress.completedChapters),
    [progress.completedChapters]
  );
  const completedSpkSet = useMemo(
    () => new Set(progress.speakingCompletedDays || []),
    [progress.speakingCompletedDays]
  );

  // Compute completion stats per stage (exclude S&W chapters & speaking days when learningTrack === 'lr_only')
  const stageStats = useMemo(() => {
    return EXPEDITION_STAGES.map((st) => {
      const rawChIds = st.weeks.flatMap((w) => w.chapterIds);
      const chIds = isLrOnly ? rawChIds.filter((id) => !SW_ONLY_CHAPTERS.has(id)) : rawChIds;
      const doneCh = chIds.filter((id) => completedChSet.has(id)).length;
      const spkDays = isLrOnly ? [] : st.weeks.flatMap((w) => w.speakingDays);
      const doneSpk = spkDays.filter((d) => completedSpkSet.has(d)).length;
      const totalUnits = chIds.length + spkDays.length;
      const doneUnits = doneCh + doneSpk;
      const pct = totalUnits > 0 ? Math.round((doneUnits * 100) / totalUnits) : 0;
      return {
        stage: st.stage,
        totalCh: chIds.length,
        doneCh,
        totalSpk: spkDays.length,
        doneSpk,
        pct,
      };
    });
  }, [completedChSet, completedSpkSet, isLrOnly]);

  const rescueChunks = isFoundationUser || isLrOnly ? RESCUE_CHUNKS_FOUNDATION : RESCUE_CHUNKS;

  const recommendedStageNum = useMemo((): 1 | 2 | 3 | 4 => {
    const firstIncomplete = stageStats.find((s) => s.pct < 100);
    return firstIncomplete ? firstIncomplete.stage : 4;
  }, [stageStats]);

  const [selectedStage, setSelectedStage] = useState<1 | 2 | 3 | 4>(1);
  const [paceMode, setPaceMode] = useState<'8w' | '4w'>('8w');
  const [checkedGates, setCheckedGates] = useState<Record<string, boolean>>({});

  // Interactive 3-Minute Busy-Day Shield Runner
  const [isRescueOpen, setIsRescueOpen] = useState<boolean>(false);
  const [rescueSecLeft, setRescueSecLeft] = useState<number>(180);
  const [isRescueRunning, setIsRescueRunning] = useState<boolean>(false);
  const [rescueDoneToday, setRescueDoneToday] = useState<boolean>(false);

  useEffect(() => {
    setSelectedStage(recommendedStageNum);
  }, [recommendedStageNum]);

  useEffect(() => {
    if (!isRescueRunning) return;
    const id = setInterval(() => {
      setRescueSecLeft((prev) => {
        if (prev <= 1) {
          setIsRescueRunning(false);
          setRescueDoneToday(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isRescueRunning]);

  useEffect(() => {
    return () => {
      stopToeicAudio();
    };
  }, []);

  const activeStageObj =
    EXPEDITION_STAGES.find((s) => s.stage === selectedStage) || EXPEDITION_STAGES[0];
  const activeStageStat = stageStats[selectedStage - 1];
  const knownVocabCount = useMemo(
    () => Object.values(progress.vocabSrs).filter((v) => v === 'known').length,
    [progress.vocabSrs]
  );

  return (
    <div className="space-y-6">
      {/* ── 1. HERO EXPEDITION BANNER & PACE SWITCHER ── */}
      <section className="p-5 sm:p-7 rounded-xs border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="font-mono text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              {isLrOnly
                ? 'Lộ Trình Chuẩn IIG Phổ Biến · Tập Trung 2 Kỹ Năng L&R (0–990)'
                : 'Bản Đồ Tư Duy Một Dòng Chảy · Học Đan Xen 4 Kỹ Năng Từ Ngày Đầu'}
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {isLrOnly
                ? 'Hành Trình Chinh Phục TOEIC Listening & Reading (Từ Chặng 0 Mất Gốc Đến 990)'
                : 'Hành Trình Chinh Phục TOEIC L&R + Speaking & Writing (Chặng 0 → 4)'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              Gom gọn <strong>47 chương sách có âm thanh</strong>, <strong>1.294 thẻ FSRS</strong>,{' '}
              <strong>30 ngày nói 4/3/2 tự đo WPM</strong> và <strong>39.930 câu đề thật</strong>{' '}
              thành bản đồ leo đỉnh trực quan. Bấm vào bất kỳ trạm nào trên sườn núi bên dưới để mở
              danh sách bài học và cổng vượt chặng.
            </p>
            {isLrOnly && (
              <p className="text-[11px] font-mono text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/80 px-2.5 py-1.5 rounded-xs inline-block">
                Lưu ý IIG Việt Nam: TOEIC L&amp;R (200 câu) và TOEIC S&amp;W là 2 kỳ thi đăng ký riêng biệt. Các phần S&amp;W bên dưới được đánh dấu tùy chọn.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-xs border border-slate-300 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 font-mono text-xs">
              <button
                type="button"
                onClick={() => setPaceMode('8w')}
                className={`px-3 py-1.5 rounded-xs font-bold cursor-pointer transition ${
                  paceMode === '8w'
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chuẩn 8 Tuần (20p/ngày)
              </button>
              <button
                type="button"
                onClick={() => setPaceMode('4w')}
                className={`px-3 py-1.5 rounded-xs font-bold cursor-pointer transition ${
                  paceMode === '4w'
                    ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Fast-Track 4 Tuần (2×20p)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsRescueOpen((v) => !v);
                if (!isRescueOpen) {
                  setRescueSecLeft(180);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xs border border-amber-500 bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono text-xs font-extrabold cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>{isRescueOpen ? 'Đóng Khiên 3 Phút' : 'Bận Quá? Bật Khiên 3 Phút'}</span>
            </button>
          </div>
        </div>

        {/* Interactive 3-Minute Busy-Day Shield Runner */}
        {isRescueOpen && (
          <div className="p-4 sm:p-5 rounded-xs border-2 border-amber-500 bg-amber-50/85 dark:bg-amber-950/35 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-xs font-extrabold uppercase text-amber-900 dark:text-amber-300">
                  Khiên Cứu Hộ 3 Phút · Chống Đứt Chuỗi Những Ngày Tăng Ca Mệt Mỏi
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                  Chỉ làm đúng 2 việc siêu nhẹ dưới đây trong 180 giây để giữ nóng phản xạ thính giác – phát âm rồi nghỉ ngay:
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span className="px-3 py-1.5 rounded-xs bg-white dark:bg-slate-900 border border-amber-400 text-base font-black tabular-nums">
                  {Math.floor(rescueSecLeft / 60)}:
                  {String(rescueSecLeft % 60).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setIsRescueRunning((r) => !r)}
                  className="px-3 py-1.5 min-h-[36px] rounded-xs bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {isRescueRunning ? 'Tạm dừng' : 'Bấm giờ 3 phút'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
              <div className="lg:col-span-7 space-y-2">
                <div className="font-mono text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300">
                  {isFoundationUser || isLrOnly
                    ? 'Bước 1 (90 giây) · Nghe & nhẩm lại 3 câu lõi L&R:'
                    : 'Bước 1 (90 giây) · Bấm nghe & nhẩm theo 3 cụm ăn điểm C1:'}
                </div>
                {rescueChunks.map((item) => (
                  <div
                    key={item.en}
                    className="p-2.5 rounded-xs bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {item.en}
                      </p>
                      <p className="text-[11px] text-slate-500">{item.vi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        playToeicSentenceAudio(item.en, { accent: 'US', rate: 0.95 })
                      }
                      className="px-2.5 py-1.5 rounded-xs bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 font-mono text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-5 space-y-2">
                <div className="font-mono text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300">
                  Bước 2 (90 giây) · Nhìn ảnh thật &amp; nói thành tiếng 2 câu:
                </div>
                <div className="overflow-hidden rounded-xs border border-slate-300 dark:border-slate-700 bg-slate-900">
                  <Image
                    src="/toeic/encyclopedia/photos/ch15-q3.webp"
                    alt="Ảnh luyện phản xạ nhanh 90 giây"
                    width={640}
                    height={480}
                    unoptimized
                    className="w-full h-40 object-cover block"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Gợi ý: <em>&ldquo;In the center, a presenter is pointing at a rising chart...&rdquo;</em>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRescueRunning(false);
                      setRescueDoneToday(true);
                    }}
                    className={`px-3 py-1.5 rounded-xs font-mono text-xs font-bold shrink-0 cursor-pointer ${
                      rescueDoneToday
                        ? 'bg-emerald-700 text-white'
                        : 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    }`}
                  >
                    {rescueDoneToday ? '✓ Đã giữ chuỗi hôm nay' : 'Chốt xong 3 phút'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Chặng 0: 0 → 450 Foundation Orientation Card (Connected to Live A0-A2 Assets + Placement) */}
        <div
          className={`p-4 sm:p-5 rounded-xs border space-y-3 ${
            isFoundationUser
              ? 'border-2 border-teal-600 bg-teal-50/90 dark:bg-teal-950/35'
              : 'border-teal-300 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/25'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-extrabold uppercase text-teal-800 dark:text-teal-300">
                <span className="px-2 py-0.5 rounded-xs bg-teal-700 text-white">Chặng 0</span>
                <span>0 → 450 · Lấy Lại Gốc Ngữ Âm &amp; Câu Đơn S-V-O</span>
                {isFoundationUser && (
                  <span className="px-2 py-0.5 rounded-xs bg-amber-500 text-slate-950 font-black">
                    ▲ BẠN Ở ĐÂY
                  </span>
                )}
                {progress.placement && (
                  <span className="px-2 py-0.5 rounded-xs border border-teal-400 bg-white dark:bg-slate-900 text-teal-900 dark:text-teal-200 tabular-nums">
                    Test gần nhất: ~{progress.placement.estimatedTotal} ({progress.placement.cefr})
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                Dành cho sinh viên mất gốc hoặc mới bắt đầu: đi theo đúng thứ tự Test đầu vào → 44 âm IPA → 29 bài ngữ pháp A0–A2 → 100 động từ cốt lõi → G00/L00 trước khi lên Chặng 1.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0 font-mono text-xs">
              <Link
                href="/toeic/placement"
                className="px-3 py-2 min-h-[38px] rounded-xs bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 font-bold inline-flex items-center gap-1"
              >
                <span>{progress.placement ? 'Test lại đầu vào (15p)' : 'Test đầu vào thích ứng (15p)'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => onOpenLesson?.('toeic-grammar-00-svo-foundation')}
                className="px-3 py-2 min-h-[38px] rounded-xs bg-teal-700 hover:bg-teal-600 text-white font-bold cursor-pointer"
              >
                G00: S-V-O
              </button>
              <button
                type="button"
                onClick={() => onOpenLesson?.('toeic-listening-00-phonetics-linking-starter')}
                className="px-3 py-2 min-h-[38px] rounded-xs border border-teal-400 dark:border-teal-700 bg-white dark:bg-slate-900 text-teal-900 dark:text-teal-200 font-bold hover:bg-teal-100/70 cursor-pointer"
              >
                L00: Nối âm
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-teal-200/80 dark:border-teal-800/60 font-mono text-xs">
            <Link
              href="/ipa"
              className="px-3 py-2 rounded-xs border border-teal-200 dark:border-teal-800 bg-white/90 dark:bg-slate-900/90 hover:border-teal-600 flex items-center justify-between gap-2 text-slate-800 dark:text-slate-200"
            >
              <span className="truncate font-bold">44 âm IPA chuẩn</span>
              <span className="text-[10px] text-teal-700 dark:text-teal-300 shrink-0">Miễn phí →</span>
            </Link>
            <Link
              href="/grammar?level=A0"
              className="px-3 py-2 rounded-xs border border-teal-200 dark:border-teal-800 bg-white/90 dark:bg-slate-900/90 hover:border-teal-600 flex items-center justify-between gap-2 text-slate-800 dark:text-slate-200"
            >
              <span className="truncate font-bold">29 bài Ngữ pháp A0–A2</span>
              <span className="text-[10px] text-teal-700 dark:text-teal-300 shrink-0">851 bài tập →</span>
            </Link>
            <Link
              href="/practice/vocab-station"
              className="px-3 py-2 rounded-xs border border-teal-200 dark:border-teal-800 bg-white/90 dark:bg-slate-900/90 hover:border-teal-600 flex items-center justify-between gap-2 text-slate-800 dark:text-slate-200"
            >
              <span className="truncate font-bold">100 Động từ S–V–O gốc</span>
              <span className="text-[10px] text-teal-700 dark:text-teal-300 shrink-0">Miễn phí →</span>
            </Link>
          </div>
        </div>

        {/* ── 2. CLICKABLE 2-PANEL VISUAL GRAPHICS: MOUNTAIN MAP + 20-MIN DAILY LOOP ── */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          {/* Visual 1: Interactive Metro-on-a-Mountain 4-Stage SVG */}
          <div className="xl:col-span-7 p-4 rounded-xs border border-slate-200 dark:border-slate-800 bg-[#FAF9F5] dark:bg-slate-950 flex flex-col justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="font-mono text-[11px] font-extrabold uppercase text-slate-700 dark:text-amber-400">
                Bản Đồ Leo Đỉnh 4 Trạm (Bấm Trực Tiếp Vào Trạm Để Xem Chi Tiết)
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {isLrOnly
                  ? `Đã xong ${completedChSet.size} chương · ${knownVocabCount} thẻ FSRS (Chỉ L&R)`
                  : `Đã xong ${completedChSet.size}/47 chương · ${knownVocabCount} thẻ thuộc · ${completedSpkSet.size}/30 ngày nói`}
              </span>
            </div>

            <svg
              viewBox="0 0 640 270"
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Bản đồ tương tác 4 chặng chinh phục TOEIC 990 và Speaking Writing 200"
            >
              <line
                x1="20"
                y1="58"
                x2="620"
                y2="58"
                stroke="#CBD5E1"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <line
                x1="20"
                y1="120"
                x2="620"
                y2="120"
                stroke="#CBD5E1"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <line
                x1="20"
                y1="182"
                x2="620"
                y2="182"
                stroke="#CBD5E1"
                strokeDasharray="3 4"
                strokeWidth="1"
              />

              <path
                d="M 24 246 L 116 196 Q 168 174 214 182 L 314 118 Q 362 92 404 102 L 496 38 Q 522 22 546 48 L 616 176 L 616 246 Z"
                fill="#E6E2D8"
                fillOpacity="0.65"
                stroke="#94A3B8"
                strokeWidth="1"
              />
              <path
                d="M 46 246 L 132 210 Q 182 192 228 198 L 326 140 Q 372 116 414 124 L 504 54 Q 522 38 542 64 L 604 198 L 604 246 Z"
                fill="#DCE8F5"
                fillOpacity="0.7"
                stroke="#475569"
                strokeWidth="1.2"
              />
              <line x1="16" y1="246" x2="624" y2="246" stroke="#64748B" strokeWidth="1.3" />

              {/* Ascending Metro Track */}
              <path
                d="M 112 214 C 174 208, 206 172, 254 158 C 308 142, 344 108, 390 96 C 438 82, 474 60, 514 48"
                fill="none"
                stroke="#1E3A5F"
                strokeWidth="3.2"
                strokeLinecap="round"
              />

              {/* 4 Clickable Station Nodes */}
              {(
                [
                  { st: 1 as const, cx: 112, cy: 214, label: 'Chặng 1', sub: '450 → 700' },
                  { st: 2 as const, cx: 254, cy: 158, label: 'Chặng 2', sub: '700 → 830' },
                  { st: 3 as const, cx: 390, cy: 96, label: 'Chặng 3', sub: '830 → 930' },
                  { st: 4 as const, cx: 514, cy: 48, label: 'Đỉnh 990', sub: isLrOnly ? 'L&R 990' : '+ 200 S&W' },
                ] as const
              ).map((node) => {
                const isSel = selectedStage === node.st;
                const isHere = !isFoundationUser && recommendedStageNum === node.st;
                const stat = stageStats[node.st - 1];
                const fillHex = isSel
                  ? '#D97706'
                  : stat.pct >= 100
                    ? '#1F6E43'
                    : '#131B2E';

                return (
                  <g
                    key={node.st}
                    onClick={() => setSelectedStage(node.st)}
                    style={{ cursor: 'pointer' }}
                  >
                    {isSel && (
                      <circle
                        cx={node.cx}
                        cy={node.cy}
                        r="22"
                        fill="#F59E0B"
                        fillOpacity="0.24"
                      />
                    )}
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r="14"
                      fill={fillHex}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                    />
                    <text
                      x={node.cx}
                      y={node.cy + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill="#FFFFFF"
                    >
                      {stat.pct >= 100 ? '✓' : node.st}
                    </text>

                    <rect
                      x={node.cx - 52}
                      y={node.cy - 48}
                      width="104"
                      height="30"
                      rx="6"
                      fill={isSel ? '#131B2E' : '#FFFFFF'}
                      stroke={isSel ? '#D97706' : '#94A3B8'}
                      strokeWidth="1.3"
                    />
                    <text
                      x={node.cx}
                      y={node.cy - 34}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="700"
                      fill={isSel ? '#FBBF24' : '#0F172A'}
                    >
                      {node.label} ({stat.pct}%)
                    </text>
                    <text
                      x={node.cx}
                      y={node.cy - 22}
                      textAnchor="middle"
                      fontSize="10"
                      fill={isSel ? '#FFFFFF' : '#475569'}
                    >
                      {node.sub}
                    </text>

                    {isHere && (
                      <text
                        x={node.cx}
                        y={node.cy + 30}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill="#8C2D19"
                      >
                        ▲ BẠN Ở ĐÂY
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2">
              {EXPEDITION_STAGES.map((st, idx) => {
                const active = st.stage === selectedStage;
                return (
                  <button
                    key={st.stage}
                    type="button"
                    onClick={() => setSelectedStage(st.stage)}
                    className={`px-2.5 py-2 rounded-xs border text-left font-mono text-xs transition cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950 font-bold'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>Chặng {st.stage}</span>
                      <span className="tabular-nums">{stageStats[idx].pct}%</span>
                    </div>
                    <div className="text-[10px] opacity-85 truncate">{st.scoreLeap}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual 2: 20-Minute 4-Gear Daily Loop Card */}
          <div className="xl:col-span-5 p-4 rounded-xs border border-slate-200 dark:border-slate-800 bg-[#FAF9F5] dark:bg-slate-950 flex flex-col justify-between space-y-3">
            <div className="font-mono text-[11px] font-extrabold uppercase text-slate-700 dark:text-amber-400">
              Động Cơ 20 Phút Hằng Ngày (4 Bánh Răng Không Đọc Thụ Động)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onOpenChapter(activeStageObj.weeks[0]?.chapterIds[0] || 'ch01')
                }
                className="p-3 rounded-xs border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 text-left space-y-1 hover:border-emerald-600 cursor-pointer"
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
                  <span>1. ĐỌC CHẶNG + LOA</span>
                  <span>4 phút</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Đọc 1 chặng ngắn 3–4p &amp; bấm tối thiểu 5 nút <strong>🔊</strong> nghe câu mẫu.
                </p>
              </button>

              <button
                type="button"
                onClick={onOpenWordFamilyStudio}
                className="p-3 rounded-xs border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 text-left space-y-1 hover:border-amber-600 cursor-pointer"
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold text-amber-800 dark:text-amber-400">
                  <span>2. 10 THẺ AUDIO-CLOZE</span>
                  <span>4 phút</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Nghe câu khuyết từ FSRS &amp; khóa chu kỳ nhớ 1d → 3d → 7d → 21d → 45d.
                </p>
              </button>

              <button
                type="button"
                onClick={onOpenSpeakingWritingStudio}
                className="p-3 rounded-xs border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-left space-y-1 hover:border-rose-600 cursor-pointer"
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold text-rose-800 dark:text-rose-400">
                  <span>3. NÓI 4/3/2 &amp; ẢNH THẬT</span>
                  <span>7 phút</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Thu âm nén 60s → 45s → 30s tự đo WPM hoặc tả tranh thật trên lưới 5 vùng.
                </p>
              </button>

              <Link
                href={activeStageObj.weeks[0]?.bankHref || '/toeic/exam/bank'}
                className="p-3 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-left space-y-1 hover:border-slate-600 block"
              >
                <div className="flex items-center justify-between font-mono text-[11px] font-bold text-slate-900 dark:text-sky-300">
                  <span>4. ĐỀ THẬT BẤM GIỜ</span>
                  <span>5 phút</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  Giải 5–15 câu đúng chuyên đề vừa học trong kho 39.930 câu LingoPro.
                </p>
              </Link>
            </div>

            <div className="p-3 rounded-xs border border-amber-300 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/30 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-800 dark:text-amber-100">
                <Clock className="h-4 w-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>
                  {paceMode === '8w'
                    ? 'Nhịp 8 Tuần: 1 vòng 20 phút/ngày · Hoàn tất toàn bộ 47 chương không áp lực.'
                    : 'Nhịp Fast-Track 4 Tuần: 2 vòng 20 phút (Sáng + Tối)/ngày · Về đích trong 28 ngày.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. SELECTED STAGE DEEP-DIVE: WEEKLY CHAPTERS + SAFETY VALVE + EXIT GATE ── */}
      <section className="p-5 sm:p-7 rounded-xs border-2 border-slate-900 dark:border-amber-500/80 bg-white dark:bg-slate-900 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span className="px-2.5 py-0.5 rounded-xs bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950 font-extrabold">
                { paceMode === '8w' ? activeStageObj.stdDuration : activeStageObj.fastDuration }
              </span>
              <span className="px-2.5 py-0.5 rounded-xs bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-bold">
                {activeStageObj.scoreLeap} · {activeStageObj.swTarget}
              </span>
              <span className="text-slate-500 tabular-nums">
                Tiến độ chặng: {activeStageStat.doneCh}/{activeStageStat.totalCh} chương
                {!isLrOnly && ` · ${activeStageStat.doneSpk}/${activeStageStat.totalSpk} ngày nói`}
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1.5">
              {activeStageObj.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onOpenCertificate}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs font-bold cursor-pointer self-start"
          >
            <Award className="h-4 w-4 text-amber-500" />
            <span>Xem Chứng Chỉ Khóa Học</span>
          </button>
        </div>

        {/* Two Weekly Cards inside Selected Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeStageObj.weeks.map((wk) => (
            <div
              key={wk.week}
              className="p-4 sm:p-5 rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3.5 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold uppercase text-amber-700 dark:text-amber-400">
                    {paceMode === '8w' ? `Tuần ${wk.week}` : wk.fastWeekLabel} · Mốc {wk.scoreBand}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {wk.chapterIds.filter((id) => completedChSet.has(id)).length}/
                    {wk.chapterIds.length} chương xong
                  </span>
                </div>

                <h4 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                  {wk.focusTitle}
                </h4>

                {/* Clickable Chapter Chips */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] font-bold uppercase text-slate-500">
                    Chương sách đan xen 4 kỹ năng (Bấm để học ngay):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {wk.chapterIds.map((chId) => {
                      const meta = getEncyclopediaChapterMeta(chId);
                      const done = completedChSet.has(chId);
                      return (
                        <button
                          key={chId}
                          type="button"
                          onClick={() => onOpenChapter(chId)}
                          title={meta?.shortTitle || chId}
                          className={`px-2.5 py-1.5 rounded-xs border font-mono text-xs font-bold transition cursor-pointer flex items-center gap-1.5 max-w-full ${
                            done
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-900 dark:hover:border-amber-400 text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          <span>{done ? '✓' : chId.toUpperCase()}</span>
                          <span className="truncate max-w-[185px] font-sans font-medium text-[11px]">
                            {meta ? meta.shortTitle : chId}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* FSRS + Speaking Daily Mission details */}
                <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 pt-1">
                  <div className="flex items-start gap-2">
                    <Layers className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Thẻ FSRS:</strong> {wk.fsrsTarget}
                    </span>
                  </div>
                  <div className={`flex items-start gap-2 ${isLrOnly ? 'opacity-65' : ''}`}>
                    <Mic className="h-3.5 w-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{isLrOnly ? 'Nói & Viết (Tùy chọn):' : 'Nói & Viết:'}</strong>{' '}
                      {wk.speakingDaysLabel}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Headphones className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Kho đề 39.930 câu:</strong> {wk.bankDrillLabel}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct 1-Click Action Row */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenChapter(wk.chapterIds[0])}
                  className="px-3 py-1.5 min-h-[36px] rounded-xs bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 font-mono text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>Đọc {wk.chapterIds[0].toUpperCase()}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWordFamilyStudio}
                  className="px-2.5 py-1.5 min-h-[36px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold cursor-pointer"
                >
                  Ôn Thẻ FSRS
                </button>
                {!isLrOnly && (
                  <button
                    type="button"
                    onClick={onOpenSpeakingWritingStudio}
                    className="px-2.5 py-1.5 min-h-[36px] rounded-xs border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 font-mono text-xs font-bold cursor-pointer"
                  >
                    Phòng Nói &amp; Ảnh
                  </button>
                )}
                <Link
                  href={wk.bankHref}
                  className="px-2.5 py-1.5 min-h-[36px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold inline-flex items-center gap-1"
                >
                  <span>Cày Đề</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Dropout Cliff Safety Valve + Measurable Pass/Fail Exit Gates */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
          <div className="lg:col-span-5 p-4 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase text-amber-900 dark:text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>{activeStageObj.cliffDay}</span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              <strong>Triệu chứng:</strong> {activeStageObj.cliffSymptom}
            </p>
            <div className="p-2.5 rounded-xs bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200">
              <strong>Van an toàn — {activeStageObj.safetyValveTitle}:</strong>{' '}
              {activeStageObj.safetyValveAction}
            </div>
          </div>

          <div className="lg:col-span-7 p-4 rounded-xs border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-xs font-extrabold uppercase text-emerald-900 dark:text-emerald-300">
                <Flag className="h-4 w-4" />
                <span>
                  Cổng Kiểm Tra Đầu Ra Chặng {activeStageObj.stage} (Đạt Đủ 4 Ngưỡng Mới Lên Chặng)
                </span>
              </div>
            </div>
            <div className="space-y-1.5">
              {activeStageObj.exitGates.map((gate, gIdx) => {
                const key = `s${activeStageObj.stage}_g${gIdx}`;
                const checked = Boolean(checkedGates[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setCheckedGates((prev) => ({ ...prev, [key]: !prev[key] }))
                    }
                    className={`w-full text-left p-2.5 rounded-xs border text-xs flex items-start gap-2 transition cursor-pointer ${
                      checked
                        ? 'border-emerald-600 bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-semibold'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        checked ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                    <span>{gate}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
