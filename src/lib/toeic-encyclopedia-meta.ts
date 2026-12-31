import type { ToeicPart } from '@/types/toeic';
import type { ToeicBusinessDomain, ToeicTopicSlug } from '@/lib/toeic-practice-types';

export interface EncyclopediaTocItem {
  id: string;
  level: number;
  title: string;
}

export interface EncyclopediaQuestionOption {
  key: string;
  html: string;
  disabled?: boolean;
  speakText?: string;
}

export type EncyclopediaAudioMode = 'part1' | 'part2' | 'part34' | 'speaking_q8_10';
export type EncyclopediaAudioAccent = 'US' | 'UK' | 'AU' | 'CA';

export interface EncyclopediaQuestion {
  uid: string;
  num: number;
  label: string;
  passageHtml?: string | null;
  stemHtml: string;
  options: EncyclopediaQuestionOption[];
  answer: string;
  expHtml: string;
  imageUrl?: string | null;
  sceneHintVi?: string | null;
  audioMode?: EncyclopediaAudioMode | null;
  audioAccent?: EncyclopediaAudioAccent | null;
  audioPrompt?: string | null;
  passageAudio?: string | null;
  blindOptions?: boolean | null;
  playTwice?: boolean | null;
  blindPromptText?: string | null;
}

export interface EncyclopediaChapterPayload {
  id: string;
  num: string;
  vol: number;
  volTitle: string;
  badge: string;
  fullTitle: string;
  shortTitle: string;
  wordCount: number;
  timerSec: number;
  toc: EncyclopediaTocItem[];
  theoryHtml: string;
  practiceTitle: string;
  questions: EncyclopediaQuestion[];
}

export type VocabCategorySlug =
  | 'all'
  | 'family'
  | 'spk'
  | 'wrt'
  | 'adv'
  | 'verb'
  | 'adj'
  | 'noun'
  | 'colloc'
  | 'kin'
  | 'pv';

export interface EncyclopediaVocabCard {
  id: string;
  cat: Exclude<VocabCategorySlug, 'all'>;
  catLabel: string;
  chId: string;
  chBadge: string;
  term: string;
  speak: string;
  family: string;
  meaning: string;
  extra: string;
  exampleEn: string;
  exampleVi: string;
}

export interface EncyclopediaSearchMatch {
  chId: string;
  badge: string;
  title: string;
  snippet: string;
  targetUid: string | null;
}

export interface EncyclopediaChapterMeta {
  id: string;
  num: string;
  vol: number;
  volShort: string;
  badge: string;
  shortTitle: string;
  wordCount: number;
  questionCount: number;
  timerSec: number;
  targetPart: ToeicPart;
  canonicalTopic: ToeicTopicSlug;
  domain?: ToeicBusinessDomain;
  recommendedLimit: number;
  practiceHref?: string;
}

