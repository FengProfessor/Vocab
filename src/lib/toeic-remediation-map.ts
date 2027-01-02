export interface EncyclopediaChapterRef {
  ch: string;
  shortLabel: string;
  focusVi: string;
  href: string;
}

export const PART_TO_ENCYCLOPEDIA_MAP: Record<number, readonly EncyclopediaChapterRef[]> = {
  1: [
    {
      ch: 'ch15',
      shortLabel: 'Ch15 · Ảnh thật & Bẫy being/been',
      focusVi: 'Phân biệt hành động tiếp diễn (being V-ed) với trạng thái hoàn tất (been V-ed) trên ảnh thật.',
      href: '/toeic/learn?view=encyclopedia&ch=ch15',
    },
  ],
  2: [
    {
      ch: 'ch16',
      shortLabel: 'Ch16 · Part 2 Trực diện 4 giọng',
      focusVi: 'Khóa từ để hỏi đầu câu Wh-/Yes-No và loại bẫy đồng âm US/UK/AU/CA.',
      href: '/toeic/learn?view=encyclopedia&ch=ch16',
    },
    {
      ch: 'ch17',
      shortLabel: 'Ch17 · Trả lời vòng (+159%)',
      focusVi: 'Phá 12 kịch bản bác bỏ tiền đề & trả lời gián tiếp trong đề ETS hiện đại.',
      href: '/toeic/learn?view=encyclopedia&ch=ch17',
    },
  ],
  3: [
    {
      ch: 'ch19',
      shortLabel: 'Ch19 · Nhịp đọc trước 8 giây',
      focusVi: 'Thuật toán quét 3 câu hỏi trong 8 giây nghỉ và bắt điểm chuyển ý hội thoại.',
      href: '/toeic/learn?view=encyclopedia&ch=ch19',
    },
    {
      ch: 'ch20',
      shortLabel: 'Ch20 · Hội thoại 3 người & Hàm ý',
      focusVi: 'Phân vai 3 người nói và từ điển 24 câu cửa miệng hàm ý trích dẫn.',
      href: '/toeic/learn?view=encyclopedia&ch=ch20',
    },
  ],
  4: [
    {
      ch: 'ch21',
      shortLabel: 'Ch21 · Độc thoại & Đổi ý phút chót',
      focusVi: 'Giải phẫu 6 thể loại độc thoại Part 4 và bẫy Verbatim lặp nguyên chữ.',
      href: '/toeic/learn?view=encyclopedia&ch=ch21',
    },
    {
      ch: 'ch22',
      shortLabel: 'Ch22 · Bản vẽ mặt bằng & Biểu đồ',
      focusVi: 'Định vị nhanh sơ đồ mặt bằng, hóa đơn và lịch trình đổi cổng trước khi băng chạy.',
      href: '/toeic/learn?view=encyclopedia&ch=ch22',
    },
  ],
  5: [
    {
      ch: 'ch01',
      shortLabel: 'Ch01 · Gọt giới từ & Từ loại 5s',
      focusVi: 'Nhận diện khung câu và chốt đáp án từ loại không cần dịch cả câu.',
      href: '/toeic/learn?view=encyclopedia&ch=ch01',
    },
    {
      ch: 'g00',
      shortLabel: 'G00 · Gốc câu đơn S–V–O (0–350)',
      focusVi: 'Ôn lại cấu trúc cơ bản Ai – Làm gì – Cái gì trước khi giải Part 5 tốc độ.',
      href: '/toeic/learn?view=classroom&lesson=toeic-grammar-00-svo-foundation',
    },
    {
      ch: 'ch05',
      shortLabel: 'Ch05 · Chia thì & Hòa hợp S–V',
      focusVi: 'Trục thời gian thương mại và bẫy danh từ xen giữa chủ ngữ - động từ.',
      href: '/toeic/learn?view=encyclopedia&ch=ch05',
    },
    {
      ch: 'ch06',
      shortLabel: 'Ch06 · Đảo ngữ & Giả định C1',
      focusVi: 'Cấu trúc Should/Had/Were và động từ giả định nguyên mẫu ăn điểm 900+.',
      href: '/toeic/learn?view=encyclopedia&ch=ch06',
    },
    {
      ch: 'ch29',
      shortLabel: 'Ch29 · Đại từ điển Họ từ A–Z',
      focusVi: '200 chuỗi họ từ và hậu tố đánh lừa tần suất cao nhất Part 5.',
      href: '/toeic/learn?view=encyclopedia&ch=ch29',
    },
  ],
  6: [
    {
      ch: 'ch23',
      shortLabel: 'Ch23 · Mạch văn & 4 mỏ neo chèn câu',
      focusVi: 'Theo dõi trục thì liên câu, trạng từ chuyển mạch và câu điền cả câu trong 8 phút.',
      href: '/toeic/learn?view=encyclopedia&ch=ch23',
    },
  ],
  7: [
    {
      ch: 'ch24',
      shortLabel: 'Ch24–25 · Bài đơn & Chuỗi Chat 5 người',
      focusVi: 'Chiến thuật quét Email/Thông báo, câu chèn [1]–[4] và chuỗi tin nhắn đa người.',
      href: '/toeic/learn?view=encyclopedia&ch=ch24',
    },
    {
      ch: 'ch26',
      shortLabel: 'Ch26–27 · Tam giác hóa Đoạn Kép & Ba',
      focusVi: 'Nối cầu thông tin chéo giữa 2–3 văn bản mà không đọc lại từ đầu.',
      href: '/toeic/learn?view=encyclopedia&ch=ch26',
    },
    {
      ch: 'ch28',
      shortLabel: 'Ch28 · Kỷ luật Đồng hồ 75 Phút',
      focusVi: '5 mốc đồng hồ sống còn (65:00 · 57:00 · 31:00 · 20:00 · 02:00) chống cháy giờ cuối đề.',
      href: '/toeic/learn?view=encyclopedia&ch=ch28',
    },
  ],
};

export function getRemediationChaptersForPart(part: number): readonly EncyclopediaChapterRef[] {
  return PART_TO_ENCYCLOPEDIA_MAP[part] || PART_TO_ENCYCLOPEDIA_MAP[5];
}
