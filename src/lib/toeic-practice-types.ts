import type { ToeicPart } from '@/types/toeic';

export type ToeicTopicSlug =
  | 'pos-word-form'
  | 'tenses-sv-agreement'
  | 'prep-conjunctions'
  | 'participles-relatives'
  | 'passive-gerund-inf'
  | 'part6-cohesion'
  | 'inversion-subjunctive'
  | 'c1-participle-preps'
  | 'c1-polysemy'
  | 'executive-collocations'
  | 'p1-people-action'
  | 'p1-passive-being'
  | 'p2-direct-traps'
  | 'p2-indirect-pragmatic'
  | 'p3-conversations'
  | 'p3-three-speaker-implied'
  | 'p34-graphic'
  | 'p4-talks'
  | 'multi-accent-phonetics'
  | 'p7-skim-scan'
  | 'p7-correspondence'
  | 'p7-double-passage'
  | 'p7-inference-not-true'
  | 'p7-chat-chains'
  | 'p7-sentence-insertion'
  | 'p7-triple-passage';

export type ToeicBusinessDomain =
  | 'corporate-development'
  | 'dining-out'
  | 'entertainment'
  | 'finance-budgeting'
  | 'general-business'
  | 'health'
  | 'corporate-property'
  | 'manufacturing'
  | 'offices'
  | 'personnel'
  | 'purchasing'
  | 'technical-areas'
  | 'travel';

export interface EtsDomainMeta {
  slug: ToeicBusinessDomain;
  labelVi: string;
  labelEn: string;
  coreGenresVi: string;
  practicePart: ToeicPart;
}

export const ETS_13_BUSINESS_DOMAINS: readonly EtsDomainMeta[] = [
  { slug: 'general-business', labelVi: 'Kinh doanh tổng quát', labelEn: 'General Business', coreGenresVi: 'Hợp đồng, đàm phán, bảo hành, tuân thủ', practicePart: 5 },
  { slug: 'finance-budgeting', labelVi: 'Tài chính & Ngân sách', labelEn: 'Finance & Budgeting', coreGenresVi: 'Kiểm toán, hóa đơn, hoàn phí, cổ tức', practicePart: 7 },
  { slug: 'corporate-development', labelVi: 'Phát triển doanh nghiệp', labelEn: 'Corporate Development', coreGenresVi: 'M&A, liên doanh, mở rộng thị trường, R&D', practicePart: 7 },
  { slug: 'personnel', labelVi: 'Nhân sự & Tuyển dụng', labelEn: 'Personnel', coreGenresVi: 'Tuyển dụng, đánh giá hiệu suất, phúc lợi, thăng chức', practicePart: 6 },
  { slug: 'purchasing', labelVi: 'Thu mua & Chuỗi cung ứng', labelEn: 'Purchasing', coreGenresVi: 'Báo giá, đơn đặt hàng, vận đơn hải quan', practicePart: 5 },
  { slug: 'manufacturing', labelVi: 'Sản xuất & Nhà máy', labelEn: 'Manufacturing', coreGenresVi: 'Dây chuyền lắp ráp, QA/QC, bảo trì, an toàn xưởng', practicePart: 6 },
  { slug: 'offices', labelVi: 'Vận hành văn phòng', labelEn: 'Offices', coreGenresVi: 'Nghị sự họp, thông báo nội bộ, thiết bị văn phòng', practicePart: 5 },
  { slug: 'corporate-property', labelVi: 'Bất động sản doanh nghiệp', labelEn: 'Housing / Corporate Property', coreGenresVi: 'Hợp đồng thuê mặt bằng, cải tạo tầng, thẻ ra vào', practicePart: 6 },
  { slug: 'technical-areas', labelVi: 'Kỹ thuật & CNTT', labelEn: 'Technical Areas', coreGenresVi: 'Đám mây, bảo mật API, phần mềm, chẩn đoán máy chủ', practicePart: 7 },
  { slug: 'travel', labelVi: 'Công tác & Di chuyển', labelEn: 'Travel', coreGenresVi: 'Chuyến bay, đổi cổng, khách sạn, lịch trình đón khách', practicePart: 7 },
  { slug: 'dining-out', labelVi: 'Ẩm thực & Tiệc doanh nghiệp', labelEn: 'Dining Out', coreGenresVi: 'Đặt tiệc, thực đơn ăn kiêng, dịch vụ catering', practicePart: 7 },
  { slug: 'entertainment', labelVi: 'Sự kiện & Văn hóa', labelEn: 'Entertainment', coreGenresVi: 'Bảo tàng, hòa nhạc, triển lãm, bán vé sớm', practicePart: 7 },
  { slug: 'health', labelVi: 'Y tế & Bảo hiểm sức khỏe', labelEn: 'Health', coreGenresVi: 'Phòng khám, xét nghiệm, dược phẩm, an toàn lao động', practicePart: 5 },
] as const;

