import type { ToeicBusinessDomain } from './toeic-practice-types';

export interface HiroMaedaDiagnosticResult {
  timedScore: number;
  untimedScore: number;
  totalQuestions: number;
  speedDeficit: number;
  knowledgeDeficit: number;
  speedRatioPct: number;
  knowledgeRatioPct: number;
  primaryBottleneck: 'speed' | 'knowledge' | 'balanced_elite';
  prescriptionTitleVi: string;
  prescriptionActionsVi: string[];
}

export function computeHiroMaedaThreeTry(
  totalQuestions: number,
  try1Timed: number,
  try2UntimedNoDict: number
): HiroMaedaDiagnosticResult {
  const total = Math.max(10, Math.min(200, Math.round(totalQuestions || 100)));
  const t1 = Math.max(0, Math.min(total, Math.round(try1Timed)));
  const t2 = Math.max(t1, Math.min(total, Math.round(try2UntimedNoDict)));

  const speedDeficit = Math.max(0, t2 - t1);
  const knowledgeDeficit = Math.max(0, total - t2);
  const speedRatioPct = Math.round((speedDeficit / total) * 100);
  const knowledgeRatioPct = Math.round((knowledgeDeficit / total) * 100);

  if (t1 >= Math.round(total * 0.95)) {
    return {
      timedScore: t1,
      untimedScore: t2,
      totalQuestions: total,
      speedDeficit,
      knowledgeDeficit,
      speedRatioPct,
      knowledgeRatioPct,
      primaryBottleneck: 'balanced_elite',
      prescriptionTitleVi: 'Ngưỡng C1 950–990: Triệt tiêu sai số biên (SEM ±25)',
      prescriptionActionsVi: [
        'Tập trung 100% vào hồ sơ câu sai (filterMode=mistakes) ở các chuyên đề Đảo ngữ/Giả định (G07), Từ đa nghĩa C1 (G09) và Tam giác hóa 3 đoạn văn (R08).',
        'Giữ kỷ luật đồng hồ 75 phút: chốt xong Part 5+6 (46 câu) trong 16–18 phút để dành trọn 57 phút cho 54 câu Part 7.',
      ],
    };
  }

  if (speedDeficit > knowledgeDeficit) {
    return {
      timedScore: t1,
      untimedScore: t2,
      totalQuestions: total,
      speedDeficit,
      knowledgeDeficit,
      speedRatioPct,
      knowledgeRatioPct,
      primaryBottleneck: 'speed',
      prescriptionTitleVi: `Thiếu hụt Tốc độ xử lý WPM (+${speedDeficit} câu giải đúng khi bỏ bấm giờ)`,
      prescriptionActionsVi: [
        `Nền từ vựng/ngữ pháp hiện tại ĐÃ ĐỦ để ăn thêm ${speedDeficit} câu, nhưng tốc độ đọc (<160 WPM) hoặc thói quen dịch ngược làm cháy giờ cuối bài.`,
        'Áp dụng Slash Reading (đọc cụm trái sang phải không quay mắt lại) và ép Part 5 xuống 15–18 giây/câu bằng Ma trận loại trừ từ loại (G01, G12).',
        'Luyện chuyên đề Chuỗi chat (R05–R06) và Bảng biểu (R01) ở chế độ bấm giờ nghiêm ngặt.',
      ],
    };
  }

  return {
    timedScore: t1,
    untimedScore: t2,
    totalQuestions: total,
    speedDeficit,
    knowledgeDeficit,
    speedRatioPct,
    knowledgeRatioPct,
    primaryBottleneck: 'knowledge',
    prescriptionTitleVi: `Thiếu hụt Kiến thức cốt lõi (${knowledgeDeficit} câu vẫn sai dù không giới hạn giờ)`,
    prescriptionActionsVi: [
      `Tạm dừng cày đề Full 200 câu liên tục: dù thêm giờ bạn vẫn vướng ${knowledgeDeficit} câu hổng collocation, cú pháp C1 hoặc bẫy paraphrase.`,
      'Chạy Try 3 (đối chiếu giải thích + nạp cụm ≤7 từ theo 4 tầng 600 → 730 → 860 → 990 của Kin no Phrase).',
      'Bấm "Luyện đúng chuyên đề bài học" ở cuối từng bài G01–G11 và R04/R09 để khóa từng nhóm bẫy trước khi ép tốc độ.',
    ],
  };
}

export interface SlaProtocolStage {
  step: number;
  titleEn: string;
  titleVi: string;
  targetSkill: 'Listening' | 'Reading';
  methodRef: string;
  protocolVi: string;
}