export interface EncyclopediaVolumeMeta {
  vol: number;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const ENCYCLOPEDIA_TOTAL_WORDS = 175815;
export const ENCYCLOPEDIA_TOTAL_QUESTIONS = 475;
export const ENCYCLOPEDIA_TOTAL_VOCAB_CARDS = 1294;

export const ENCYCLOPEDIA_VOLUMES: readonly EncyclopediaVolumeMeta[] = [
  { vol: 1, label: 'Tập 1 · Ngữ Pháp Cú Pháp & Hệ Từ Loại C1', shortLabel: 'Tập 1', subtitle: 'Chương 01–07 · Cú pháp 5 giây & Đảo ngữ C1' },
  { vol: 2, label: 'Tập 2 · Từ Điển 13 Chuyên Ngành & Kin no Phrase', shortLabel: 'Tập 2', subtitle: 'Chương 08–14 · 386 Cụm 13 ngành & 120 Kin 4 tầng' },
  { vol: 3, label: 'Tập 3 · Âm Học 4 Giọng & Listening Part 1–2', shortLabel: 'Tập 3', subtitle: 'Chương 15–18 · Biến âm US/UK/AU/CA & Part 2 vòng' },
  { vol: 4, label: 'Tập 4 · Toàn Tập Listening Part 3–4 Chuyên Sâu', shortLabel: 'Tập 4', subtitle: 'Chương 19–22 · Hội thoại 3 người, Hàm ý & Biểu đồ' },
  { vol: 5, label: 'Tập 5 · Mạch Văn Part 6 & Part 7 Đoạn Đơn C1', shortLabel: 'Tập 5', subtitle: 'Chương 23–25 · Chèn câu [1]–[4] & Group Chat 5 người' },
  { vol: 6, label: 'Tập 6 · Part 7 Đoạn Kép & Đoạn Ba Đỉnh 990', shortLabel: 'Tập 6', subtitle: 'Chương 26–27 · Tam giác hóa Q176–Q200' },
  { vol: 7, label: 'Tập 7 · Kỷ Luật 75 Phút, 3-Try & Lộ Trình 1 Luồng', shortLabel: 'Tập 7', subtitle: 'Chương 28 · Phân bổ phút IIG & Hiro Maeda 3-Try' },
  { vol: 8, label: 'Tập 8 · Đại Từ Điển Họ Từ A–Z & Từ Đơn C1', shortLabel: 'Tập 8', subtitle: 'Chương 29–35 · 180 Word Families, 460 Từ đơn & 200 Cụm' },
  { vol: 9, label: 'Tập 9 · Toàn Tập TOEIC Speaking Level 8 (200/200)', shortLabel: 'Tập 9', subtitle: 'Chương 36–39 · Q1–Q11 Chuẩn ETS 2026 & Bảng biểu ẩn chữ' },
  { vol: 10, label: 'Tập 10 · Toàn Tập TOEIC Writing Level 9 (200/200)', shortLabel: 'Tập 10', subtitle: 'Chương 40–43 · Câu tranh Q1–5, Email 10p & Luận 300+ từ' },
  { vol: 11, label: 'Tập 11 · Luyện Nói 30 Ngày (11p/Ngày) & 160 Cụm C1', shortLabel: 'Tập 11', subtitle: 'Chương 44–47 · Nén tốc độ 4/3/2 + 160 Cụm Nói & Viết C1' },
] as const;

export const ENCYCLOPEDIA_CHAPTERS_META: readonly EncyclopediaChapterMeta[] = [
  { id: 'ch01', num: '01', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 01', shortTitle: '5 Mô Hình Câu ETS, Gọt Giới Từ & Cụm Danh Từ 6 Tầng', wordCount: 5218, questionCount: 12, timerSec: 360, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch02', num: '02', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 02', shortTitle: 'Mạo Từ a/an/the/Ø, Hạn Định Từ, Lượng Từ & Bẫy each', wordCount: 1907, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch03', num: '03', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 03', shortTitle: 'Tính Từ 4 Vị Trí, Phân Từ V-ing/V-ed & Trạng Từ Đổi Nghĩa', wordCount: 2787, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'participles-relatives', recommendedLimit: 20 },
  { id: 'ch04', num: '04', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 04', shortTitle: 'Đại Từ 5 Cột, Phản Thân, that/those of & So Sánh C1', wordCount: 2955, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'tenses-sv-agreement', recommendedLimit: 20 },
  { id: 'ch05', num: '05', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 05', shortTitle: 'Động Từ Chia Thì, 10 Luật Hòa Hợp S–V, Bị Động & to V-ing', wordCount: 5794, questionCount: 18, timerSec: 540, targetPart: 5, canonicalTopic: 'passive-gerund-inf', recommendedLimit: 20 },
  { id: 'ch06', num: '06', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 06', shortTitle: 'Rút Gọn MĐ, Giả Định, Đảo Ngữ C1 & Từ Nối – Giới Từ', wordCount: 4991, questionCount: 18, timerSec: 540, targetPart: 5, canonicalTopic: 'inversion-subjunctive', recommendedLimit: 15 },
  { id: 'ch07', num: '07', vol: 1, volShort: 'T1', badge: 'Tập 1 · Chương 07', shortTitle: '35 Bộ Từ Họ Hàng Dễ Nhầm C1, Song Song & Tỉnh Lược', wordCount: 2714, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },

  { id: 'ch08', num: '08', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 08', shortTitle: 'Khối I: HR, Tài Chính, Pháp Lý, Sản Xuất (132 Cụm) & Valency', wordCount: 6673, questionCount: 18, timerSec: 540, targetPart: 5, canonicalTopic: 'executive-collocations', domain: 'personnel', recommendedLimit: 20 },
  { id: 'ch09', num: '09', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 09', shortTitle: 'Khối II: Marketing, Sự Kiện – Hàng Không & Bất Động Sản (96 Cụm)', wordCount: 3315, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'executive-collocations', domain: 'travel', recommendedLimit: 20 },
  { id: 'ch10', num: '10', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 10', shortTitle: 'Khối III (CNTT/SaaS) & Khối IV (Ngân Hàng/Bảo Hiểm/M&A — 72 Cụm)', wordCount: 2659, questionCount: 8, timerSec: 240, targetPart: 7, canonicalTopic: 'p7-correspondence', domain: 'technical-areas', recommendedLimit: 15 },
  { id: 'ch11', num: '11', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 11', shortTitle: 'Khối V (Y Tế), Khối VI (Truyền Thông/Bảo Tàng) & Khối VII (ESG/F&B)', wordCount: 3063, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'executive-collocations', domain: 'health', recommendedLimit: 20 },
  { id: 'ch12', num: '12', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 12', shortTitle: 'Từ Điển 35 Từ Đa Nghĩa Công Sở & 45 Business Phrasal Verbs', wordCount: 3233, questionCount: 13, timerSec: 390, targetPart: 5, canonicalTopic: 'c1-polysemy', recommendedLimit: 15 },
  { id: 'ch13', num: '13', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 13', shortTitle: '60 Giới Từ Phụ Thuộc Cố Định & 30 Thành Ngữ Công Sở C1', wordCount: 2733, questionCount: 8, timerSec: 240, targetPart: 5, canonicalTopic: 'c1-participle-preps', recommendedLimit: 15 },
  { id: 'ch14', num: '14', vol: 2, volShort: 'T2', badge: 'Tập 2 · Chương 14', shortTitle: 'Tổng Kho 120 Cụm Kin no Phrase 4 Băng Điểm (600→730→860→990)', wordCount: 3898, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'executive-collocations', recommendedLimit: 20 },

  { id: 'ch15', num: '15', vol: 3, volShort: 'T3', badge: 'Tập 3 · Chương 15', shortTitle: 'Âm Học 4 Giọng (US/UK/AU/CA), Biến Âm & Toàn Tập Part 1', wordCount: 4131, questionCount: 8, timerSec: 300, targetPart: 1, canonicalTopic: 'p1-passive-being', recommendedLimit: 6 },
  { id: 'ch16', num: '16', vol: 3, volShort: 'T3', badge: 'Tập 3 · Chương 16', shortTitle: 'Ngữ Dụng Học Part 2 Nền Tảng, Chân Trị Nhị Phân & 25 Câu Vạn Năng', wordCount: 2933, questionCount: 12, timerSec: 360, targetPart: 2, canonicalTopic: 'p2-direct-traps', recommendedLimit: 20 },
  { id: 'ch17', num: '17', vol: 3, volShort: 'T3', badge: 'Tập 3 · Chương 17', shortTitle: 'Chuyên Khảo Part 2 Gián Tiếp & Triệt Tiêu Tiền Đề (+159,1%)', wordCount: 2161, questionCount: 13, timerSec: 390, targetPart: 2, canonicalTopic: 'p2-indirect-pragmatic', recommendedLimit: 20 },
  { id: 'ch18', num: '18', vol: 3, volShort: 'T3', badge: 'Tập 3 · Chương 18', shortTitle: 'Hồ Sơ Bách Khoa 15 Chiều Bẫy Nghe & 120 Cụm Audio Có Mã Đề ETS', wordCount: 4643, questionCount: 8, timerSec: 300, targetPart: 2, canonicalTopic: 'multi-accent-phonetics', recommendedLimit: 15 },

  { id: 'ch19', num: '19', vol: 4, volShort: 'T4', badge: 'Tập 4 · Chương 19', shortTitle: 'Quy Trình Nhịp 8 Giây & 8 Kịch Bản Hội Thoại Cốt Lõi Part 3', wordCount: 5503, questionCount: 12, timerSec: 540, targetPart: 3, canonicalTopic: 'p3-conversations', recommendedLimit: 12 },
  { id: 'ch20', num: '20', vol: 4, volShort: 'T4', badge: 'Tập 4 · Chương 20', shortTitle: 'Hội Thoại 3 Người (+150%) & 24 Câu Cửa Miệng Hàm Ý Trích Dẫn', wordCount: 2493, questionCount: 9, timerSec: 450, targetPart: 3, canonicalTopic: 'p3-three-speaker-implied', recommendedLimit: 9 },
  { id: 'ch21', num: '21', vol: 4, volShort: 'T4', badge: 'Tập 4 · Chương 21', shortTitle: 'Part 4 Độc Thoại Theo 6 Thể Loại & Phá Bẫy Đổi Ý Phút Chót', wordCount: 1825, questionCount: 9, timerSec: 450, targetPart: 4, canonicalTopic: 'p4-talks', recommendedLimit: 12 },
  { id: 'ch22', num: '22', vol: 4, volShort: 'T4', badge: 'Tập 4 · Chương 22', shortTitle: '5 Dạng Câu Hỏi Biểu Đồ, Sơ Đồ Mặt Bằng, Hóa Đơn & Lịch Trình', wordCount: 1759, questionCount: 6, timerSec: 360, targetPart: 3, canonicalTopic: 'p34-graphic', recommendedLimit: 9 },

  { id: 'ch23', num: '23', vol: 5, volShort: 'T5', badge: 'Tập 5 · Chương 23', shortTitle: 'Part 6 Toàn Diện: 4 Thể Loại, 20 Từ Chuyển Mạch & 5 Đoạn Đầy Đủ', wordCount: 3457, questionCount: 20, timerSec: 570, targetPart: 6, canonicalTopic: 'part6-cohesion', recommendedLimit: 16 },
  { id: 'ch24', num: '24', vol: 5, volShort: 'T5', badge: 'Tập 5 · Chương 24', shortTitle: 'Part 7 Đoạn Đơn Khối I: Active Reading, 7 Thể Loại & Kế Hoạch Hủy', wordCount: 3207, questionCount: 9, timerSec: 540, targetPart: 7, canonicalTopic: 'p7-correspondence', recommendedLimit: 15 },
  { id: 'ch25', num: '25', vol: 5, volShort: 'T5', badge: 'Tập 5 · Chương 25', shortTitle: 'Part 7 Đoạn Đơn Khối II C1: Group Chat 5 Người, Webpage & [1]–[4]', wordCount: 2047, questionCount: 12, timerSec: 660, targetPart: 7, canonicalTopic: 'p7-chat-chains', recommendedLimit: 15 },

  { id: 'ch26', num: '26', vol: 6, volShort: 'T6', badge: 'Tập 6 · Chương 26', shortTitle: 'Chuyên Khảo Part 7 Đoạn Kép: 4 Mô Hình Bắc Cầu & 3 Bộ Đầy Đủ', wordCount: 2439, questionCount: 15, timerSec: 960, targetPart: 7, canonicalTopic: 'p7-double-passage', recommendedLimit: 15 },
  { id: 'ch27', num: '27', vol: 6, volShort: 'T6', badge: 'Tập 6 · Chương 27', shortTitle: 'Chuyên Khảo Part 7 Đoạn Ba: Tam Giác Dữ Kiện & 3 Bộ Q186–Q200', wordCount: 2799, questionCount: 15, timerSec: 1080, targetPart: 7, canonicalTopic: 'p7-triple-passage', recommendedLimit: 15 },

  { id: 'ch28', num: '28', vol: 7, volShort: 'T7', badge: 'Tập 7 · Chương 28', shortTitle: 'Kỷ Luật 75 Phút IIG, Hiro Maeda 3-Try, Nghe SLA & Lộ Trình 1 Luồng', wordCount: 3744, questionCount: 8, timerSec: 360, targetPart: 7, canonicalTopic: 'p7-inference-not-true', recommendedLimit: 15 },

  { id: 'ch29', num: '29', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 29', shortTitle: 'Đại Từ Điển Họ Từ Khối A–L (90 Gia Đình Từ = ~380 Từ & Mẹo 3 Giây)', wordCount: 5473, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch30', num: '30', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 30', shortTitle: 'Đại Từ Điển Họ Từ Khối M–Z (90 Gia Đình Từ & 20 Cặp Tính Từ Cùng Gốc)', wordCount: 5531, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch31', num: '31', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 31', shortTitle: 'Từ Điển 100 Trạng Từ Đơn Sát Thủ (5 Nhóm Nghĩa, Họ Từ Gốc & Ví Dụ)', wordCount: 4575, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch32', num: '32', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 32', shortTitle: 'Từ Điển 120 Động Từ Đơn Đa Dụng (4 Nhóm, Họ Từ & Đồng Nghĩa Part 7)', wordCount: 5797, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'executive-collocations', recommendedLimit: 20 },
  { id: 'ch33', num: '33', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 33', shortTitle: 'Từ Điển 120 Tính Từ Đơn Phân Hóa (4 Nhóm, Họ Từ, Giới Từ & Trái Nghĩa)', wordCount: 5709, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'c1-participle-preps', recommendedLimit: 20 },
  { id: 'ch34', num: '34', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 34', shortTitle: '120 Danh Từ Đơn C1 & 30 Cặp Danh Từ Người vs Vật ([C] vs [U])', wordCount: 6035, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'pos-word-form', recommendedLimit: 20 },
  { id: 'ch35', num: '35', vol: 8, volShort: 'T8', badge: 'Tập 8 · Chương 35', shortTitle: '200 Cụm Kết Hợp Tần Suất Cao & Cầu Nối Paraphrase Theo 8 Kịch Bản', wordCount: 9894, questionCount: 10, timerSec: 300, targetPart: 5, canonicalTopic: 'executive-collocations', recommendedLimit: 20 },

  { id: 'ch36', num: '36', vol: 9, volShort: 'T9', badge: 'Tập 9 · Chương 36', shortTitle: 'Âm Học Diễn Ngôn Nói, 12 Cụm Phụ Âm Cuối & Q1–Q2 Read Aloud (45s/45s)', wordCount: 2299, questionCount: 8, timerSec: 270, targetPart: 2, canonicalTopic: 'multi-accent-phonetics', recommendedLimit: 15, practiceHref: '/toeic/speaking' },
  { id: 'ch37', num: '37', vol: 9, volShort: 'T9', badge: 'Tập 9 · Chương 37', shortTitle: 'Tả 2 Bức Tranh Trong 30 Giây (Q3–Q4 Mới): Khung 5 Nhịp & 40 Cụm Không Gian', wordCount: 2306, questionCount: 8, timerSec: 270, targetPart: 1, canonicalTopic: 'p1-passive-being', recommendedLimit: 6, practiceHref: '/toeic/speaking' },
  { id: 'ch38', num: '38', vol: 9, volShort: 'T9', badge: 'Tập 9 · Chương 38', shortTitle: 'Phản Xạ 3 Giây Q5–Q7 & Bảng Biểu Audio-Only Q8–Q10 (Q10 Nghe 2 Lần)', wordCount: 2497, questionCount: 8, timerSec: 300, targetPart: 3, canonicalTopic: 'p34-graphic', recommendedLimit: 9, practiceHref: '/toeic/speaking' },
  { id: 'ch39', num: '39', vol: 9, volShort: 'T9', badge: 'Tập 9 · Chương 39', shortTitle: 'Đỉnh Cao Q11 Express an Opinion (60s · 0–5): PREP-Concession & 6 Chuyện Đa Năng', wordCount: 2566, questionCount: 8, timerSec: 300, targetPart: 4, canonicalTopic: 'p4-talks', recommendedLimit: 12, practiceHref: '/toeic/speaking' },

  { id: 'ch40', num: '40', vol: 10, volShort: 'T10', badge: 'Tập 10 · Chương 40', shortTitle: 'Thuật Toán Q1–Q5 Viết 1 Câu Theo Tranh Với 2 Từ Bắt Buộc & Khóa Lỗi Tách Câu', wordCount: 2059, questionCount: 8, timerSec: 300, targetPart: 5, canonicalTopic: 'participles-relatives', recommendedLimit: 20, practiceHref: '/toeic/learn?view=speaking-writing&swTab=writing' },
  { id: 'ch41', num: '41', vol: 10, volShort: 'T10', badge: 'Tập 10 · Chương 41', shortTitle: 'Kiến Trúc Email 10 Phút Q6–Q7 Khối I: Khung 5 Phần, Hành Vi Ngôn Từ & Hedging C1', wordCount: 2150, questionCount: 8, timerSec: 300, targetPart: 7, canonicalTopic: 'p7-correspondence', recommendedLimit: 15, practiceHref: '/toeic/learn?view=speaking-writing&swTab=writing' },
  { id: 'ch42', num: '42', vol: 10, volShort: 'T10', badge: 'Tập 10 · Chương 42', shortTitle: 'Email Q6–Q7 Khối II: 6 Kịch Bản Khó, 16 Bẫy Giới Từ L1 & Hồ Sơ 2/4 vs 4/4', wordCount: 2180, questionCount: 8, timerSec: 300, targetPart: 6, canonicalTopic: 'part6-cohesion', recommendedLimit: 16, practiceHref: '/toeic/learn?view=speaking-writing&swTab=writing' },
  { id: 'ch43', num: '43', vol: 10, volShort: 'T10', badge: 'Tập 10 · Chương 43', shortTitle: 'Bài Luận Q8 320–380 Từ (30 Phút): 4 Đoạn Ví Dụ Doanh Nghiệp & Nâng Cấp C1', wordCount: 2394, questionCount: 8, timerSec: 360, targetPart: 7, canonicalTopic: 'p7-inference-not-true', recommendedLimit: 15, practiceHref: '/toeic/learn?view=speaking-writing&swTab=writing' },

  { id: 'ch44', num: '44', vol: 11, volShort: 'T11', badge: 'Tập 11 · Chương 44', shortTitle: 'Phương Pháp 11 Phút (Shadowing · Bật Cụm 5s · Nén 4/3/2) & Giáo Án Ngày 01–15', wordCount: 2703, questionCount: 8, timerSec: 300, targetPart: 2, canonicalTopic: 'p2-indirect-pragmatic', recommendedLimit: 15, practiceHref: '/toeic/learn?view=speaking-writing' },
  { id: 'ch45', num: '45', vol: 11, volShort: 'T11', badge: 'Tập 11 · Chương 45', shortTitle: 'Giáo Án Luyện Nói Ngày 16–30 (Họp Quốc Tế, Đàm Phán, Sự Cố) & 4 Chỉ Số Đầu Ra', wordCount: 2456, questionCount: 8, timerSec: 300, targetPart: 3, canonicalTopic: 'p3-three-speaker-implied', recommendedLimit: 9, practiceHref: '/toeic/learn?view=speaking-writing' },
  { id: 'ch46', num: '46', vol: 11, volShort: 'T11', badge: 'Tập 11 · Chương 46', shortTitle: 'Từ Điển 80 Cụm Diễn Ngôn Nói Công Sở & TOEIC Speaking C1 Theo 5 Chức Năng', wordCount: 7215, questionCount: 8, timerSec: 300, targetPart: 3, canonicalTopic: 'p3-conversations', recommendedLimit: 12, practiceHref: '/toeic/learn?view=speaking-writing' },
  { id: 'ch47', num: '47', vol: 11, volShort: 'T11', badge: 'Tập 11 · Chương 47', shortTitle: 'Từ Điển 80 Cụm Diễn Ngôn Viết Email Điều Hành & Luận Doanh Nghiệp C1 (Q6–Q8)', wordCount: 6895, questionCount: 8, timerSec: 300, targetPart: 5, canonicalTopic: 'executive-collocations', recommendedLimit: 20, practiceHref: '/toeic/learn?view=speaking-writing&swTab=writing' },
] as const;

export const VOCAB_CATEGORY_OPTIONS: ReadonlyArray<{ id: VocabCategorySlug; label: string; shortLabel: string; countHint: number }> = [
  { id: 'all', label: 'Tất cả kho từ (1.294)', shortLabel: 'Tất cả', countHint: 1294 },
  { id: 'spk', label: '80 Cụm Phản Xạ Nói C1 (Ch46)', shortLabel: '80 Cụm Nói C1', countHint: 80 },
  { id: 'wrt', label: '80 Cụm Email & Luận C1 (Ch47)', shortLabel: '80 Cụm Viết C1', countHint: 80 },
  { id: 'family', label: 'Họ Từ A–Z & Cặp Cùng Gốc (Ch29–30)', shortLabel: 'Họ Từ A–Z', countHint: 200 },
  { id: 'adv', label: '100 Trạng Từ Đơn (Ch31)', shortLabel: 'Trạng từ', countHint: 100 },
  { id: 'verb', label: '120 Động Từ Đơn (Ch32)', shortLabel: 'Động từ', countHint: 120 },
  { id: 'adj', label: '120 Tính Từ Đơn (Ch33)', shortLabel: 'Tính từ', countHint: 120 },
  { id: 'noun', label: '120 Danh Từ & Người–Vật (Ch34)', shortLabel: 'Danh từ', countHint: 120 },
  { id: 'colloc', label: '200 Cụm 8 Kịch Bản (Ch35)', shortLabel: '200 Cụm', countHint: 200 },
  { id: 'kin', label: '120 Kin no Phrase 4 Tầng (Ch14)', shortLabel: 'Kin 120', countHint: 120 },
  { id: 'pv', label: 'Đa Nghĩa, Phrasal Verbs & Giới Từ (Ch12–13)', shortLabel: 'Phrasal/Giới từ', countHint: 154 },
] as const;

export function getEncyclopediaChapterMeta(chId: string): EncyclopediaChapterMeta | undefined {
  return ENCYCLOPEDIA_CHAPTERS_META.find((c) => c.id === chId);
}
