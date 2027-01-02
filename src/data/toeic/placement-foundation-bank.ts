import type { ToeicOptionKey } from '@/types/toeic';

export interface FoundationPlacementItem {
  id: string;
  part: 5;
  grammarTopicSlug: string;
  prompt: string;
  options: Array<{ key: ToeicOptionKey; text: string }>;
  correctAnswer: ToeicOptionKey;
  explanationVi: string;
}

/**
 * 24 clean, unambiguous A0-A1 survival grammar items specifically calibrated
 * for Vietnamese students (~150-350 TOEIC) before ETS Part 5 questions begin.
 * Every grammarTopicSlug maps to a live-verified HTTP 200 topic on /grammar.
 */
export const FOUNDATION_PLACEMENT_BANK: readonly FoundationPlacementItem[] = [
  // ── sentence-structure-svo (4) ─────────────────────────────────────────────
  {
    id: 'pf-01',
    part: 5,
    grammarTopicSlug: 'sentence-structure-svo',
    prompt: 'Minh _____ English every evening.',
    options: [
      { key: 'A', text: 'study' },
      { key: 'B', text: 'studies' },
      { key: 'C', text: 'studying' },
      { key: 'D', text: 'to study' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Câu đơn cần động từ chính đã chia thì sau chủ ngữ số ít "Minh" (ngôi thứ ba số ít). "studies" (B) là đúng. (A) sai vì thiếu -s/-es; (C) V-ing đứng một mình không làm động từ chính; (D) "to study" không phải động từ chính.',
  },
  {
    id: 'pf-02',
    part: 5,
    grammarTopicSlug: 'sentence-structure-svo',
    prompt: 'The new staff _____ the office early today.',
    options: [
      { key: 'A', text: 'entered' },
      { key: 'B', text: 'entering' },
      { key: 'C', text: 'to enter' },
      { key: 'D', text: 'entrance' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Sau chủ ngữ "The new staff" cần động từ chính để hoàn thiện khung S–V–O. (A) "entered" (đã vào) đúng ngữ pháp. (B) V-ing đứng lẻ thiếu to be; (C) "to enter" chưa chia thì; (D) "entrance" là danh từ (lối vào).',
  },
  {
    id: 'pf-03',
    part: 5,
    grammarTopicSlug: 'sentence-structure-svo',
    prompt: 'Ms. Lan _____ a short email to her boss.',
    options: [
      { key: 'A', text: 'writing' },
      { key: 'B', text: 'wrote' },
      { key: 'C', text: 'written' },
      { key: 'D', text: 'writer' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Cần động từ chính (V) nối chủ ngữ "Ms. Lan" với tân ngữ "a short email". (B) "wrote" (đã viết) đúng. (A) thiếu am/is/are; (C) "written" là V3 đứng lẻ; (D) "writer" là danh từ (nhà văn).',
  },
  {
    id: 'pf-04',
    part: 5,
    grammarTopicSlug: 'sentence-structure-svo',
    prompt: 'Our team _____ lunch at 12:00 P.M.',
    options: [
      { key: 'A', text: 'having' },
      { key: 'B', text: 'to have' },
      { key: 'C', text: 'has' },
      { key: 'D', text: 'have not' },
    ],
    correctAnswer: 'C',
    explanationVi:
      '"Our team" là một đội (danh từ số ít trong câu nói thói quen chung) nên động từ chính là "has" (C). (A) và (B) không thể đứng làm động từ chính; (D) sai cấu trúc thiếu động từ sau "have not".',
  },

  // ── personal-pronouns & possessives (4) ────────────────────────────────────
  {
    id: 'pf-05',
    part: 5,
    grammarTopicSlug: 'personal-pronouns',
    prompt: 'My sister works at a bank. _____ likes her job very much.',
    options: [
      { key: 'A', text: 'She' },
      { key: 'B', text: 'He' },
      { key: 'C', text: 'They' },
      { key: 'D', text: 'Her' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Vị trí đầu câu trước động từ "likes" cần đại từ chủ ngữ chỉ "My sister" (nữ, số ít) -> (A) "She". (B) chỉ nam giới; (C) chỉ số nhiều; (D) "Her" là tính từ sở hữu/tân ngữ, không đứng làm chủ ngữ.',
  },
  {
    id: 'pf-06',
    part: 5,
    grammarTopicSlug: 'possessives',
    prompt: 'Mr. Nam forgot _____ laptop in the meeting room.',
    options: [
      { key: 'A', text: 'he' },
      { key: 'B', text: 'him' },
      { key: 'C', text: 'his' },
      { key: 'D', text: 'himself' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Trước danh từ "laptop" cần tính từ sở hữu chỉ "của anh ấy" -> (C) "his". (A) "he" làm chủ ngữ; (B) "him" làm tân ngữ sau động từ/giới từ; (D) "himself" là đại từ phản thân.',
  },
  {
    id: 'pf-07',
    part: 5,
    grammarTopicSlug: 'personal-pronouns',
    prompt: 'Please call _____ if you need help with the printer.',
    options: [
      { key: 'A', text: 'I' },
      { key: 'B', text: 'my' },
      { key: 'C', text: 'me' },
      { key: 'D', text: 'mine' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Sau ngoại động từ "call" cần đại từ tân ngữ -> (C) "me". (A) "I" chỉ làm chủ ngữ; (B) "my" phải có danh từ theo sau; (D) "mine" là đại từ sở hữu (cái của tôi), sai nghĩa.',
  },
  {
    id: 'pf-08',
    part: 5,
    grammarTopicSlug: 'possessives',
    prompt: 'We will visit _____ new office next Monday.',
    options: [
      { key: 'A', text: 'we' },
      { key: 'B', text: 'us' },
      { key: 'C', text: 'ours' },
      { key: 'D', text: 'our' },
    ],
    correctAnswer: 'D',
    explanationVi:
      'Trước cụm danh từ "new office" cần tính từ sở hữu "của chúng tôi" -> (D) "our". (A) làm chủ ngữ; (B) làm tân ngữ; (C) "ours" đứng một mình, không đứng trước danh từ.',
  },

  // ── verb-to-be & plural-nouns (4) ──────────────────────────────────────────
  {
    id: 'pf-09',
    part: 5,
    grammarTopicSlug: 'verb-to-be',
    prompt: 'The meeting rooms on the second floor _____ clean now.',
    options: [
      { key: 'A', text: 'is' },
      { key: 'B', text: 'are' },
      { key: 'C', text: 'am' },
      { key: 'D', text: 'be' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Chủ ngữ chính là "The meeting rooms" (số nhiều có -s), không phải "the second floor". Do đó dùng động từ to be số nhiều (B) "are". (A) "is" cho số ít; (C) "am" chỉ đi với "I"; (D) "be" chưa chia.',
  },
  {
    id: 'pf-10',
    part: 5,
    grammarTopicSlug: 'verb-to-be',
    prompt: 'I _____ ready to start the presentation.',
    options: [
      { key: 'A', text: 'am' },
      { key: 'B', text: 'is' },
      { key: 'C', text: 'are' },
      { key: 'D', text: 'were' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Chủ ngữ "I" ở hiện tại luôn đi với (A) "am". (B) "is" đi với he/she/it; (C) "are" đi với you/we/they; (D) "were" sai ngôi và sai thì.',
  },
  {
    id: 'pf-11',
    part: 5,
    grammarTopicSlug: 'plural-nouns',
    prompt: 'There are three _____ on the reception desk.',
    options: [
      { key: 'A', text: 'box' },
      { key: 'B', text: 'boxs' },
      { key: 'C', text: 'boxes' },
      { key: 'D', text: 'boxing' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Sau số đếm "three" cần danh từ số nhiều. Danh từ kết thúc bằng "-x" thêm "-es" -> (C) "boxes". (A) số ít; (B) sai chính tả; (D) "boxing" nghĩa là môn quyền anh.',
  },
  {
    id: 'pf-12',
    part: 5,
    grammarTopicSlug: 'plural-nouns',
    prompt: 'Two new _____ joined our design team this week.',
    options: [
      { key: 'A', text: 'person' },
      { key: 'B', text: 'people' },
      { key: 'C', text: 'peoples' },
      { key: 'D', text: 'a person' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Số nhiều bất quy tắc của "person" (người) là (B) "people". (A) và (D) là số ít; (C) "peoples" mang nghĩa "các dân tộc", không dùng khi đếm nhân viên.',
  },

  // ── articles & adjectives-basic (3) ────────────────────────────────────────
  {
    id: 'pf-13',
    part: 5,
    grammarTopicSlug: 'articles',
    prompt: 'She brought _____ umbrella because it is raining.',
    options: [
      { key: 'A', text: 'a' },
      { key: 'B', text: 'an' },
      { key: 'C', text: 'many' },
      { key: 'D', text: 'two' },
    ],
    correctAnswer: 'B',
    explanationVi:
      '"umbrella" là danh từ đếm được số ít và bắt đầu bằng âm nguyên âm /ʌ/ -> dùng mạo từ (B) "an". (A) "a" dùng trước phụ âm; (C) và (D) cần danh từ số nhiều "umbrellas".',
  },
  {
    id: 'pf-14',
    part: 5,
    grammarTopicSlug: 'adjectives-basic',
    prompt: 'This is a very _____ report.',
    options: [
      { key: 'A', text: 'clear' },
      { key: 'B', text: 'clearly' },
      { key: 'C', text: 'clearness' },
      { key: 'D', text: 'cleared' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Sau "a very" và trước danh từ "report" cần tính từ -> (A) "clear" (rõ ràng). (B) "clearly" là trạng từ (bổ nghĩa cho động từ); (C) là danh từ; (D) là dạng quá khứ/bị động không hợp nghĩa ở đây.',
  },
  {
    id: 'pf-15',
    part: 5,
    grammarTopicSlug: 'adjectives-basic',
    prompt: 'He bought _____ for his new apartment.',
    options: [
      { key: 'A', text: 'a table big' },
      { key: 'B', text: 'table a big' },
      { key: 'C', text: 'a big table' },
      { key: 'D', text: 'big a table' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Trong tiếng Anh, trật tự đúng là: mạo từ + tính từ + danh từ ("a big table" - một cái bàn lớn) -> (C). (A), (B), (D) đều sai vị trí tính từ so với danh từ.',
  },

  // ── present-simple & past-simple (5) ───────────────────────────────────────
  {
    id: 'pf-16',
    part: 5,
    grammarTopicSlug: 'present-simple',
    prompt: 'The train usually _____ at 8:15 every morning.',
    options: [
      { key: 'A', text: 'arrive' },
      { key: 'B', text: 'arrives' },
      { key: 'C', text: 'arrived' },
      { key: 'D', text: 'arriving' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Dấu hiệu "usually / every morning" chỉ thói quen (hiện tại đơn); chủ ngữ "The train" số ít -> động từ thêm -s: (B) "arrives". (A) thiếu -s; (C) quá khứ; (D) V-ing đứng lẻ sai.',
  },
  {
    id: 'pf-17',
    part: 5,
    grammarTopicSlug: 'past-simple',
    prompt: 'Yesterday, Mr. Park _____ the contract with our client.',
    options: [
      { key: 'A', text: 'sign' },
      { key: 'B', text: 'signs' },
      { key: 'C', text: 'signed' },
      { key: 'D', text: 'will sign' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Từ chỉ thời gian "Yesterday" (hôm qua) -> thì quá khứ đơn: (C) "signed" (đã ký). (A) và (B) ở hiện tại; (D) "will sign" ở tương lai.',
  },
  {
    id: 'pf-18',
    part: 5,
    grammarTopicSlug: 'past-simple',
    prompt: 'We _____ to Da Nang for a conference last month.',
    options: [
      { key: 'A', text: 'go' },
      { key: 'B', text: 'goes' },
      { key: 'C', text: 'going' },
      { key: 'D', text: 'went' },
    ],
    correctAnswer: 'D',
    explanationVi:
      '"last month" (tháng trước) -> thì quá khứ đơn. Động từ bất quy tắc của "go" là (D) "went". (A), (B) ở hiện tại; (C) V-ing thiếu to be.',
  },
  {
    id: 'pf-19',
    part: 5,
    grammarTopicSlug: 'present-simple',
    prompt: 'They _____ not open the store on Sundays.',
    options: [
      { key: 'A', text: 'do' },
      { key: 'B', text: 'does' },
      { key: 'C', text: 'are' },
      { key: 'D', text: 'is' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Câu phủ định ở hiện tại đơn với động từ thường "open" và chủ ngữ số nhiều "They" dùng trợ động từ (A) "do". (B) "does" chỉ dùng cho he/she/it; (C) và (D) là to be không đi trước V nguyên mẫu "open".',
  },
  {
    id: 'pf-20',
    part: 5,
    grammarTopicSlug: 'past-simple',
    prompt: 'Did you _____ the manager about the delay?',
    options: [
      { key: 'A', text: 'told' },
      { key: 'B', text: 'telling' },
      { key: 'C', text: 'tells' },
      { key: 'D', text: 'tell' },
    ],
    correctAnswer: 'D',
    explanationVi:
      'Trong câu hỏi đã có trợ động từ "Did" ở đầu, động từ chính phía sau luôn về dạng nguyên mẫu không chia -> (D) "tell". (A) chia quá khứ 2 lần là sai; (B) và (C) không đi sau "Did".',
  },

  // ── prepositions-place & prepositions-time (4) ─────────────────────────────
  {
    id: 'pf-21',
    part: 5,
    grammarTopicSlug: 'prepositions-time',
    prompt: 'The workshop starts _____ 9:00 A.M. sharp.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'by of' },
    ],
    correctAnswer: 'C',
    explanationVi:
      'Trước giờ giấc cụ thể (9:00 A.M.) luôn dùng giới từ (C) "at". (A) "in" dùng cho tháng/năm/buổi; (B) "on" dùng cho ngày/thứ; (D) "by of" không tồn tại.',
  },
  {
    id: 'pf-22',
    part: 5,
    grammarTopicSlug: 'prepositions-time',
    prompt: 'The delivery will arrive _____ Friday morning.',
    options: [
      { key: 'A', text: 'on' },
      { key: 'B', text: 'in' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'to' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Trước thứ trong tuần ("Friday" dù có kèm "morning") luôn dùng giới từ (A) "on". (B) "in" chỉ dùng cho "in the morning" khi không có thứ; (C) "at" dùng cho giờ; (D) "to" chỉ hướng di chuyển.',
  },
  {
    id: 'pf-23',
    part: 5,
    grammarTopicSlug: 'prepositions-place',
    prompt: 'The cafeteria is _____ the first floor next to the lobby.',
    options: [
      { key: 'A', text: 'at' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'under' },
      { key: 'D', text: 'between' },
    ],
    correctAnswer: 'B',
    explanationVi:
      'Chỉ tầng lầu trong tòa nhà ("the first floor") luôn dùng giới từ (B) "on". (A) "at" sai collocation; (C) "under" là bên dưới; (D) "between" cần hai mốc (A and B).',
  },
  {
    id: 'pf-24',
    part: 5,
    grammarTopicSlug: 'prepositions-time',
    prompt: 'Our company opened _____ 2018.',
    options: [
      { key: 'A', text: 'in' },
      { key: 'B', text: 'on' },
      { key: 'C', text: 'at' },
      { key: 'D', text: 'from' },
    ],
    correctAnswer: 'A',
    explanationVi:
      'Trước năm (2018) hoặc tháng đứng riêng luôn dùng giới từ (A) "in". (B) "on" cho ngày cụ thể; (C) "at" cho giờ; (D) "from" thường cần cặp "to" (from 2018 to 2020).',
  },
];