export const JAPANESE_SLA_4_STAGE_LOOP: readonly SlaProtocolStage[] = [
  {
    step: 1,
    titleEn: 'Overlapping (Đồng bộ âm - chữ)',
    titleVi: 'Đọc đồng thanh khớp 100% tốc độ loa gốc khi nhìn transcript',
    targetSkill: 'Listening',
    methodRef: 'Oxford Tactics Natural English · IIBC SLA',
    protocolVi: 'Mở transcript Part 3/4 sau khi làm bài, đọc to đè lên âm thanh gốc ở tốc độ 1.0x để xóa khoảng cách giữa chữ viết và âm nối thực tế.',
  },
  {
    step: 2,
    titleEn: 'Shadowing (Phản xạ âm thanh mù)',
    titleVi: 'Đóng transcript, nhắc lại trễ 0.5 giây theo ngữ điệu 4 giọng',
    targetSkill: 'Listening',
    methodRef: 'Japanese SLA Shadowing · Hackers LC',
    protocolVi: 'Tắt hoàn toàn văn bản, nghe loa Mỹ/Anh/Úc/Canada và lặp lại tức thì như cái bóng để tự động hóa bộ giải mã âm vị dưới ngưỡng 0.3 giây.',
  },
  {
    step: 3,
    titleEn: 'Read-and-Look-Up (Giữ cụm trong trí nhớ ngắn hạn)',
    titleVi: 'Quét 1 mệnh đề (6–9 từ), ngẩng mặt khỏi màn hình và nói lại',
    targetSkill: 'Reading',
    methodRef: 'Hiro Maeda Retention Drill · Longman 6th',
    protocolVi: 'Chống bệnh đọc xong câu dưới quên câu trên ở Triple Passage (Part 7): luyện giữ nguyên khối thông tin (số liệu, điều kiện ngoại lệ) trong Working Memory.',
  },
  {
    step: 4,
    titleEn: 'Linear Slash Reading (Đọc cụm một chiều ≥185 WPM)',
    titleVi: 'Cắt câu theo cụm giới từ/phân từ từ trái sang phải, cấm đọc lùi',
    targetSkill: 'Reading',
    methodRef: 'TEX Kato Deru 1000 · Masao Seki Core Syntax',
    protocolVi: 'Đọc hiểu trực tiếp theo trật tự tiếng Anh [Chủ thể / Hành động / Đối tượng / Điều kiện], tuyệt đối không dịch ngược từ cuối câu lên đầu câu.',
  },
] as const;

export interface FourAccentPhoneticDrill {
  id: string;
  phrase: string;
  usIpa: string;
  ukAuIpa: string;
  acousticTrapVi: string;
  overlappingCueVi: string;
  etsDomain: ToeicBusinessDomain;
}