export const TOPIC_LABELS_VI: Record<ToeicTopicSlug, string> = {
  'pos-word-form': 'Từ loại, Đuôi -ly Tính từ & Danh từ ghép (Deru 1000)',
  'tenses-sv-agreement': 'Trục thời gian Thì, Hòa hợp Chủ-Vị & Đại từ',
  'prep-conjunctions': 'Giới từ vs Liên từ mệnh đề (Mặc dù / Khi / Do)',
  'participles-relatives': 'Mệnh đề quan hệ & Rút gọn Phân từ V-ing/V-ed',
  'passive-gerund-inf': 'Bị động, Nội động từ cấm bị động & Cụm to + V-ing',
  'part6-cohesion': 'Điền đoạn Part 6: Mạch liên kết & Chèn câu khóa 2 đầu',
  'inversion-subjunctive': 'Đảo ngữ điều kiện (Should/Were/Had) & Giả định C1',
  'c1-participle-preps': 'Giới từ phân từ C1 (Barring / Notwithstanding / Pending)',
  'c1-polysemy': 'Từ đa nghĩa phòng họp C1 (Address / Table / Second / Yield)',
  'executive-collocations': 'Collocation điều hành & Từ gần nghĩa (Kin no Phrase 990)',
  'p1-people-action': 'Part 1: Tranh tả người & Hành động tiếp diễn',
  'p1-passive-being': 'Part 1: Tranh tĩnh vật & Bẫy bị động being + V3',
  'p2-direct-traps': 'Part 2: Câu hỏi Wh-/Yes-No & Bẫy đồng âm/lặp từ',
  'p2-indirect-pragmatic': 'Part 2: Phản hồi gián tiếp & Ngữ dụng né câu hỏi (30%)',
  'p3-conversations': 'Part 3: Hội thoại công sở 2 người & Quét trước câu hỏi',
  'p3-three-speaker-implied': 'Part 3: Hội thoại 3 người & Câu hỏi ngụ ý trích dẫn',
  'p34-graphic': 'Part 3–4: Đối chiếu Biểu đồ, Lịch trình & Bảng giá',
  'p4-talks': 'Part 4: Bài độc thoại, Thông báo sân bay & Tin nhắn thoại',
  'multi-accent-phonetics': 'Ngữ âm 4 giọng Mỹ - Anh - Úc - Canada & Nối âm',
  'p7-skim-scan': 'Part 7: Quét nhanh Bảng biểu, Lịch hội nghị & Dấu hoa thị (*)',
  'p7-correspondence': 'Part 7: Email, Memo & Thư tín hợp đồng B2B',
  'p7-double-passage': 'Part 7: Đối chiếu chéo Đoạn văn Kép (Double Passage)',
  'p7-inference-not-true': 'Part 7: Suy luận, NOT/TRUE & Double Paraphrase C1',
  'p7-chat-chains': 'Part 7: Chuỗi tin nhắn nhóm đa người (Slack/Teams) & Hàm ý',
  'p7-sentence-insertion': 'Part 7: Chèn câu vào vị trí [1] [2] [3] [4]',
  'p7-triple-passage': 'Part 7: Tam giác hóa 3 đoạn văn (Triple Passage 990)',
};

export interface LessonTopicConfig {
  lessonId: string;
  shortCode: string;
  targetPart: ToeicPart;
  canonicalTopic: ToeicTopicSlug;
  fallbackTopics: ToeicTopicSlug[];
  internationalStandardRef: string;
}

