import type { Metadata } from 'next';
import { ToeicPlacementClient } from '@/components/toeic/placement/ToeicPlacementClient';

export const metadata: Metadata = {
  title: 'Test Đầu Vào TOEIC Thích Ứng (15 Phút · Miễn Phí) | LingoPro',
  description:
    'Bài kiểm tra đầu vào TOEIC thích ứng 2 giai đoạn rút từ kho 13.000+ câu ETS chuẩn (2019–2027) và nền tảng A0–A1. Miễn phí, không cần đăng nhập, trả kết quả CEFR ETS và lộ trình học cá nhân ngay lập tức.',
};

export default function ToeicPlacementPage() {
  return <ToeicPlacementClient />;
}