export const FOUR_ACCENT_SLA_DRILLS: readonly FourAccentPhoneticDrill[] = [
  { id: 'sla-01', phrase: 'check the schedule', usIpa: '/tʃɛk ðə ˈskedʒ.uːl/', ukAuIpa: '/tʃɛk ðə ˈʃedʒ.uːl/', acousticTrapVi: 'Anh/Úc đọc đầu "schedule" là /ʃ/ ("she-jule") thay vì /sk/ như Mỹ.', overlappingCueVi: 'Nhấn rõ CHECK + âm đầu SCHE-dule, lướt nhẹ "the".', etsDomain: 'offices' },
  { id: 'sla-02', phrase: 'new advertisement', usIpa: '/nuː ˌæd.vɝːˈtaɪz.mənt/', ukAuIpa: '/njuː ədˈvɜː.tɪs.mənt/', acousticTrapVi: 'Đổi trọng âm: Mỹ nhấn âm 3 (-TAIZ-), Anh/Úc nhấn âm 2 (-VER-).', overlappingCueVi: 'Gõ nhịp ad-VER-tis-ment khi shadowing loa Anh.', etsDomain: 'general-business' },
  { id: 'sla-03', phrase: 'pick up a brochure', usIpa: '/ˈpɪk.ʌp ə broʊˈʃʊr/', ukAuIpa: '/ˈpɪk.ʌp ə ˈbrəʊ.ʃə/', acousticTrapVi: 'Nối âm "pi-ku-pa" + lệch trọng âm "brochure" (Mỹ âm 2, Anh âm 1 bỏ /r/).', overlappingCueVi: 'Đọc liền "pi-ku-pa BRO-shə" không ngắt hơi.', etsDomain: 'travel' },
  { id: 'sla-04', phrase: 'privacy policy', usIpa: '/ˈpraɪ.və.si ˈpɑː.lə.si/', ukAuIpa: '/ˈprɪv.ə.si ˈpɒl.ə.si/', acousticTrapVi: 'Anh/Úc đọc /ˈprɪv-/ nguyên âm ngắn nghe rất giống "previous".', overlappingCueVi: 'Bắt theo cụm cố định 2 từ "privacy + policy".', etsDomain: 'personnel' },
  { id: 'sla-05', phrase: 'research laboratory', usIpa: '/ˈriː.sɝːtʃ ˈlæb.rə.tɔːr.i/', ukAuIpa: '/rɪˈsɜːtʃ ləˈbɒr.ə.tər.i/', acousticTrapVi: 'Mỹ nhấn âm 1 (LAB-ruh-tor-ee), Anh nhấn âm 2 (luh-BOR-uh-tree).', overlappingCueVi: 'Tập trung nhận diện gốc từ "-bor-at-ry" sau "research".', etsDomain: 'health' },
  { id: 'sla-06', phrase: 'either route works', usIpa: '/ˈiː.ðɚ ruːt wɝːks/', ukAuIpa: '/ˈaɪ.ðə ruːt wɜːks/', acousticTrapVi: 'Anh/Úc đọc /ˈaɪ.ðə/, Mỹ đôi khi đọc "route" thành /raʊt/.', overlappingCueVi: 'Bám cấu trúc lựa chọn "either/neither + N + works".', etsDomain: 'travel' },
  { id: 'sla-07', phrase: 'parking garage', usIpa: '/ˈpɑːr.kɪŋ ɡəˈrɑːʒ/', ukAuIpa: '/ˈpɑː.kɪŋ ˈɡær.ɪdʒ/', acousticTrapVi: 'Anh lược /r/ ở "parking" và đọc "garage" thành /ˈɡær.ɪdʒ/ giống "carriage".', overlappingCueVi: 'Khóa cụm nghĩa "PAR-king GA-ridge" trong Part 1 & 3.', etsDomain: 'corporate-property' },
  { id: 'sla-08', phrase: "I can't make it", usIpa: '/aɪ kænt ˈmeɪk.ɪt/', ukAuIpa: '/aɪ kɑːnt ˈmeɪk.ɪt/', acousticTrapVi: 'Mỹ chặn âm /t/ cuối thành /kænʔ/ rất dễ nghe nhầm thành khẳng định "can".', overlappingCueVi: 'Phân biệt qua độ mở nguyên âm: "can" lướt nhẹ /kən/, "can\'t" giữ căng /kænʔ/ hoặc /kɑːnt/.', etsDomain: 'offices' },
  { id: 'sla-09', phrase: 'quarter to four', usIpa: '/ˈkwɔːr.t̬ɚ tə fɔːr/', ukAuIpa: '/ˈkwɔː.tə tə fɔː/', acousticTrapVi: 'Mỹ flap /t/ thành "kwor-der", Anh/Úc bỏ cả 2 âm /r/ nghe phẳng và nhanh.', overlappingCueVi: 'Nghe hai nguyên âm dài /ɔː/ đối xứng qua âm đệm "tə".', etsDomain: 'dining-out' },
  { id: 'sla-10', phrase: 'put it on hold', usIpa: '/ˈpʊt̬.ɪt̬ ɑːn hoʊld/', ukAuIpa: '/ˈpʊt.ɪt ɒn həʊld/', acousticTrapVi: 'Chuỗi nối + vỗ lưỡi liên hoàn ở giọng Mỹ biến "put it on" thành "pu-di-don".', overlappingCueVi: 'Đọc nối 3 âm đầu như một từ đơn "pu-di-don HOLD".', etsDomain: 'purchasing' },
  { id: 'sla-11', phrase: 'shortage of staff', usIpa: '/ˈʃɔːr.t̬ɪdʒ əv stæf/', ukAuIpa: '/ˈʃɔː.tɪdʒ əv stɑːf/', acousticTrapVi: 'Anh/Úc mở rộng "staff" thành /stɑːf/ và lược /r/ ở "shortage".', overlappingCueVi: 'Nhấn phách ở SHOR-tage và STAFF, rút "of" về /əv/.', etsDomain: 'personnel' },
  { id: 'sla-12', phrase: 'take the lift up', usIpa: '/teɪk ðə lɪft ʌp/', ukAuIpa: '/teɪk ðə ˈlɪf.tʌp/', acousticTrapVi: 'Từ vựng Anh/Úc: "lift" = thang máy (elevator), nối âm /t/ sang "up" thành "lif-tup".', overlappingCueVi: 'Gắn phản xạ đồng nghĩa tức thì: lift = elevator, ground floor = first floor.', etsDomain: 'corporate-property' },
  { id: 'sla-13', phrase: 'lorry at the loading bay', usIpa: '/trʌk æt ðə ˈloʊ.dɪŋ beɪ/', ukAuIpa: '/ˈlɒr.i ət ðə ˈləʊ.dɪŋ beɪ/', acousticTrapVi: 'Tranh Part 1 & hội thoại kho bãi giọng Anh dùng "lorry" thay cho "truck".', overlappingCueVi: 'Khóa cặp từ vựng kho vận UK–US: lorry = truck, petrol = gas.', etsDomain: 'manufacturing' },
  { id: 'sla-14', phrase: 'in a fortnight', usIpa: '/ɪn tuː wiːks/', ukAuIpa: '/ɪn ə ˈfɔːt.naɪt/', acousticTrapVi: 'Bẫy Part 2/3 giọng Anh/Úc: "a fortnight" = đúng 2 tuần (14 ngày), không phải "tonight"!', overlappingCueVi: 'Phân biệt âm đầu /fɔːt-/ với /təˈnaɪt/ để tránh bẫy đồng âm Part 2.', etsDomain: 'general-business' },
  { id: 'sla-15', phrase: 'chemist on High Street', usIpa: '/ˈfɑːr.mə.si ɑːn meɪn striːt/', ukAuIpa: '/ˈkem.ɪst ɒn haɪ striːt/', acousticTrapVi: 'Giọng Anh/Úc dùng "chemist" cho hiệu thuốc (pharmacy/drugstore).', overlappingCueVi: 'Liên kết ngay chemist -> prescription / medicine.', etsDomain: 'health' },
  { id: 'sla-16', phrase: 'send it by post', usIpa: '/send ɪt baɪ meɪl/', ukAuIpa: '/ˈsen.dɪt baɪ pəʊst/', acousticTrapVi: 'Giọng Anh dùng "post / postcode" thay cho "mail / zip code".', overlappingCueVi: 'Nối âm "sen-dit" và ánh xạ post -> mail delivery.', etsDomain: 'offices' },
  { id: 'sla-17', phrase: 'book a return ticket', usIpa: '/bʊk ə ˈraʊnd.trɪp ˈtɪk.ɪt/', ukAuIpa: '/ˈbʊk.ə rɪˈtɜːn ˈtɪk.ɪt/', acousticTrapVi: 'Trong tiếng Anh Anh/Úc, "return ticket" là vé khứ hồi (round-trip), KHÔNG phải hoàn vé!', overlappingCueVi: 'Cảnh giác bẫy Part 3: return ticket = round-trip fare (không phải refund).', etsDomain: 'travel' },
  { id: 'sla-18', phrase: 'waive the delivery fee', usIpa: '/weɪv ðə dɪˈlɪv.ɚ.i fiː/', ukAuIpa: '/weɪv ðə dɪˈlɪv.ər.i fiː/', acousticTrapVi: '"waive" đồng âm 100% với "wave" (vẫy tay), dễ gây nhiễu khi nghe lướt.', overlappingCueVi: 'Nghe cụm tân ngữ phía sau ("fee / requirement / deposit") để khóa nghĩa "miễn trừ".', etsDomain: 'purchasing' },
  { id: 'sla-19', phrase: 'audit the figures', usIpa: '/ˈɔː.dɪt ðə ˈfɪɡ.jɚz/', ukAuIpa: '/ˈɔː.dɪt ðə ˈfɪɡ.əz/', acousticTrapVi: 'Giọng Anh đọc "figures" là /ˈfɪɡ.əz/ (bỏ âm /j/ và /r/), rất khác /ˈfɪɡ.jɚz/ của Mỹ.', overlappingCueVi: 'Luyện nghe cặp "audit + fi-gəz" trong báo cáo ngân sách Part 4.', etsDomain: 'finance-budgeting' },
  { id: 'sla-20', phrase: 'sold out of stalls seats', usIpa: '/soʊld aʊt əv ˈɔːr.kɪ.strə siːts/', ukAuIpa: '/səʊld ˈaʊ.təv stɔːlz siːts/', acousticTrapVi: 'Nhà hát Anh/Úc gọi ghế tầng trệt sát sân khấu là "stalls" thay vì "orchestra seats".', overlappingCueVi: 'Nối âm "sold_ou-təv" + ghi nhớ stalls = ghế tầng dưới nhà hát.', etsDomain: 'entertainment' },
] as const;
