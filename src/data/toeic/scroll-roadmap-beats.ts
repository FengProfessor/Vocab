export type ScrollRoadmapBeatId =
  | 'intro'
  | 'placement'
  | 'stage0'
  | 'stage1'
  | 'stage2'
  | 'stage3';

export interface ScrollRoadmapResourceLink {
  label: string;
  href: string;
  tag: string;
}

export interface ScrollRoadmapBeatDrawer {
  titleVi: string;
  estimatedWeeks: string;
  summaryVi: string;
  masteryChecks: readonly string[];
  resources: readonly ScrollRoadmapResourceLink[];
}

export interface ScrollRoadmapBeat {
  id: ScrollRoadmapBeatId;
  stepCode: string;
  stageTag: string;
  shortRailLabel: string;
  scoreLabel: string;
  scoreValue: number;
  /** Strictly concise beat headline (paired with outcomeMuted < 10 words total). */
  leadBold: string;
  /** Strictly concise outcome phrase (paired with leadBold < 10 words total). */
  outcomeMuted: string;
  tierHint: string;
  drawer: ScrollRoadmapBeatDrawer;
}

export const SCROLL_ROADMAP_BEATS: readonly ScrollRoadmapBeat[] = [
  {
    id: 'intro',
    stepCode: '00',
    stageTag: 'Toàn cảnh lộ trình',
    shortRailLabel: '0',
    scoreLabel: '0 → 990',
    scoreValue: 0,
    leadBold: 'Mất gốc đến 990.',
    outcomeMuted: 'Lướt thấy đường đi.',
    tierHint: '4 chặng rõ ràng',
    drawer: {
      titleVi: 'Tổng quan lộ trình 4 chặng chuẩn IIG Việt Nam',
      estimatedWeeks: 'Tự chọn nhịp 15–45 phút/ngày',
      summaryVi:
        'Hệ thống tách rõ lộ trình 2 kỹ năng L&R (phổ biến cho sinh viên ra trường tại IIG) và lộ trình mở rộng 4 kỹ năng L&R + S&W. Bạn chỉ cần định vị đúng điểm xuất phát rồi đi từng chặng ngắn.',
      masteryChecks: [
        'Biết mình đang ở nhóm 0–350, 350–550, 550–750 hay 750–990',
        'Chọn rõ mục tiêu thi 2 kỹ năng L&R hay đủ 4 kỹ năng',
        'Cam kết khung giờ tối thiểu 15 phút mỗi ngày (hoặc Khiên 3 Phút ngày bận)',
      ],
      resources: [
        { label: 'Làm Test Đầu Vào 15p (Miễn phí)', href: '/toeic/placement', tag: 'Bước 1' },
        { label: 'Mở Bản Đồ 4 Chặng Chi Tiết', href: '/toeic/learn?view=syllabus', tag: 'Học tập' },
        { label: 'Khám phá Kho Đề 200 Câu', href: '/toeic?tab=full_test', tag: 'Thực chiến' },
      ],
    },
  },
  {
    id: 'placement',
    stepCode: '01',
    stageTag: 'Test đầu vào thích ứng',
    shortRailLabel: '15p',
    scoreLabel: '15p · MST',
    scoreValue: 150,
    leadBold: 'Đo đúng điểm thật.',
    outcomeMuted: 'Không ép 200 câu.',
    tierHint: 'Kho 13.000+ câu ETS',
    drawer: {
      titleVi: 'Bài Test Đầu Vào Thích Ứng 2 Giai Đoạn (MST)',
      estimatedWeeks: '12–15 phút · Miễn phí',
      summaryVi:
        'Rút ngẫu nhiên phân tầng từ kho 13.000+ câu ETS sạch (2019–2027) kết hợp câu nền tảng A0–A1. Sau 12 câu đầu, bài tự động chọn nhánh dễ/vừa/khó phù hợp và cho phép bấm "Chưa biết · Bỏ qua" để điểm ước lượng không bị lệch.',
      masteryChecks: [
        'Hoàn tất đủ 2 giai đoạn (~26 câu) hoặc bản Reading khi chưa có tai nghe',
        'Xem xong bảng ước lượng khoảng điểm L&R và bậc CEFR ETS',
        'Lưu kết quả tự động để đồng bộ điểm bắt đầu trong Lộ trình',
      ],
      resources: [
        { label: 'Bắt đầu Test Nghe + Đọc (~15p)', href: '/toeic/placement', tag: 'Miễn phí' },
        { label: 'Xem 47 Chương Bách Khoa TOEIC', href: '/toeic/learn?view=encyclopedia', tag: 'Sách' },
        { label: 'Chẩn đoán 3-Try & Băng Điểm', href: '/toeic?tab=roadmap', tag: 'Phân tích' },
      ],
    },
  },
  {
    id: 'stage0',
    stepCode: '02',
    stageTag: 'Chặng 0 · Nền tảng gốc',
    shortRailLabel: '350',
    scoreLabel: '0 → 350',
    scoreValue: 350,
    leadBold: 'Nghe ra nối âm.',
    outcomeMuted: 'Ghép đúng S–V–O.',
    tierHint: 'Cho người mất gốc',
    drawer: {
      titleVi: 'Chặng 0 (0 → 350): Lấy Lại Gốc Ngữ Âm & Câu Đơn',
      estimatedWeeks: 'Tuần 1–3 · ~20 phút/ngày',
      summaryVi:
        'Xây lại tai nghe âm tiếng Anh cơ bản trước khi chạm đề thi thật. Kết hợp 44 âm IPA, quy tắc nối âm văn phòng, 29 bài ngữ pháp A0–A2, 100 động từ cốt lõi và 2 bài mở màn G00/L00 hoàn toàn bằng ngôn ngữ đời thường.',
      masteryChecks: [
        'Nhận diện đúng 44 âm IPA và 3 kiểu nối âm hay gặp trong Part 1–2',
        'Tự tách được Chủ ngữ (S) – Động từ (V) – Tân ngữ (O) trong câu đơn',
        'Đạt từ 70% trở lên ở bài kiểm tra G00 (S–V–O) và L00 (Nối âm)',
      ],
      resources: [
        { label: 'Luyện 44 Âm IPA Chuẩn', href: '/ipa', tag: 'Nền âm' },
        { label: '29 Bài Ngữ Pháp A0–A2 (851 câu)', href: '/grammar?level=A0', tag: 'Gốc câu' },
        { label: '100 Động Từ S–V–O Cốt Lõi', href: '/practice/vocab-station', tag: 'Từ vựng' },
        { label: 'Mở Giáo Trình G00 & L00', href: '/toeic/learn?view=syllabus', tag: 'TOEIC' },
      ],
    },
  },
  {
    id: 'stage1',
    stepCode: '03',
    stageTag: 'Chặng 1 · Chuẩn ra trường',
    shortRailLabel: '550',
    scoreLabel: '350 → 550',
    scoreValue: 550,
    leadBold: 'Chốt từ loại 5s.',
    outcomeMuted: 'Né bẫy Part 2.',
    tierHint: 'Mốc CEFR B1 · SV',
    drawer: {
      titleVi: 'Chặng 1 (350 → 550): Xương Sống Từ Loại & Phản Xạ Hỏi–Đáp',
      estimatedWeeks: 'Tuần 4–6 · ~20 phút/ngày',
      summaryVi:
        'Tập trung nhóm câu dễ ăn điểm nhất trong đề TOEIC L&R: đuôi từ loại Part 5, tranh mô tả Part 1 và câu hỏi Wh- / Yes–No trực diện ở Part 2. Nắm chắc khung này giúp sinh viên chạm mốc chuẩn đầu ra 450–550+ mà không phải học lan man.',
      masteryChecks: [
        'Nhận diện vị trí danh/động/tính/trạng từ trong Part 5 dưới 20 giây/câu',
        'Loại nhanh bẫy lặp âm và bẫy Yes/No ở Part 2 đạt tối thiểu 75%',
        'Hoàn tất 200 thẻ từ gia đình cơ bản đầu tiên theo lịch FSRS',
      ],
      resources: [
        { label: 'Luyện Chuyên Đề Part 5 Từ Loại', href: '/toeic?tab=practice_parts&part=5', tag: 'Part 5' },
        { label: 'Luyện Phản Xạ Part 2 (3 đáp án)', href: '/toeic?tab=practice_parts&part=2', tag: 'Part 2' },
        { label: 'Studio 1.294 Thẻ Từ Gia Đình FSRS', href: '/toeic/learn?view=word-family', tag: 'FSRS' },
      ],
    },
  },
  {
    id: 'stage2',
    stepCode: '04',
    stageTag: 'Chặng 2 · Tự tin đi làm',
    shortRailLabel: '750',
    scoreLabel: '550 → 750',
    scoreValue: 750,
    leadBold: 'Đọc trước 8 giây.',
    outcomeMuted: 'Làm chủ 4 giọng.',
    tierHint: 'Mốc B1+ / B2 · Đi làm',
    drawer: {
      titleVi: 'Chặng 2 (550 → 750): Nghe 4 Giọng & Hội Thoại Công Sở',
      estimatedWeeks: 'Tuần 7–10 · ~25 phút/ngày',
      summaryVi:
        'Chuyển từ nghe từng câu rời sang xử lý đoạn hội thoại 2–3 người (Part 3), thông báo độc thoại (Part 4) và email ngắn (Part 6). Rèn thói quen quét trước câu hỏi trong 8 giây nghỉ giữa hai đoạn và thích nghi 4 giọng Anh – Mỹ – Úc – Canada.',
      masteryChecks: [
        'Bắt kịp ý chính và biểu đồ cơ bản ở Part 3–4 với cả 4 giọng US/UK/AU/CA',
        'Hoàn thành trọn 16 câu Part 6 trong khoảng 8–10 phút',
        'Giải được bài Reading đơn Part 7 không bị hụt giờ ở nửa đầu',
      ],
      resources: [
        { label: 'Luyện Nghe Part 3 & 4 Có Biểu Đồ', href: '/toeic?tab=practice_parts&part=3', tag: 'Part 3–4' },
        { label: 'Luyện Mạch Văn Part 6', href: '/toeic?tab=practice_parts&part=6', tag: 'Part 6' },
        { label: 'Đọc Sách 47 Chương & Audio 4 Giọng', href: '/toeic/learn?view=encyclopedia', tag: '4 Giọng' },
      ],
    },
  },
  {
    id: 'stage3',
    stepCode: '05',
    stageTag: 'Chặng 3 · Săn điểm cao',
    shortRailLabel: '990',
    scoreLabel: '750 → 990',
    scoreValue: 990,
    leadBold: 'Phá bẫy suy luận.',
    outcomeMuted: 'Về đích trước giờ.',
    tierHint: 'Mốc B2–C1 · 860–990',
    drawer: {
      titleVi: 'Chặng 3 (750 → 990): Tam Giác Hóa Part 7 & Đồng Hồ IIG 75p',
      estimatedWeeks: 'Tuần 11–14 · ~30–45 phút/ngày',
      summaryVi:
        'Tối ưu hóa tốc độ đọc hiểu đoạn kép/đoạn ba (Q176–Q200), chốt cứng mốc đồng hồ 31:00 khi chạm Q176, áp dụng chu trình sửa lỗi Hiro Maeda 3-Try và thi thử Full Test 200 câu sát điều kiện phòng thi thật.',
      masteryChecks: [
        'Chạm câu Q176 khi đồng hồ Reading còn tối thiểu 31:00',
        'Đạt độ chính xác trên 88% ở chuỗi Part 7 đoạn kép và đoạn ba',
        'Duy trì điểm thi thử ổn định sát mục tiêu trong 2 đề Full 200 câu liên tiếp',
      ],
      resources: [
        { label: 'Phòng Thi Thử 200 Câu Chuẩn IIG', href: '/toeic?tab=full_test', tag: 'Full Test' },
        { label: 'Luyện Part 7 Đoạn Kép & Đoạn Ba', href: '/toeic?tab=practice_parts&part=7', tag: 'Part 7' },
        { label: 'Thi Thử Speaking Chuẩn ETS Mới', href: '/toeic/speaking', tag: 'S&W' },
      ],
    },
  },
] as const;