export const LESSON_TOPIC_MAP: Record<string, LessonTopicConfig> = {
  'toeic-grammar-00-svo-foundation': {
    lessonId: 'toeic-grammar-00-svo-foundation',
    shortCode: 'G00',
    targetPart: 5,
    canonicalTopic: 'pos-word-form',
    fallbackTopics: ['tenses-sv-agreement'],
    internationalStandardRef: 'CEFR A1–A2 Core S-V-O Sentence Architecture · Very Easy TOEIC Ch.1',
  },
  'toeic-listening-00-phonetics-linking-starter': {
    lessonId: 'toeic-listening-00-phonetics-linking-starter',
    shortCode: 'L00',
    targetPart: 2,
    canonicalTopic: 'multi-accent-phonetics',
    fallbackTopics: ['p2-direct-traps', 'p1-people-action'],
    internationalStandardRef: 'ETS Connected Speech & Basic WH-Question Decoding (0–350 Starter)',
  },
  'toeic-grammar-01-parts-of-speech': { lessonId: 'toeic-grammar-01-parts-of-speech', shortCode: 'G01', targetPart: 5, canonicalTopic: 'pos-word-form', fallbackTopics: ['executive-collocations'], internationalStandardRef: 'TEX Kato Deru 1000 Ch.1 (50.7% Part 5) · Hackers RC Sec.1' },
  'toeic-grammar-02-tenses-sv-agreement': { lessonId: 'toeic-grammar-02-tenses-sv-agreement', shortCode: 'G02', targetPart: 5, canonicalTopic: 'tenses-sv-agreement', fallbackTopics: ['passive-gerund-inf'], internationalStandardRef: 'Deru 1000 Ch.2 · Masao Seki Core Grammar Timeline' },
  'toeic-grammar-03-prepositions-conjunctions': { lessonId: 'toeic-grammar-03-prepositions-conjunctions', shortCode: 'G03', targetPart: 5, canonicalTopic: 'prep-conjunctions', fallbackTopics: ['c1-participle-preps'], internationalStandardRef: 'Deru 1000 Ch.4–5 · Hackers RC Sec.4' },
  'toeic-grammar-04-participles-reduced-clauses': { lessonId: 'toeic-grammar-04-participles-reduced-clauses', shortCode: 'G04', targetPart: 5, canonicalTopic: 'participles-relatives', fallbackTopics: ['passive-gerund-inf'], internationalStandardRef: 'Deru 1000 Ch.3 & Ch.7 · Pearson Longman 6th Adv.' },
  'toeic-grammar-05-passive-voice-special-verbs': { lessonId: 'toeic-grammar-05-passive-voice-special-verbs', shortCode: 'G05', targetPart: 5, canonicalTopic: 'passive-gerund-inf', fallbackTopics: ['tenses-sv-agreement'], internationalStandardRef: 'Hackers RC Sec.2–3 · Oxford Tactics Unit 9' },
  'toeic-grammar-06-part6-text-completion': { lessonId: 'toeic-grammar-06-part6-text-completion', shortCode: 'G06', targetPart: 6, canonicalTopic: 'part6-cohesion', fallbackTopics: ['tenses-sv-agreement'], internationalStandardRef: 'Pearson Longman 6th Part 6 · YBM ETS Vol.5' },
  'toeic-grammar-07-inversion-subjunctive-ellipsis': { lessonId: 'toeic-grammar-07-inversion-subjunctive-ellipsis', shortCode: 'G07', targetPart: 5, canonicalTopic: 'inversion-subjunctive', fallbackTopics: ['participles-relatives', 'prep-conjunctions'], internationalStandardRef: 'Collins 750+ C1 Syntax · Hackers RC Subjunctive' },
  'toeic-grammar-08-participles-quasi-prepositions': { lessonId: 'toeic-grammar-08-participles-quasi-prepositions', shortCode: 'G08', targetPart: 5, canonicalTopic: 'c1-participle-preps', fallbackTopics: ['prep-conjunctions'], internationalStandardRef: 'Deru 1000 Advanced Prep/Conj · Kin no Phrase 860–990' },
  'toeic-grammar-09-c1-polysemy-traps': { lessonId: 'toeic-grammar-09-c1-polysemy-traps', shortCode: 'G09', targetPart: 5, canonicalTopic: 'c1-polysemy', fallbackTopics: ['executive-collocations'], internationalStandardRef: 'TEX Kato Kin no Phrase Polysemy · Hackers Voca C1' },
  'toeic-grammar-10-executive-collocations-idioms': { lessonId: 'toeic-grammar-10-executive-collocations-idioms', shortCode: 'G10', targetPart: 5, canonicalTopic: 'executive-collocations', fallbackTopics: ['c1-polysemy'], internationalStandardRef: 'Kin no Phrase 860/990 Tier · Hackers Near-Synonyms' },
  'toeic-grammar-11-part6-discourse-cohesion': { lessonId: 'toeic-grammar-11-part6-discourse-cohesion', shortCode: 'G11', targetPart: 6, canonicalTopic: 'part6-cohesion', fallbackTopics: ['prep-conjunctions'], internationalStandardRef: 'IIBC Official Vol.13 · Hackers RC Part 6 Insertion' },
  'toeic-grammar-12-speed-elimination-matrix': { lessonId: 'toeic-grammar-12-speed-elimination-matrix', shortCode: 'G12', targetPart: 5, canonicalTopic: 'pos-word-form', fallbackTopics: ['inversion-subjunctive', 'executive-collocations'], internationalStandardRef: 'Deru 1000 10-Min 30Q Sprint · Hiro Maeda 3-Try' },
  'toeic-listening-01-part1-photos': { lessonId: 'toeic-listening-01-part1-photos', shortCode: 'L01', targetPart: 1, canonicalTopic: 'p1-people-action', fallbackTopics: ['p1-passive-being'], internationalStandardRef: 'Oxford Tactics Unit 1 · Hackers LC Part 1 Action Verbs' },
  'toeic-listening-02-part2-traps': { lessonId: 'toeic-listening-02-part2-traps', shortCode: 'L02', targetPart: 2, canonicalTopic: 'p2-direct-traps', fallbackTopics: ['p2-indirect-pragmatic'], internationalStandardRef: 'Oxford Tactics Unit 2 · Hackers LC Homophones' },
  'toeic-listening-03-part3-conversations': { lessonId: 'toeic-listening-03-part3-conversations', shortCode: 'L03', targetPart: 3, canonicalTopic: 'p3-conversations', fallbackTopics: ['p3-three-speaker-implied'], internationalStandardRef: 'Longman 6th Pre-Read Protocol · YBM ETS Vol.5 Part 3' },
  'toeic-listening-04-implied-and-graphics': { lessonId: 'toeic-listening-04-implied-and-graphics', shortCode: 'L04', targetPart: 3, canonicalTopic: 'p34-graphic', fallbackTopics: ['p3-three-speaker-implied'], internationalStandardRef: 'ETS Post-2016 Visual Integration · IIBC Vol.13' },
  'toeic-listening-05-part4-talks': { lessonId: 'toeic-listening-05-part4-talks', shortCode: 'L05', targetPart: 4, canonicalTopic: 'p4-talks', fallbackTopics: ['p34-graphic'], internationalStandardRef: 'Oxford Tactics Part 4 · Hackers LC Genre Blueprint' },
  'toeic-listening-06-part1-uninhabited-passive-traps': { lessonId: 'toeic-listening-06-part1-uninhabited-passive-traps', shortCode: 'L06', targetPart: 1, canonicalTopic: 'p1-passive-being', fallbackTopics: ['p1-people-action'], internationalStandardRef: 'Hackers LC Being vs Been Matrix · Collins 750+' },
  'toeic-listening-07-part2-indirect-pragmatic-deflection': { lessonId: 'toeic-listening-07-part2-indirect-pragmatic-deflection', shortCode: 'L07', targetPart: 2, canonicalTopic: 'p2-indirect-pragmatic', fallbackTopics: ['p2-direct-traps'], internationalStandardRef: 'YBM ETS Vol.4–5 (30% Indirect Twist) · Collins 750+' },
  'toeic-listening-08-part3-three-speaker-implied-intent': { lessonId: 'toeic-listening-08-part3-three-speaker-implied-intent', shortCode: 'L08', targetPart: 3, canonicalTopic: 'p3-three-speaker-implied', fallbackTopics: ['p3-conversations'], internationalStandardRef: 'IIBC Vol.13 3-Speaker Dialogues · ETS Pragmatic Intent' },
  'toeic-listening-09-graphic-exception-triangulation': { lessonId: 'toeic-listening-09-graphic-exception-triangulation', shortCode: 'L09', targetPart: 4, canonicalTopic: 'p34-graphic', fallbackTopics: ['p4-talks'], internationalStandardRef: 'YBM ETS Vol.5 Graphic Triangulation · Hackers LC Ch.4' },
  'toeic-listening-10-multi-accent-phonetic-mastery': { lessonId: 'toeic-listening-10-multi-accent-phonetic-mastery', shortCode: 'L10', targetPart: 2, canonicalTopic: 'multi-accent-phonetics', fallbackTopics: ['p2-indirect-pragmatic', 'p3-three-speaker-implied'], internationalStandardRef: 'Oxford Tactics 4-Accent Natural English · Japanese SLA' },
  'toeic-reading-01-time-and-skimming-scanning': { lessonId: 'toeic-reading-01-time-and-skimming-scanning', shortCode: 'R01', targetPart: 7, canonicalTopic: 'p7-skim-scan', fallbackTopics: ['p7-correspondence'], internationalStandardRef: 'Hackers RC Schedule/Table Scanning · Longman 6th' },
  'toeic-reading-02-business-correspondence': { lessonId: 'toeic-reading-02-business-correspondence', shortCode: 'R02', targetPart: 7, canonicalTopic: 'p7-correspondence', fallbackTopics: ['p7-skim-scan'], internationalStandardRef: 'ETS 13 Business Domains · Oxford Tactics Correspondence' },
  'toeic-reading-03-cross-referencing-passages': { lessonId: 'toeic-reading-03-cross-referencing-passages', shortCode: 'R03', targetPart: 7, canonicalTopic: 'p7-double-passage', fallbackTopics: ['p7-triple-passage'], internationalStandardRef: 'Hackers RC Double Passage · YBM ETS Vol.5 Q176–185' },
  'toeic-reading-04-inference-and-negative-factual': { lessonId: 'toeic-reading-04-inference-and-negative-factual', shortCode: 'R04', targetPart: 7, canonicalTopic: 'p7-inference-not-true', fallbackTopics: ['p7-correspondence'], internationalStandardRef: 'Collins 750+ Paraphrase Ladder · Hackers RC NOT/TRUE' },
  'toeic-reading-05-chat-chains-and-sentence-placement': { lessonId: 'toeic-reading-05-chat-chains-and-sentence-placement', shortCode: 'R05', targetPart: 7, canonicalTopic: 'p7-chat-chains', fallbackTopics: ['p7-sentence-insertion'], internationalStandardRef: 'ETS Post-2016 Text-Message Chains & [1]–[4] Placement' },
  'toeic-reading-06-multi-person-chat-pragmatics': { lessonId: 'toeic-reading-06-multi-person-chat-pragmatics', shortCode: 'R06', targetPart: 7, canonicalTopic: 'p7-chat-chains', fallbackTopics: ['p7-inference-not-true'], internationalStandardRef: 'IIBC Vol.13 3–4 Speaker Slack/Teams Pragmatics' },
  'toeic-reading-07-sentence-insertion-locks': { lessonId: 'toeic-reading-07-sentence-insertion-locks', shortCode: 'R07', targetPart: 7, canonicalTopic: 'p7-sentence-insertion', fallbackTopics: ['p7-chat-chains'], internationalStandardRef: 'Pearson Longman 6th Discourse Locks [1]–[4]' },
  'toeic-reading-08-triple-passage-triangulation': { lessonId: 'toeic-reading-08-triple-passage-triangulation', shortCode: 'R08', targetPart: 7, canonicalTopic: 'p7-triple-passage', fallbackTopics: ['p7-double-passage'], internationalStandardRef: 'YBM ETS Vol.5 Q186–200 Triple Passage Triangulation' },
  'toeic-reading-09-double-paraphrase-not-true-matrix': { lessonId: 'toeic-reading-09-double-paraphrase-not-true-matrix', shortCode: 'R09', targetPart: 7, canonicalTopic: 'p7-inference-not-true', fallbackTopics: ['p7-triple-passage'], internationalStandardRef: 'CEFR C1 (RC 455+) Double Paraphrase · Collins 750+' },
  'toeic-reading-10-endgame-75min-marathon-990-equating': { lessonId: 'toeic-reading-10-endgame-75min-marathon-990-equating', shortCode: 'R10', targetPart: 7, canonicalTopic: 'p7-triple-passage', fallbackTopics: ['p7-inference-not-true', 'p7-double-passage'], internationalStandardRef: 'Hiro Maeda 3-Try WPM Pacing · ETS 990 Scale Equating' },
};

export type ToeicTopicClusterGroup = 'grammar_c1' | 'listening_sla' | 'reading_multi';
export type ToeicScoreBandCode = '350' | '450' | '600' | '730' | '860' | '990';

export interface ToeicTopicCatalogEntry {
  slug: ToeicTopicSlug;
  labelVi: string;
  group: ToeicTopicClusterGroup;
  targetPart: ToeicPart;
  recommendedLimit: number;
  linkedLessonId: string;
  shortCode: string;
  scoreBand: ToeicScoreBandCode;
  standardRef: string;
}

export const TOEIC_TOPIC_CATALOG: readonly ToeicTopicCatalogEntry[] = [
  { slug: 'pos-word-form', labelVi: TOPIC_LABELS_VI['pos-word-form'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-01-parts-of-speech', shortCode: 'G01', scoreBand: '450', standardRef: 'Deru 1000 Ch.1 · Hackers RC' },
  { slug: 'tenses-sv-agreement', labelVi: TOPIC_LABELS_VI['tenses-sv-agreement'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-02-tenses-sv-agreement', shortCode: 'G02', scoreBand: '450', standardRef: 'Deru 1000 Ch.2 · Masao Seki' },
  { slug: 'prep-conjunctions', labelVi: TOPIC_LABELS_VI['prep-conjunctions'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-03-prepositions-conjunctions', shortCode: 'G03', scoreBand: '600', standardRef: 'Deru 1000 Ch.4–5 · Hackers RC' },
  { slug: 'participles-relatives', labelVi: TOPIC_LABELS_VI['participles-relatives'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-04-participles-reduced-clauses', shortCode: 'G04', scoreBand: '730', standardRef: 'Deru 1000 Ch.3/7 · Longman 6th' },
  { slug: 'passive-gerund-inf', labelVi: TOPIC_LABELS_VI['passive-gerund-inf'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-05-passive-voice-special-verbs', shortCode: 'G05', scoreBand: '600', standardRef: 'Hackers RC · Oxford Tactics' },
  { slug: 'part6-cohesion', labelVi: TOPIC_LABELS_VI['part6-cohesion'], group: 'grammar_c1', targetPart: 6, recommendedLimit: 16, linkedLessonId: 'toeic-grammar-06-part6-text-completion', shortCode: 'G06/G11', scoreBand: '730', standardRef: 'IIBC Vol.13 · YBM ETS Vol.5' },
  { slug: 'inversion-subjunctive', labelVi: TOPIC_LABELS_VI['inversion-subjunctive'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 15, linkedLessonId: 'toeic-grammar-07-inversion-subjunctive-ellipsis', shortCode: 'G07', scoreBand: '860', standardRef: 'Collins 750+ C1 · Hackers RC' },
  { slug: 'c1-participle-preps', labelVi: TOPIC_LABELS_VI['c1-participle-preps'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 15, linkedLessonId: 'toeic-grammar-08-participles-quasi-prepositions', shortCode: 'G08', scoreBand: '860', standardRef: 'Deru 1000 Adv. · Kin no Phrase' },
  { slug: 'c1-polysemy', labelVi: TOPIC_LABELS_VI['c1-polysemy'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 15, linkedLessonId: 'toeic-grammar-09-c1-polysemy-traps', shortCode: 'G09', scoreBand: '990', standardRef: 'Kin no Phrase 990 · Hackers Voca' },
  { slug: 'executive-collocations', labelVi: TOPIC_LABELS_VI['executive-collocations'], group: 'grammar_c1', targetPart: 5, recommendedLimit: 20, linkedLessonId: 'toeic-grammar-10-executive-collocations-idioms', shortCode: 'G10', scoreBand: '990', standardRef: 'Kin no Phrase 860–990' },
  { slug: 'p1-people-action', labelVi: TOPIC_LABELS_VI['p1-people-action'], group: 'listening_sla', targetPart: 1, recommendedLimit: 6, linkedLessonId: 'toeic-listening-01-part1-photos', shortCode: 'L01', scoreBand: '450', standardRef: 'Oxford Tactics · Hackers LC' },
  { slug: 'p1-passive-being', labelVi: TOPIC_LABELS_VI['p1-passive-being'], group: 'listening_sla', targetPart: 1, recommendedLimit: 6, linkedLessonId: 'toeic-listening-06-part1-uninhabited-passive-traps', shortCode: 'L06', scoreBand: '730', standardRef: 'Hackers LC Being/Been · Collins' },
  { slug: 'p2-direct-traps', labelVi: TOPIC_LABELS_VI['p2-direct-traps'], group: 'listening_sla', targetPart: 2, recommendedLimit: 20, linkedLessonId: 'toeic-listening-02-part2-traps', shortCode: 'L02', scoreBand: '450', standardRef: 'Oxford Tactics · Hackers LC' },
  { slug: 'p2-indirect-pragmatic', labelVi: TOPIC_LABELS_VI['p2-indirect-pragmatic'], group: 'listening_sla', targetPart: 2, recommendedLimit: 20, linkedLessonId: 'toeic-listening-07-part2-indirect-pragmatic-deflection', shortCode: 'L07', scoreBand: '860', standardRef: 'YBM ETS Vol.4–5 (30% Indirect)' },
  { slug: 'p3-conversations', labelVi: TOPIC_LABELS_VI['p3-conversations'], group: 'listening_sla', targetPart: 3, recommendedLimit: 12, linkedLessonId: 'toeic-listening-03-part3-conversations', shortCode: 'L03', scoreBand: '600', standardRef: 'Longman 6th · YBM ETS Vol.5' },
  { slug: 'p3-three-speaker-implied', labelVi: TOPIC_LABELS_VI['p3-three-speaker-implied'], group: 'listening_sla', targetPart: 3, recommendedLimit: 9, linkedLessonId: 'toeic-listening-08-part3-three-speaker-implied-intent', shortCode: 'L08', scoreBand: '860', standardRef: 'IIBC Vol.13 3-Speaker Pragmatics' },
  { slug: 'p34-graphic', labelVi: TOPIC_LABELS_VI['p34-graphic'], group: 'listening_sla', targetPart: 3, recommendedLimit: 9, linkedLessonId: 'toeic-listening-04-implied-and-graphics', shortCode: 'L04/L09', scoreBand: '730', standardRef: 'ETS Visual Triangulation' },
  { slug: 'p4-talks', labelVi: TOPIC_LABELS_VI['p4-talks'], group: 'listening_sla', targetPart: 4, recommendedLimit: 12, linkedLessonId: 'toeic-listening-05-part4-talks', shortCode: 'L05', scoreBand: '600', standardRef: 'Oxford Tactics · Hackers LC' },
  { slug: 'multi-accent-phonetics', labelVi: TOPIC_LABELS_VI['multi-accent-phonetics'], group: 'listening_sla', targetPart: 2, recommendedLimit: 15, linkedLessonId: 'toeic-listening-10-multi-accent-phonetic-mastery', shortCode: 'L10', scoreBand: '990', standardRef: '4-Accent US/UK/AU/CA SLA' },
  { slug: 'p7-skim-scan', labelVi: TOPIC_LABELS_VI['p7-skim-scan'], group: 'reading_multi', targetPart: 7, recommendedLimit: 15, linkedLessonId: 'toeic-reading-01-time-and-skimming-scanning', shortCode: 'R01', scoreBand: '600', standardRef: 'Hackers RC · Longman 6th' },
  { slug: 'p7-correspondence', labelVi: TOPIC_LABELS_VI['p7-correspondence'], group: 'reading_multi', targetPart: 7, recommendedLimit: 15, linkedLessonId: 'toeic-reading-02-business-correspondence', shortCode: 'R02', scoreBand: '600', standardRef: 'ETS 13 Corporate Domains' },
  { slug: 'p7-double-passage', labelVi: TOPIC_LABELS_VI['p7-double-passage'], group: 'reading_multi', targetPart: 7, recommendedLimit: 15, linkedLessonId: 'toeic-reading-03-cross-referencing-passages', shortCode: 'R03', scoreBand: '730', standardRef: 'YBM ETS Vol.5 Q176–185' },
  { slug: 'p7-inference-not-true', labelVi: TOPIC_LABELS_VI['p7-inference-not-true'], group: 'reading_multi', targetPart: 7, recommendedLimit: 15, linkedLessonId: 'toeic-reading-04-inference-and-negative-factual', shortCode: 'R04/R09', scoreBand: '860', standardRef: 'Collins 750+ · CEFR C1 Paraphrase' },
  { slug: 'p7-chat-chains', labelVi: TOPIC_LABELS_VI['p7-chat-chains'], group: 'reading_multi', targetPart: 7, recommendedLimit: 12, linkedLessonId: 'toeic-reading-06-multi-person-chat-pragmatics', shortCode: 'R05/R06', scoreBand: '730', standardRef: 'IIBC Vol.13 Slack/Teams Chains' },
  { slug: 'p7-sentence-insertion', labelVi: TOPIC_LABELS_VI['p7-sentence-insertion'], group: 'reading_multi', targetPart: 7, recommendedLimit: 12, linkedLessonId: 'toeic-reading-07-sentence-insertion-locks', shortCode: 'R07', scoreBand: '860', standardRef: 'Longman 6th Discourse Locks [1]–[4]' },
  { slug: 'p7-triple-passage', labelVi: TOPIC_LABELS_VI['p7-triple-passage'], group: 'reading_multi', targetPart: 7, recommendedLimit: 15, linkedLessonId: 'toeic-reading-08-triple-passage-triangulation', shortCode: 'R08/R10', scoreBand: '990', standardRef: 'YBM ETS Vol.5 Q186–200 · 75m Pacing' },
] as const;

export interface ScoreBandRoadmapItem {
  band: ToeicScoreBandCode;
  titleVi: string;
  cefrRef: string;
  targetRawSpec: string;
  kinTierLabel: string;
  focusSummaryVi: string;
  coreLessons: readonly { code: string; id: string; label: string }[];
  recommendedTestId: string;
  recommendedTestLabel: string;
  drillPart: ToeicPart;
  drillTopic: ToeicTopicSlug;
  drillLimit: number;
}

export const TOEIC_SCORE_BAND_ROADMAP: readonly ScoreBandRoadmapItem[] = [
  {
    band: '350',
    titleVi: 'Chặng 0–350+ · Lấy Lại Gốc Từ Số 0',
    cefrRef: 'CEFR A1 → A2 (Mất gốc / Mới bắt đầu)',
    targetRawSpec: '43/100 LC (~200) + 37/100 RC (~150) ≈ 350 điểm',
    kinTierLabel: 'Từ vựng nền tảng S-V-O & Giao tiếp văn phòng cơ bản',
    focusSummaryVi: 'Xây dựng lại cấu trúc câu đơn S-V-O, phản xạ nghe nối âm cơ bản, từ loại cốt lõi và tranh tả người quen thuộc Part 1 trước khi tăng tốc vào đề dài.',
    coreLessons: [
      { code: 'G00', id: 'toeic-grammar-00-svo-foundation', label: 'Nền tảng cấu trúc câu S-V-O' },
      { code: 'L00', id: 'toeic-listening-00-phonetics-linking-starter', label: 'Ngữ âm & Nối âm cơ bản' },
      { code: 'G01', id: 'toeic-grammar-01-parts-of-speech', label: 'Từ loại & Hậu tố (50.7% Part 5)' },
      { code: 'L01', id: 'toeic-listening-01-part1-photos', label: 'Part 1 Tranh tả người' },
    ],
    recommendedTestId: 'ets-2025-01',
    recommendedTestLabel: 'Bài Test Đầu Vào Thích Ứng (26 câu · 15p)',
    drillPart: 1,
    drillTopic: 'p1-people-action',
    drillLimit: 6,
  },
  {
    band: '450',
    titleVi: 'Chặng 450–550 · Khóa Nền Cốt Lõi',
    cefrRef: 'CEFR A2+ → B1 (550 = L275 + R275)',
    targetRawSpec: '55/100 LC + 52/100 RC (~24s/câu Part 5)',
    kinTierLabel: 'Tầng 600 Core Phrases',
    focusSummaryVi: 'Ăn chắc 100% câu Từ loại, Chia thì, Tranh tả người Part 1 và câu hỏi Wh- trực tiếp Part 2; tuyệt đối không sa lầy câu suy luận dài.',
    coreLessons: [
      { code: 'G01', id: 'toeic-grammar-01-parts-of-speech', label: 'Từ loại & Hậu tố (50.7% Part 5)' },
      { code: 'G02', id: 'toeic-grammar-02-tenses-sv-agreement', label: 'Trục Thì & Hòa hợp Chủ-Vị' },
      { code: 'L01', id: 'toeic-listening-01-part1-photos', label: 'Part 1 Tranh tả người' },
      { code: 'L02', id: 'toeic-listening-02-part2-traps', label: 'Part 2 Bẫy đồng âm Wh-' },
    ],
    recommendedTestId: 'ets-pro-01',
    recommendedTestLabel: 'Đề chuẩn ETS-PRO-01 (Có dịch song ngữ)',
    drillPart: 5,
    drillTopic: 'pos-word-form',
    drillLimit: 20,
  },
  {
    band: '600',
    titleVi: 'Chặng 600–730 · Phản Xạ Công Sở Chuẩn B1+',
    cefrRef: 'CEFR B1+ Vững (600–730)',
    targetRawSpec: '70/100 LC + 66/100 RC (Chốt P5+6 <= 22 phút)',
    kinTierLabel: 'Tầng 600 → 730 Workplace',
    focusSummaryVi: 'Nắm vững Giới từ vs Liên từ, Bị động đặc biệt, quy tắc Quét trước 3 câu hỏi Part 3/4 và đọc lướt Email/Bảng biểu đơn Part 7.',
    coreLessons: [
      { code: 'G03', id: 'toeic-grammar-03-prepositions-conjunctions', label: 'Giới từ vs Liên từ mệnh đề' },
      { code: 'G05', id: 'toeic-grammar-05-passive-voice-special-verbs', label: 'Bị động & Nội động từ bẫy' },
      { code: 'L03', id: 'toeic-listening-03-part3-conversations', label: 'Part 3 Quét trước câu hỏi' },
      { code: 'R01', id: 'toeic-reading-01-time-and-skimming-scanning', label: 'Part 7 Quét bảng biểu & dấu (*)' },
    ],
    recommendedTestId: 'ets-pro-05',
    recommendedTestLabel: 'Đề chuẩn ETS-PRO-05 (200 câu đủ giải thích)',
    drillPart: 5,
    drillTopic: 'prep-conjunctions',
    drillLimit: 20,
  },
  {
    band: '730',
    titleVi: 'Chặng 730–850 · Bứt Tốc Chuẩn B2 Quốc Tế',
    cefrRef: 'CEFR B2 (785 = L400 + R385)',
    targetRawSpec: '82/100 LC + 78/100 RC (Chốt P5+6 <= 19 phút)',
    kinTierLabel: 'Tầng 730 → 860 Corporate',
    focusSummaryVi: 'Xử lý gọn Rút gọn mệnh đề quan hệ, Chèn câu mạch văn Part 6, Bảng biểu kết hợp âm thanh Part 3/4, Chuỗi chat đa người và Đoạn văn kép.',
    coreLessons: [
      { code: 'G04', id: 'toeic-grammar-04-participles-reduced-clauses', label: 'Rút gọn Phân từ V-ing/V-ed' },
      { code: 'G06', id: 'toeic-grammar-06-part6-text-completion', label: 'Part 6 Mạch liên kết đoạn' },
      { code: 'L04', id: 'toeic-listening-04-implied-and-graphics', label: 'Part 3–4 Đối chiếu Biểu đồ' },
      { code: 'R03', id: 'toeic-reading-03-cross-referencing-passages', label: 'Part 7 Đối chiếu Đoạn kép' },
    ],
    recommendedTestId: 'ets-2024-01',
    recommendedTestLabel: 'Bộ đề ETS 2024 — Test 01 (200 câu)',
    drillPart: 6,
    drillTopic: 'part6-cohesion',
    drillLimit: 16,
  },
  {
    band: '860',
    titleVi: 'Chặng 860–940 · Săn Bẫy Ngữ Dụng & Cú Pháp Khó',
    cefrRef: 'CEFR B2+ Cao cấp → Cận C1',
    targetRawSpec: '90/100 LC + 88/100 RC (Đọc >= 185 WPM)',
    kinTierLabel: 'Tầng 860 Executive',
    focusSummaryVi: 'Khóa chặt Đảo ngữ/Giả định, Giới từ phân từ (barring, pending), 30% câu trả lời gián tiếp Part 2, Hội thoại 3 người và Chèn câu [1]–[4] Part 7.',
    coreLessons: [
      { code: 'G07', id: 'toeic-grammar-07-inversion-subjunctive-ellipsis', label: 'Đảo ngữ Should/Were/Had & Giả định' },
      { code: 'G08', id: 'toeic-grammar-08-participles-quasi-prepositions', label: 'Giới từ phân từ C1' },
      { code: 'L07', id: 'toeic-listening-07-part2-indirect-pragmatic-deflection', label: 'Part 2 Né câu hỏi ngữ dụng' },
      { code: 'R07', id: 'toeic-reading-07-sentence-insertion-locks', label: 'Part 7 Khóa chèn câu [1]–[4]' },
    ],
    recommendedTestId: 'ets-2026-01',
    recommendedTestLabel: 'Bộ đề ETS 2026 (Chuẩn 200 câu) — Test 01',
    drillPart: 7,
    drillTopic: 'p7-sentence-insertion',
    drillLimit: 12,
  },
  {
    band: '990',
    titleVi: 'Chặng 945–990 · Đỉnh Cao C1 & Triệt Tiêu Sai Số',
    cefrRef: 'CEFR C1 (945+ = L490 + R455)',
    targetRawSpec: '97–100 LC + 97–100 RC (P5+6 <= 16 phút)',
    kinTierLabel: 'Tầng 990 Master Polysemy',
    focusSummaryVi: 'Xóa sạch 0–2 câu sai cuối cùng ở Từ đa nghĩa phòng họp (table, second, yield), Ngữ âm 4 giọng Anh-Mỹ-Úc-Canada, Double Paraphrase NOT/TRUE và Tam giác hóa 3 đoạn văn.',
    coreLessons: [
      { code: 'G09', id: 'toeic-grammar-09-c1-polysemy-traps', label: 'Từ đa nghĩa phòng họp C1' },
      { code: 'L10', id: 'toeic-listening-10-multi-accent-phonetic-mastery', label: 'Ngữ âm 4 giọng US/UK/AU/CA' },
      { code: 'R08', id: 'toeic-reading-08-triple-passage-triangulation', label: 'Tam giác hóa Triple Passage' },
      { code: 'R09', id: 'toeic-reading-09-double-paraphrase-not-true-matrix', label: 'Double Paraphrase & NOT/TRUE' },
    ],
    recommendedTestId: 'ets-990-01',
    recommendedTestLabel: 'Đề Chiến Đấu Reading 990 Master (100 câu C1 · 75p)',
    drillPart: 7,
    drillTopic: 'p7-triple-passage',
    drillLimit: 15,
  },
] as const;

const Q_SEP = String.fromCharCode(63);

function appendQuery(
  basePath: string,
  params?: Record<string, string | number | null | undefined>
): string {
  if (!params) return basePath;
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).length > 0) {
      search.set(k, String(v));
    }
  }
  const qs = search.toString();
  return qs ? `${basePath}${Q_SEP}${qs}` : basePath;
}

export function buildToeicHubRoute(
  params?: Record<string, string | number | null | undefined>
): string {
  return appendQuery('/toeic', params);
}

export function buildToeicLearnRoute(
  params?: Record<string, string | number | null | undefined>
): string {
  return appendQuery('/toeic/learn', params);
}

export function buildToeicExamRoute(
  examId: string,
  params?: Record<string, string | number | null | undefined>
): string {
  return appendQuery(`/toeic/exam/${encodeURIComponent(examId)}`, params);
}

export function buildBankPracticeRoute(opts: {
  part: number;
  limit: number;
  mode?: 'practice' | 'real';
  filterMode?: 'unseen' | 'mistakes' | 'all_random';
  topic?: ToeicTopicSlug | string | null;
  domain?: ToeicBusinessDomain | string | null;
  sourceId?: string;
}): string {
  const targetId = !opts.sourceId || opts.sourceId === 'all' ? 'bank' : opts.sourceId;
  return buildToeicExamRoute(targetId, {
    part: opts.part,
    limit: opts.limit,
    mode: opts.mode || 'practice',
    filterMode: opts.filterMode || 'unseen',
    topic: opts.topic || undefined,
    domain: opts.domain || undefined,
  });
}

export function getLessonTopicConfig(lessonId?: string): LessonTopicConfig | null {
  if (!lessonId) return null;
  return LESSON_TOPIC_MAP[lessonId] || null;
}

export function isValidTopicSlug(raw?: string | null): raw is ToeicTopicSlug {
  if (!raw) return false;
  return Object.prototype.hasOwnProperty.call(TOPIC_LABELS_VI, raw);
}

export function isValidEtsDomain(raw?: string | null): raw is ToeicBusinessDomain {
  if (!raw) return false;
  return ETS_13_BUSINESS_DOMAINS.some((d) => d.slug === raw);
}

export function buildTopicTargetedPracticeUrl(
  basePracticeUrl: string,
  topicSlug?: ToeicTopicSlug | string | null,
  domainSlug?: ToeicBusinessDomain | string | null
): string {
  if (!topicSlug && !domainSlug) return basePracticeUrl;
  const sep = basePracticeUrl.includes(Q_SEP) ? '&' : Q_SEP;
  const extras: string[] = [];
  if (topicSlug) extras.push(`topic=${encodeURIComponent(topicSlug)}`);
  if (domainSlug) extras.push(`domain=${encodeURIComponent(domainSlug)}`);
  return `${basePracticeUrl}${sep}${extras.join('&')}`;
}