export interface ToeicAccentSample {
  accent: 'US' | 'UK' | 'AU' | 'CA';
  label: string;
  noteVi: string;
  sampleText: string;
}

export const TOEIC_AUDIO_ACCENT_SAMPLES: readonly ToeicAccentSample[] = [
  {
    accent: 'US',
    label: 'US',
    noteVi: 'Mỹ · giọng chuẩn',
    sampleText: 'The quarterly budget meeting has been moved to Thursday morning.',
  },
  {
    accent: 'UK',
    label: 'UK',
    noteVi: 'Anh · rớt âm /r/',
    sampleText: 'The quarterly budget meeting has been moved to Thursday morning.',
  },
  {
    accent: 'AU',
    label: 'AU',
    noteVi: 'Úc · nguyên âm mở',
    sampleText: 'The quarterly budget meeting has been moved to Thursday morning.',
  },
  {
    accent: 'CA',
    label: 'CA',
    noteVi: 'Canada · rõ phụ âm',
    sampleText: 'The quarterly budget meeting has been moved to Thursday morning.',
  },
] as const;

export interface ToeicCefrSummaryRow {
  cefr: string;
  listeningMin: string;
  readingMin: string;
  totalMin: string;
  labelVi: string;
  stageRef: string;
}

/** ETS Tannenbaum & Wylie CEFR mapping thresholds for TOEIC L&R. */
export const TOEIC_CEFR_SUMMARY_ROWS: readonly ToeicCefrSummaryRow[] = [
  {
    cefr: 'A1',
    listeningMin: '60',
    readingMin: '60',
    totalMin: '120',
    labelVi: 'Mới bắt đầu · Cần gốc âm & câu đơn',
    stageRef: 'Chặng 0',
  },
  {
    cefr: 'A2',
    listeningMin: '110',
    readingMin: '115',
    totalMin: '225',
    labelVi: 'Cơ bản · Nghe hiểu giao tiếp ngắn',
    stageRef: 'Chặng 0 → 1',
  },
  {
    cefr: 'B1',
    listeningMin: '275',
    readingMin: '275',
    totalMin: '550',
    labelVi: 'Trung cấp · Đủ chuẩn tốt nghiệp phổ biến',
    stageRef: 'Chặng 1 → 2',
  },
  {
    cefr: 'B2',
    listeningMin: '400',
    readingMin: '385',
    totalMin: '785',
    labelVi: 'Khá · Dùng tốt trong môi trường công sở',
    stageRef: 'Chặng 2 → 3',
  },
  {
    cefr: 'C1',
    listeningMin: '490',
    readingMin: '455',
    totalMin: '945',
    labelVi: 'Thành thạo · Xử lý suy luận tốc độ cao',
    stageRef: 'Chặng 3 (990)',
  },
] as const;

export interface ToeicRoadmapFaqItem {
  q: string;
  a: string;
}

export const TOEIC_ROADMAP_FAQS: readonly ToeicRoadmapFaqItem[] = [
  {
    q: 'Mất gốc hoàn toàn có học theo lộ trình này được không?',
    a: 'Được. Khác với nhiều trang đẩy thẳng vào đề 200 câu, LingoPro đặt Chặng 0 (0 → 350) ở đầu với 44 âm IPA, 29 bài ngữ pháp A0–A2, 100 động từ cốt lõi và 2 bài mở màn G00/L00 giải thích bằng tiếng Việt đời thường.',
  },
  {
    q: 'Tôi chỉ cần thi chuẩn đầu ra Listening & Reading, có phải học Nói & Viết không?',
    a: 'Không. Tại IIG Việt Nam, TOEIC L&R (200 câu, 120 phút) và TOEIC S&W là hai kỳ thi đăng ký, đóng lệ phí tách biệt. Trong lộ trình bạn có thể giữ chế độ "Chỉ L&R" để ẩn toàn bộ nhiệm vụ S&W.',
  },
  {
    q: 'Bài Test đầu vào thích ứng có miễn phí và cần đăng nhập không?',
    a: 'Miễn phí 100% và không bắt buộc đăng nhập. Bài rút ngẫu nhiên ~26 câu từ kho 13.000+ câu ETS sạch (2019–2027) và nền tảng A0–A1, cho phép bỏ qua câu chưa biết và mở toàn bộ đáp án/giải thích ngay sau khi nộp.',
  },
  {
    q: 'Mỗi ngày chỉ có 15–20 phút thì mất bao lâu để tăng 200 điểm?',
    a: 'Tùy xuất phát điểm và độ đều đặn, mỗi chặng trên lộ trình được thiết kế theo nhịp 15–30 phút/ngày trong khoảng 3–4 tuần. Ngày tăng ca bận rộn bạn có thể bật "Khiên 3 Phút" để giữ phản xạ mà không dồn nợ bài.',
  },
  {
    q: 'Các mốc quy đổi CEFR trên bảng có chuẩn ETS không?',
    a: 'Có. Các ngưỡng tối thiểu 225 (A2), 550 (B1), 785 (B2) và 945 (C1) đối chiếu theo báo cáo mapping chính thức của ETS (Tannenbaum & Wylie). Kết quả từ bài test ngắn là khoảng điểm ước lượng tham khảo trước khi thi Full 200 câu.',
  },
  {
    q: 'Nguồn đề luyện trên hệ thống có trùng với bộ đề 2026–2027 ngoài thị trường không?',
    a: 'Các đề ghi năm 2019–2027 là năm phát hành sách đề (cấu trúc thi 200 câu do ETS giữ nguyên từ bản cập nhật 2018/2019). Hệ thống lưu trữ sạch audio/ảnh tự host và cho phép lọc đề chưa làm theo từng Part hoặc từng bộ.',
  },
] as const;
