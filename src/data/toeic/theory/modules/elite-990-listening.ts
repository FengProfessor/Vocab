import type { TheoryLesson } from '../types';

/**
 * 5 Chuyên đề Nghe Hiểu Tuyệt Đối 495/495 LC (L06 -> L10)
 * Số hóa từ khung học liệu:
 * - ETS Official Sample Test ST-05 (4-Accent Specification: US, UK, AU, CA)
 * - Tactics for TOEIC Listening and Reading Test (Grant Trew, Oxford / ETS)
 * - Hackers TOEIC Listening 1000 & YBM TOEIC LC 1000 (Post-2021 Indirect Part 2 & Graphic Sets)
 */
export const elite990ListeningLessons: TheoryLesson[] = [
  // =========================================================================
  // LESSON L06: Part 1 Uninhabited Scene Passive Traps & Spatial Verbs
  // =========================================================================
  {
    id: 'toeic-listening-06-part1-uninhabited-passive-traps',
    moduleId: 'listening-tactics',
    slug: 'part1-uninhabited-passive-traps',
    order: 6,
    title: 'Part 1 Cảnh Không Người: Bẫy Bị Động Tiếp Diễn & Động Từ Không Gian C1',
    englishTitle: 'Part 1 Uninhabited Scene Passive Traps & C1 Spatial State Verbs',
    targetPart: 1,
    targetSections: ['listening'],
    difficulty: 'elite_990',
    estimatedMinutes: 18,
    textbookSources: [
      'ETS Official TOEIC Sample Form ST-05 - Part 1 Photograph Specifications',
      'Tactics for TOEIC Listening and Reading Test (Oxford / ETS) - Part 1 State vs. Action',
      'Hackers TOEIC Listening - Uninhabited Scene Elimination Drills',
    ],
    objectives: [
      'Phân biệt dứt điểm âm /ˈbiː.ɪŋ/ (đang bị tác động) và /biːn/ (đã ở trạng thái hoàn tất) trong các bức tranh tĩnh không bóng người.',
      'Nắm vững 12 động từ trạng thái không gian mức 900+ (moored, docked, suspended, mounted, stacked, scattered, cast, overlooking, unattended).',
    ],
    sections: [
      {
        id: 'l06-s1-being-vs-been',
        order: 1,
        title: 'Luật Thép Cảnh Vắng Người: Loại Bỏ Ngay "is/are being + V3"',
        sectionType: 'rules',
        contentMarkdown:
          'Trong 6 bức tranh Part 1, câu số 5 và số 6 thường là **tranh phong cảnh, nhà kho, bến cảng hoặc phòng họp trống không có người**. ETS gài bẫy âm thanh cực hiểm giữa `is/are being + V3` (hành động đang có người thực hiện ngay lúc chụp) và `has/have been + V3` hoặc `is/are + V3` (trạng thái tĩnh đã hoàn tất).',
        formula: {
          pattern: 'Zero Humans in Frame -> Eliminate [is/are BEING + V3] -> Match [is/are + V3 | has/have BEEN + V3 | Spatial Verb]',
          elements: [
            {
              symbol: 'being + V3',
              label: 'Bẫy hành động giả',
              explanation: 'Đòi hỏi con người hoặc cánh tay robot đang thao tác trực tiếp trong khung hình -> GẠCH BỎ khi tranh trống.',
              color: 'amber',
            },
            {
              symbol: 'has been + V3',
              label: 'Trạng thái hoàn tất',
              explanation: 'Đồ vật đã được sắp đặt xong từ trước và đang nằm yên trong ảnh -> ĐÁP ÁN ĐÚNG.',
              color: 'emerald',
            },
            {
              symbol: 'Spatial Verb',
              label: 'Động từ vị trí C1',
              explanation: 'overlooks, casts a shadow, lines the walkway, leads to the terrace.',
              color: 'blue',
            },
          ],
        },
        comparisonTable: {
          title: 'Từ Điển Đối Chiếu Động Từ Trạng Thái Không Gian C1 Trong Part 1',
          headers: ['Cụm động từ C1', 'Trạng thái hình ảnh thực tế', 'Giới từ khóa vị trí', 'Bẫy nghe nhầm / Nghĩa ngược'],
          rows: [
            {
              colValues: ['be moored / docked', 'Tàu thuyền đang neo đậu yên tại bến', 'along a pier / at a dock', 'Nhầm âm moored với moved; ngược với sailing'],
              highlight: true,
              badge: '990 Classic',
            },
            {
              colValues: ['be mounted vs suspended', 'Gắn cố định vào mặt phẳng vs Treo lơ lửng từ trần', 'mounted on wall / suspended from ceiling', 'Đảo ngược điểm tựa tường và trần nhà'],
              highlight: true,
            },
            {
              colValues: ['be stacked / piled up', 'Xếp chồng ngay ngắn theo tầng', 'stacked on pallets / against a wall', 'Ngược nghĩa hoàn toàn với scattered / strewn (rải rác)'],
            },
            {
              colValues: ['shadows are cast', 'Bóng nắng đổ dài xuống mặt đất/sân', 'cast across a walkway / patio', 'Tưởng cast là ném hoặc phân vai diễn viên'],
              badge: 'Bẫy từ đa nghĩa',
            },
            {
              colValues: ['overlook (active!)', 'Ban công/ghế nhìn xuống mặt nước từ trên cao', 'overlooks a bay / body of water', 'Dùng chủ động overlooks, không dùng bị động'],
              highlight: true,
            },
            {
              colValues: ['be left unattended', 'Hành lý, xe đẩy để không có người trông coi', 'unattended near a pillar', 'Khác sắc thái với unoccupied (ghế trống người ngồi)'],
            },
          ],
        },
      },
      {
        id: 'l06-s2-part1-traps',
        order: 2,
        title: 'Bẫy Đánh Tráo Danh Từ Bao Hàm (Hypernym Substitution) & Chi Tiết Ẩn',
        sectionType: 'traps',
        tipBox: {
          title: 'Quy Tắc Quét 3 Vùng Khung Hình Trong 5 Giây Trước Khi Băng Đọc',
          type: 'shortcut',
          content:
            'Trong tranh không có người, đáp án đúng thường KHÔNG gọi tên vật to nhất ở giữa ảnh mà mô tả vật ở rìa ảnh (bóng nắng trên sàn, đèn gắn trần, lan can, biển báo) bằng từ bao hàm (bay -> body of water; boxes -> merchandise).',
          keySignals: [
            'Thấy mặt sông/hồ/vịnh -> Chờ từ khóa "a body of water" hoặc "waterfront".',
            'Thấy đèn/quạt/máy chiếu trên cao -> Phân biệt sẵn "mounted on" (áp sát) và "suspended from" (có dây/thanh treo).',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Nuốt Âm "being" Giữa Danh Từ Số Nhiều Và Phân Từ',
          trapLevel: 'high_distractor',
          trapDescription:
            'Trong giọng Anh hoặc Úc đọc lướt, "Crates are being loaded" nghe rất gần với "Crates are loaded" nếu thí sinh chỉ bắt từ khóa đầu (Crates) và cuối (loaded).',
          distractorExample: {
            prompt: '[Ảnh bến cảng buổi sớm không một bóng người, 5 chiếc thuyền buộc dây sát cầu gỗ]',
            incorrectChoice: '(A) Some boats are being tied to the dock.',
            correctChoice: '(B) Several boats are moored along a wooden pier.',
            whyDistractorFails: 'Dù có boats và dock, chữ "being tied" đòi hỏi phải thấy bàn tay người đang buộc dây ngay trong ảnh.',
          },
          antidote: 'Tập trung 100% thính giác vào nhịp âm tiết giữa động từ to be và V3: hễ có 2 âm tiết /ˈbiː.ɪŋ/ trong cảnh trống người -> gạch thẳng tay!',
        },
        examples: [
          {
            context: 'Empty Conference Room Photo',
            english: 'A projector has been suspended from the ceiling above a conference table.',
            vietnamese: 'Một chiếc máy chiếu đã được treo từ trần nhà ngay phía trên bàn họp.',
            analysis: 'Thì hiện tại hoàn thành bị động "has been suspended" diễn tả trạng thái lắp đặt đã hoàn tất, nối âm nhanh /həz bɪn/.',
            highlights: ['has been suspended', 'from the ceiling'],
          },
          {
            context: 'Hillside Cafe Terrace Photo',
            english: 'An outdoor seating area overlooks a body of water.',
            vietnamese: 'Một khu vực ghế ngồi ngoài trời hướng tầm nhìn từ trên cao xuống vùng mặt nước.',
            analysis: 'Động từ chủ động "overlooks" đi với từ bao hàm "a body of water" (thay cho bay/harbor/lake).',
            highlights: ['overlooks', 'a body of water'],
          },
          {
            context: 'Dusk Train Platform Photo',
            english: 'Long shadows are cast across the empty station platform.',
            vietnamese: 'Những vệt bóng dài đổ ngang qua sân ga xe lửa vắng người.',
            analysis: 'Cấu trúc bị động trạng thái "shadows are cast" (V3 bất quy tắc của cast vẫn là cast) là câu phân hóa 495 LC kinh điển.',
            highlights: ['shadows are cast'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-l06-01',
        order: 1,
        passage: '[Khung hình Part 1: Lối đi dạo ven cảng vắng người lúc bình minh; một hàng xe đạp dựng sát lan can sắt, không có người đi xe.]',
        prompt: 'Nghe 4 nhận định mô tả bức ảnh và chọn phương án chuẩn xác nhất.',
        options: [
          { key: 'A', text: 'Some bicycles have been left unattended by a railing.' },
          { key: 'B', text: 'Bicycles are being lined up along a metal fence.' },
          { key: 'C', text: 'Cyclists are resting near the harbor entrance.' },
          { key: 'D', text: 'A waterfront railing is being repainted.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Khung hình hoàn toàn không có người nên loại ngay (B) và (D) vì chứa "being + V3", loại (C) vì nhắc tới "Cyclists". Cụm "have been left unattended" mô tả đúng trạng thái xe dựng không người trông coi.',
        trapSignal: 'Nghe lướt are being lined up tưởng là are lined up.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-l06-02',
        order: 2,
        passage: '[Khung hình Part 1: Phòng trưng bày nghệ thuật trống người; tranh đóng khung treo đều trên tường gạch, hệ đèn rọi gắn cố định trên trần chiếu xuống.]',
        prompt: 'Chọn câu mô tả khớp hoàn toàn với trạng thái vật thể trong phòng trưng bày.',
        options: [
          { key: 'A', text: 'Artwork is being hung on an exposed brick wall.' },
          { key: 'B', text: 'Light fixtures are mounted on the ceiling.' },
          { key: 'C', text: 'Visitors are admiring the framed prints.' },
          { key: 'D', text: 'Picture frames are stacked on the wooden floor.' },
        ],
        correctAnswer: 'B',
        explanationVi: '(A) bẫy tiếp diễn bị động "is being hung"; (C) bẫy đối tượng người không tồn tại; (D) sai vị trí ("on the floor"). (B) mô tả chính xác trạng thái tĩnh của hệ đèn gắn trên trần.',
        trapSignal: 'Bẫy từ vựng đúng chủ đề Artwork và brick wall ở câu (A) nhưng sai ở chữ being.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-l06-03',
        order: 3,
        passage: '[Khung hình Part 1: Bến bốc hàng nhà kho không bóng công nhân; các kiện hàng bọc nilon xếp chồng gọn gàng trên pallet gỗ cạnh cửa cuốn.]',
        prompt: 'Chọn nhận định mô tả đúng bố cục không gian tại bến bốc hàng.',
        options: [
          { key: 'A', text: 'Boxes are scattered across a loading zone.' },
          { key: 'B', text: 'Workers are wrapping pallets in plastic film.' },
          { key: 'C', text: 'Pallets of merchandise have been stacked near a doorway.' },
          { key: 'D', text: 'A cargo truck is being backed into a bay.' },
        ],
        correctAnswer: 'C',
        explanationVi: '"have been stacked" diễn tả đúng trạng thái hàng hóa đã xếp chồng ngay ngắn trên pallet gần lối ra vào. (A) dùng từ ngược nghĩa "scattered" (vương vãi lộn xộn).',
        trapSignal: 'Nhầm âm đầu giữa scattered (rải rác) và stacked (xếp chồng).',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-l06-04',
        order: 4,
        passage: '[Khung hình Part 1: Sân hiên quán cà phê trên sườn đồi không có khách; bàn ghế kê sẵn hướng thẳng xuống vịnh biển phía dưới, nắng chiều đổ bóng dài.]',
        prompt: 'Chọn nhận định đạt chuẩn 495 LC cho bức ảnh phong cảnh này.',
        options: [
          { key: 'A', text: 'Servers are clearing dishes from the patio tables.' },
          { key: 'B', text: 'Patio umbrellas are being folded beside the chairs.' },
          { key: 'C', text: 'Chairs have been removed from the wooden deck.' },
          { key: 'D', text: 'A terrace seating area overlooks a body of water.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Động từ chủ động "overlooks" kết hợp danh từ khái quát "a body of water" (vịnh biển) mô tả chính xác góc nhìn từ sân hiên trên đồi xuống mặt nước. A, B, C đều sai sự thật hoặc chứa "being".',
        trapSignal: 'Không nhận ra "a body of water" là cách gọi khái quát của bay/sea.',
        timeTargetSeconds: 12,
      },
    ],
    bridgeToPractice: {
      targetPart: 1,
      partName: 'Part 1: Photographs',
      recommendedQuestionCount: 6,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=1&limit=6&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 6 câu Part 1 Chuẩn 495 LC',
    },
  },

  // =========================================================================
  // LESSON L07: Part 2 Ultra-Hard Indirect, Pragmatic & Deflection Responses
  // =========================================================================
  {
    id: 'toeic-listening-07-part2-indirect-pragmatic-deflection',
    moduleId: 'listening-tactics',
    slug: 'part2-indirect-pragmatic-deflection',
    order: 7,
    title: 'Part 2 Thế Hệ Mới: Đáp Án Gián Tiếp, Đùn Đẩy, Hỏi Ngược & Luật Đặt 3 Ngón Tay',
    englishTitle: 'Part 2 Post-2021 Indirect Deflections, Question-Backs & 2-Option Elimination',
    targetPart: 2,
    targetSections: ['listening'],
    difficulty: 'elite_990',
    estimatedMinutes: 22,
    textbookSources: [
      'Hackers TOEIC Listening 1000 - Part 2 Indirect & Deflection Patterns (Q20-Q31)',
      'YBM TOEIC LC 1000 - Tag, Negative & Statement Response Drills',
      'ETS Official Sample Form ST-05 - Question-Response Pragmatics',
    ],
    objectives: [
      'Hóa giải 5 mẫu câu trả lời "vòng vo công sở" chiếm 45% nửa sau Part 2 (Q18–Q31) khiến thí sinh chờ đáp án trực tiếp bị mất phương hướng.',
      'Thực hành thuần thục giao thức Đặt 3 Ngón Tay Loại Trừ (Finger-Tracking Elimination) để đạt 24–25/25 câu Part 2.',
    ],
    sections: [
      {
        id: 'l07-s1-pragmatic-patterns',
        order: 1,
        title: '5 Mẫu Trả Lời Gián Tiếp "Sát Thủ" Trong Đề Thi ETS Hiện Đại',
        sectionType: 'comparison',
        contentMarkdown:
          'Từ sau đợt nâng độ khó đề thi năm 2021, các câu cuối Part 2 (Q18–Q31) hiếm khi trả lời thẳng `"At 3 P.M."` cho câu hỏi `When` hay `"Mr. Kim"` cho câu hỏi `Who`. Thay vào đó, người đáp dùng **ngữ dụng thực tế nơi công sở**: từ chối khéo vì mới đi phép về, chỉ sang phòng ban khác, hoặc hỏi vặn lại. Muốn chạm 495 LC, bạn phải chọn đáp án bằng **phương pháp loại trừ 2 câu sai cứng** thay vì chờ câu khớp khuôn mẫu:',
        formula: {
          pattern: 'Lock First 3 Words of Prompt -> Finger-Track (A)(B)(C) -> Cross Out 2 Hard Traps (Echo/Homophone/Wrong Pronoun/Yes-No on WH) -> Pick Survivor',
          elements: [
            {
              symbol: 'First 3 Words',
              label: 'Khóa từ để hỏi + Thì + Chủ ngữ',
              explanation: 'When will the... / Didn\'t Ms. Cho... / Statement (Câu trần thuật không hỏi!)',
              color: 'blue',
            },
            {
              symbol: '2 Hard Traps',
              label: '2 đáp án bẫy lộ diện',
              explanation: 'Lặp từ gốc, đồng âm (retiring/tired, announced/count), Yes/No cho câu WH, lệch chủ ngữ.',
              color: 'amber',
            },
            {
              symbol: 'Pragmatic Survivor',
              label: 'Đáp án ngữ dụng sống sót',
              explanation: 'Dù nghe lảng tránh ("Check the directory") nhưng hợp logic hội thoại 100%.',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: '5 Khuôn Mẫu Phản Hồi Gián Tiếp Chiếm Lĩnh Phân Khúc 900–990',
          headers: ['Nhóm ngữ dụng', 'Câu đáp mẫu điển hình của ETS', 'Bản chất giao tiếp ẩn sau lời nói', 'Dấu hiệu nhận diện nhanh'],
          rows: [
            {
              colValues: ['Chuyển nguồn (Deflection)', '"Check the staff directory." / "Ask accounting."', 'Tôi không giữ thông tin đó, hãy tra đúng nguồn', 'Đáp lại mọi câu hỏi Who / Where / When / How much'],
              highlight: true,
              badge: 'Tần suất #1',
            },
            {
              colValues: ['Viện cớ trạng thái (Status Excuse)', '"I just got back from leave." / "I wasn\'t briefed."', 'Biến thể thanh lịch của "Tôi không biết"', 'Có chữ just, actually, only just joined'],
              highlight: true,
            },
            {
              colValues: ['Trì hoãn quy trình (Procedural Stall)', '"Let\'s run it by legal first." / "It needs sign-off."', 'Chưa thể chốt Yes/No vì còn vướng khâu phê duyệt', 'Đáp lại câu đề xuất Should we / Why don\'t we / Can we'],
            },
            {
              colValues: ['Hỏi vặn lại (Question-Back)', '"Didn\'t they push it back?" / "Would you like a ride?"', 'Kiểm tra lại tiền đề hoặc mở lời giúp đỡ trực tiếp', 'Đáp câu hỏi bằng một câu hỏi hợp tình huống'],
              highlight: true,
            },
            {
              colValues: ['Phản hồi Câu Trần Thuật (Statement)', '"Right, she\'s been here 20 years." / "I\'ll bring an umbrella."', 'Đồng tình, nêu giải pháp hoặc bình luận hệ quả', 'Câu gốc KHÔNG phải câu hỏi mà là thông báo tin tức'],
              badge: 'Hay gài cuối Part 2',
            },
          ],
        },
      },
      {
        id: 'l07-s2-finger-tracking-traps',
        order: 2,
        title: 'Bẫy Câu Hỏi Phủ Định / Đuôi & Giao Thức Đặt 3 Ngón Tay Không Quên Đáp Án',
        sectionType: 'traps',
        tipBox: {
          title: 'Kỹ Thuật Đặt 3 Ngón Tay Lên Mép Bàn (2-Option Finger Elimination)',
          type: 'shortcut',
          content:
            'Quy chế phòng thi IIG cấm viết nháp lên đề, nên khi nghe tới câu (C) não rất dễ quên câu (A) nói gì. Hãy đặt nhẹ 3 ngón tay trái (Trỏ = A, Giữa = B, Áp út = C) lên mặt bàn: nghe (A) thấy bẫy lặp âm -> co ngón Trỏ lại; nghe (B) hơi lạ nhưng không sai ngữ pháp -> giữ nguyên ngón Giữa; nghe (C) trả lời Yes cho câu hỏi Where -> co ngón Áp út -> Tô ngay (B) trong 1 giây!',
          keySignals: [
            'Câu hỏi phủ định ("Isn\'t the shipment here?" / "Didn\'t you email him?"): Đừng dịch chữ "Không/Có" sang tiếng Việt; hãy xét vế giải thích phía sau ("No, it\'s stuck in customs" = Chưa tới; "Yes, an hour ago" = Gửi rồi).',
            'Lỡ mất tập trung 1 câu Part 2: Tô dứt khoát đáp án còn mở ngón tay trong 1 giây rồi khóa tai đón chữ đầu tiên của câu tiếp theo — tuyệt đối không tiếc nuối làm hỏng dây chuyền 3 câu sau!',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Đồng Âm Liên Tưởng (Phonetic & Associative Echo) Ở Câu Trần Thuật',
          trapLevel: 'high_distractor',
          trapDescription:
            'Với câu phát biểu thông báo (Statement), ETS cài tới 2 phương án nhiễu nhại lại âm tiết của câu gốc (announced -> count; retiring -> tired; quarter -> a quarter coin).',
          distractorExample: {
            prompt: 'When will the external compliance audit begin?',
            incorrectChoice: '(A) A quarter of the budget was saved. / (B) Yes, in the main auditorium.',
            correctChoice: '(C) Actually, I just transferred to this branch yesterday.',
            whyDistractorFails: '(A) bẫy liên tưởng tài chính; (B) dùng Yes/No cho câu hỏi When và nhại âm audit <-> auditorium.',
          },
          antidote: 'Hễ đáp án Part 2 lặp lại nguyên xi danh từ/động từ hoặc âm tiết na ná câu hỏi -> 95% là bẫy, co ngón tay loại ngay!',
        },
        examples: [
          {
            context: 'Indirect Offer Response (ETS Official Pattern)',
            english: 'Q: Are you driving to the client presentation downtown? — A: Oh, would you like a ride?',
            vietnamese: 'Hỏi: Bạn có lái xe tới buổi thuyết trình khách hàng ở trung tâm không? — Đáp: Ồ, bạn có muốn đi nhờ xe không?',
            analysis: 'Hàm ý ngầm khẳng định "Có lái xe" thông qua lời mời đi cùng lịch sự.',
            highlights: ['driving', 'would you like a ride'],
          },
          {
            context: 'Procedural Deflection Response',
            english: 'Q: Can we publish the product specifications on our portal today? — A: Let\'s run the draft by the legal team first.',
            vietnamese: 'Hỏi: Hôm nay chúng ta đăng thông số sản phẩm lên cổng thông tin được chưa? — Đáp: Hãy chuyển bản thảo qua bộ phận pháp chế duyệt trước đã.',
            analysis: 'Không dùng Yes/No mà đưa điều kiện quy trình thực tế (run something by someone = xin ý kiến phê duyệt).',
            highlights: ['run the draft by the legal team'],
          },
          {
            context: 'Negative Question Trap',
            english: 'Q: Didn\'t Ms. Alvarez approve the catering invoice? — A: No, she asked for an itemized receipt first.',
            vietnamese: 'Hỏi: Chẳng phải bà Alvarez đã duyệt hóa đơn tiệc rồi sao? — Đáp: Chưa, bà ấy yêu cầu xuất biên lai chi tiết từng món trước.',
            analysis: 'Trong tiếng Anh, chưa duyệt = No (bất kể câu hỏi khẳng định hay phủ định).',
            highlights: ['Didn\'t', 'No, she asked for'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-l07-01',
        order: 1,
        passage: 'Audio Transcript — Speaker 1 (W-Br): "Who is leading the cybersecurity orientation for new hires tomorrow?"',
        prompt: 'Chọn phương án phản hồi đúng chuẩn ngữ dụng công sở 990.',
        options: [
          { key: 'A', text: 'Yes, the orientation room is on the third floor.' },
          { key: 'B', text: 'Check the training schedule posted on the intranet.' },
          { key: 'C', text: 'To hire two additional network engineers.' },
          { key: 'D', text: 'Security badges were issued last week.' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Câu hỏi "Who" (Ai phụ trách). (A) sai vì trả lời Yes cho câu WH và lặp từ orientation; (C) lặp từ hire trả lời cho mục đích; (D) lặp từ security. (B) là mẫu chuyển nguồn kinh điển: chỉ người hỏi tra lịch đào tạo trên mạng nội bộ.',
        trapSignal: 'Chờ tên riêng chỉ người nên ngập ngừng trước câu trả lời chỉ nguồn tra cứu (B).',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-l07-02',
        order: 2,
        passage: 'Audio Transcript — Speaker 1 (M-Am): "Why hasn\'t the shipment from Busan cleared customs yet?"',
        prompt: 'Chọn câu trả lời gián tiếp chính xác nhất.',
        options: [
          { key: 'A', text: 'I\'ve been out at a trade fair all week.' },
          { key: 'B', text: 'Yes, custom furniture takes longer to build.' },
          { key: 'C', text: 'At the harbor warehouse tomorrow morning.' },
          { key: 'D', text: 'Twelve shipping containers in total.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Mẫu viện cớ trạng thái ("Cả tuần nay tôi đi công tác hội chợ thương mại ở ngoài" = nên tôi không nắm được lý do). (B) bẫy Yes + đánh tráo từ đồng âm/đa nghĩa customs (hải quan) thành custom furniture; (C) trả lời Where/When; (D) trả lời How many.',
        trapSignal: 'Đợi chữ Because ở câu hỏi Why nên bỏ lỡ câu viện cớ vắng mặt (A).',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-l07-03',
        order: 3,
        passage: 'Audio Transcript — Speaker 1 (W-Am): "The revised floor plan gives our design team much more natural light."',
        prompt: 'Chọn phản hồi tự nhiên nhất cho câu phát biểu trần thuật (Statement).',
        options: [
          { key: 'A', text: 'It\'s very light to carry upstairs.' },
          { key: 'B', text: 'On the fourth floor next to accounting.' },
          { key: 'C', text: 'Definitely—moving near the courtyard windows was a smart call.' },
          { key: 'D', text: 'No, I haven\'t planned my vacation yet.' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Câu gốc là lời nhận xét tích cực về mặt bằng mới nhiều ánh sáng tự nhiên. (C) tán đồng và cụ thể hóa bằng chi tiết chuyển ra gần cửa sổ sân trong ("a smart call" = một quyết định sáng suốt). (A) bẫy đa nghĩa light (nhẹ), (B) lặp floor, (D) nhại âm plan.',
        trapSignal: 'Bẫy lặp từ light (ánh sáng vs nhẹ cân) và floor/plan.',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-l07-04',
        order: 4,
        passage: 'Audio Transcript — Speaker 1 (M-Au): "Shouldn\'t we order replacement toner cartridges before the quarterly report print run?"',
        prompt: 'Chọn câu phản hồi đúng cho câu hỏi phủ định đề xuất.',
        options: [
          { key: 'A', text: 'A quarter past two in the afternoon.' },
          { key: 'B', text: 'The report was printed in full color.' },
          { key: 'C', text: 'Yes, I\'d like to order the seafood pasta.' },
          { key: 'D', text: 'Maya stocked a whole cabinet of spares on Monday.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Người nói đề xuất đặt thêm mực in trước đợt in báo cáo quý. (D) hóa giải nhu cầu một cách tự nhiên: "Thứ Hai vừa rồi Maya đã nhập đầy cả tủ mực dự phòng rồi" (= không cần đặt thêm nữa). A, B, C đều nhại âm quarterly / report / order.',
        trapSignal: 'Bẫy 3 từ lặp âm liên tiếp ở A, B, C.',
        timeTargetSeconds: 10,
      },
    ],
    bridgeToPractice: {
      targetPart: 2,
      partName: 'Part 2: Question - Response',
      recommendedQuestionCount: 25,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=2&limit=25&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 25 câu Part 2 Phản Xạ Gián Tiếp',
    },
  },

  // =========================================================================
  // LESSON L08: Part 3 Three-Speaker Turn-Taking & Implied Meaning Idioms
  // =========================================================================
  {
    id: 'toeic-listening-08-part3-three-speaker-implied-intent',
    moduleId: 'listening-tactics',
    slug: 'part3-three-speaker-implied-intent',
    order: 8,
    title: 'Part 3 Hội Thoại 3 Người & Giải Mã 20 Câu Hỏi Ngụ Ý ("Imply When Saying")',
    englishTitle: 'Part 3 Three-Speaker Conversations & Pragmatic Idiom Implications',
    targetPart: 3,
    targetSections: ['listening'],
    difficulty: 'elite_990',
    estimatedMinutes: 22,
    textbookSources: [
      'ETS Official Guide to the TOEIC Test - 3-Speaker & Speaker-Intent Items',
      'EnglishTestStore 3500 Advanced Business Dialogues - Corporate Idioms',
      'Hackers TOEIC Listening 1000 - Implied Meaning Paraphrase Drills',
    ],
    objectives: [
      'Phân biệt vai trò và quyết định của từng nhân vật trong đoạn hội thoại 3 người (2 nam 1 nữ hoặc 2 nữ 1 nam) thông qua câu xưng tên mở lời.',
      'Giải mã tức thì 20 thành ngữ đàm thoại công sở ETS hay trích dẫn trong ngoặc kép ở câu hỏi "What does the woman imply when she says...".',
    ],
    sections: [
      {
        id: 'l08-s1-implied-idioms',
        order: 1,
        title: 'Từ Điển 16 Thành Ngữ Ngụ Ý Tần Suất Cao Nhất Trong Câu Hỏi Ngoặc Kép',
        sectionType: 'comparison',
        contentMarkdown:
          'Trong câu hỏi trích dẫn lời thoại (`What does the man mean/imply when he says, "..."?`), **đáp án đúng KHÔNG BAO GIỜ giải thích nghĩa đen của câu trích dẫn**, mà phản ánh **mục đích hành động** của câu đó đối với đề xuất ngay trước nó (từ chối khéo, nghi ngờ tính khả thi, đồng ý hoàn toàn, hoặc báo hết chỗ):',
        formula: {
          pattern: 'Pre-Read Quoted Phrase Before Audio -> Listen to Preceding Turn (Proposal/Question) -> Map Idiom to Action Polarity (Approve / Reject / Doubt / Defer)',
          elements: [
            {
              symbol: 'Preceding Turn',
              label: 'Lời thoại liền trước',
              explanation: 'Chìa khóa nằm ở câu người kia vừa hỏi ngay trước câu trong ngoặc kép!',
              color: 'blue',
            },
            {
              symbol: 'Quoted Idiom',
              label: 'Câu trích dẫn ngắn',
              explanation: '"My hands are tied", "We\'re booked solid", "I wouldn\'t rule that out"...',
              color: 'purple',
            },
            {
              symbol: 'Action Polarity',
              label: 'Cực hành động',
              explanation: 'Đồng ý (Approve) | Từ chối bất khả kháng (Unable) | Hoài nghi (Doubtful) | Để xem tình hình (Flexible).',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Quy Đổi Câu Thoại Ngoặc Kép Sang Đáp Án ETS Chuẩn',
          headers: ['Lời thoại trích dẫn trong băng', 'Hàm ý thật sự nơi công sở', 'Cách paraphrase trong đáp án đúng ETS', 'Bẫy dịch nghĩa đen'],
          rows: [
            {
              colValues: ['"We\'re booked solid." / "My plate is full."', 'Lịch kín hoàn toàn / Quá tải việc', 'She cannot take on an additional appointment/task.', 'Chọn đáp án có chữ book hoặc restaurant plate'],
              highlight: true,
              badge: 'Top #1 ETS',
            },
            {
              colValues: ['"My hands are tied."', 'Bị trói buộc bởi quy định cấp trên', 'He does not have the authority to make an exception.', 'Tưởng liên quan đến tai nạn hoặc đóng gói'],
              highlight: true,
            },
            {
              colValues: ['"That\'s easier said than done."', 'Nói dễ hơn làm (rất khó thực hiện)', 'She doubts a plan can be accomplished easily.', 'Tưởng cô ấy khen kế hoạch đơn giản'],
              highlight: true,
            },
            {
              colValues: ['"I wouldn\'t rule that out."', 'Tôi không loại trừ khả năng đó (= Có thể đấy!)', 'He thinks an option is worth considering / possible.', 'Nghe chữ wouldn\'t tưởng là từ chối'],
              badge: 'Phủ định kép 990',
            },
            {
              colValues: ['"You read my mind." / "Tell me about it!"', 'Bạn nghĩ y hệt tôi / Tôi hoàn toàn thấm thía điều đó!', 'She strongly agrees with the speaker\'s point.', 'Tưởng yêu cầu người kia kể thêm thông tin ("Tell me")'],
              highlight: true,
            },
            {
              colValues: ['"Let\'s play it by ear." / "It\'s up in the air."', 'Tùy cơ ứng biến / Chưa chốt cố định', 'A final decision has not been made yet.', 'Chọn đáp án về âm nhạc hoặc chuyến bay'],
            },
          ],
        },
      },
      {
        id: 'l08-s2-three-speaker-tracking',
        order: 2,
        title: 'Chiến Thuật Bắt Tên & Vai Trò Trong Hội Thoại 3 Người (2 Giọng Cùng Giới)',
        sectionType: 'traps',
        tipBox: {
          title: 'Bắt Cụm Gọi Tên Trực Tiếp ("What do you think, Hiroshi?") Để Phân Biệt 2 Giọng Nam',
          type: 'tip',
          content:
            'Trong 2–3 đoạn hội thoại 3 người của Part 3, sẽ có 2 người cùng giới tính (thường 1 giọng Mỹ và 1 giọng Anh/Úc). ETS luôn gài tên riêng hoặc chức danh ngay lượt chuyển lời ("Let\'s ask Elena from Logistics—Elena, can your warehouse fit fifty pallets?"). Hãy nhìn trước câu hỏi xem nó hỏi về ai (e.g. What does Elena offer to do?) để khóa chặt lượt nói ngay sau khi tên Elena vang lên!',
          keySignals: [
            'Lượt nói ngay sau câu gọi tên ("..., Marcus?") 100% là của nhân vật Marcus.',
            'Với câu trích dẫn "Tell me about it!" (nhấn giọng cảm thán) -> Luôn là ĐỒNG TÌNH mạnh mẽ, tuyệt đối không phải yêu cầu giải thích!',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Gán Nhầm Hành Động Của Người Nói Số 1 Sang Người Nói Số 3',
          trapLevel: 'high_distractor',
          trapDescription:
            'Trong hội thoại 3 người, Người Nam 1 đề xuất thuê thêm xe tải, nhưng Người Nam 2 bác bỏ vì vượt ngân sách và đề nghị dời lịch giao hàng. Các phương án nhiễu lấy đúng hành động của Nam 1 gán cho Nam 2.',
          distractorExample: {
            prompt: 'Woman: "The booth fee just went up by twenty percent." — Man: "Tell me about it! Our travel budget is already stretched thin." -> What does the man mean when he says, "Tell me about it"?',
            incorrectChoice: '(A) He wants the woman to send him the fee breakdown.',
            correctChoice: '(C) He agrees that exhibition expenses are becoming burdensome.',
            whyDistractorFails: '(A) dịch nghĩa đen từng chữ "Hãy kể cho tôi nghe về nó", bỏ qua ngữ điệu cảm thán đồng cảm.',
          },
          antidote: 'Luôn nối câu trong ngoặc kép với CÂU NGAY SAU NÓ của chính người nói đó ("Our travel budget is already stretched thin") để xác thực 100% thái độ!',
        },
        examples: [
          {
            context: '3-Speaker Product Launch Triage',
            english: 'Director: "Can we push the app release to Friday?" — Lead Dev: "That\'s easier said than done; payment gateway testing takes forty-eight hours."',
            vietnamese: 'Giám đốc: "Ta đẩy lịch ra mắt ứng dụng lên thứ Sáu được không?" — Trưởng nhóm Dev: "Nói thì dễ hơn làm đấy ạ; riêng kiểm thử cổng thanh toán đã mất 48 tiếng rồi."',
            analysis: 'Câu giải thích ngay phía sau chứng minh hàm ý của "That\'s easier said than done" là nghi ngờ tính khả thi của mốc thứ Sáu.',
            highlights: ['easier said than done'],
          },
          {
            context: 'Double-Negative Approval',
            english: 'Analyst: "Could the drop in foot traffic be tied to the subway construction?" — Manager: "I wouldn\'t rule that out—let\'s survey walk-in shoppers."',
            vietnamese: 'Chuyên viên: "Liệu lượng khách ghé giảm có liên quan tới công trình tàu điện ngầm không?" — Quản lý: "Tôi không loại trừ khả năng đó đâu—hãy khảo sát khách vãng lai xem."',
            analysis: 'Phủ định kép wouldn\'t + rule out (loại trừ) = Khẳng định giả thuyết đó hoàn toàn có khả năng đúng.',
            highlights: ['wouldn\'t rule that out'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-l08-01',
        order: 1,
        passage: 'Transcript — Man 1: "We need someone to inspect the Bekasi textile mill this Thursday. Priya, are you free?" | Woman: "I\'m hosting the investor roadshow in Singapore all week." | Man 1: "What about you, Kenji?" | Man 2: "My calendar is clear after Wednesday noon—I can catch the morning flight."',
        prompt: 'Who will travel to the Bekasi textile mill on Thursday?',
        options: [
          { key: 'A', text: 'Kenji' },
          { key: 'B', text: 'Priya' },
          { key: 'C', text: 'The Singapore investors' },
          { key: 'D', text: 'The mill supervisor' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Trong hội thoại 3 người, Priya từ chối gián tiếp vì bận dẫn chương trình roadshow tại Singapore cả tuần. Khi Man 1 hỏi "What about you, Kenji?", Man 2 (Kenji) xác nhận trống lịch sau trưa thứ Tư và sẽ bắt chuyến bay sáng thứ Năm.',
        trapSignal: 'Nghe tên Priya gắn ngay sau câu hỏi đầu tiên nên vội khoanh Priya trước khi nghe cô ấy từ chối.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-l08-02',
        order: 2,
        passage: 'Transcript — Woman: "Could you waive the rush-delivery surcharge since we ordered two hundred units?" | Man: "I wish I could, Ms. बेल, but my hands are tied—shipping rates are locked automatically by our regional carrier contract. What I can do is include complimentary protective cases."',
        prompt: 'What does the man imply when he says, "my hands are tied"?',
        options: [
          { key: 'A', text: 'He is currently carrying heavy shipping boxes.' },
          { key: 'B', text: 'He lacks the authority to remove the delivery surcharge.' },
          { key: 'C', text: 'The carrier contract has already expired.' },
          { key: 'D', text: 'Protective cases are out of stock.' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Thành ngữ "my hands are tied" đi kèm giải thích "phí vận chuyển bị khóa tự động theo hợp đồng hãng vận tải" hàm ý anh ấy không có thẩm quyền miễn khoản phụ phí giao gấp, nên bù đắp bằng vỏ bảo vệ miễn phí.',
        trapSignal: 'Dịch nghĩa đen chữ hands tied sang thao tác đóng gói hàng hóa.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-l08-03',
        order: 3,
        passage: 'Transcript — Man: "Do you think headquarters might merge our two suburban branches next fiscal year?" | Woman: "I wouldn\'t rule that out. Their leases both expire in October, and online transactions jumped forty percent."',
        prompt: 'What does the woman mean when she says, "I wouldn\'t rule that out"?',
        options: [
          { key: 'A', text: 'She opposes merging the two branches.' },
          { key: 'B', text: 'She does not know when the leases expire.' },
          { key: 'C', text: 'She believes a branch merger is a realistic possibility.' },
          { key: 'D', text: 'She has already written the new branch rules.' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Phủ định kép "wouldn\'t rule that out" (không loại trừ khả năng đó) + hai bằng chứng củng cố phía sau chứng tỏ người phụ nữ đánh giá việc sáp nhập hai chi nhánh là hoàn toàn có khả năng xảy ra.',
        trapSignal: 'Bẫy chữ wouldn\'t (tưởng là phản đối ở A) và chữ rule (tưởng là quy tắc ở D).',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-l08-04',
        order: 4,
        passage: 'Transcript — Woman: "Finding qualified bilingual machinists this quarter has been exhausting." | Man: "Tell me about it! We\'ve had three openings posted since March and barely received five applications."',
        prompt: 'What does the man mean when he says, "Tell me about it"?',
        options: [
          { key: 'A', text: 'He wants the woman to forward him the job description.' },
          { key: 'B', text: 'He was unaware that the company was hiring machinists.' },
          { key: 'C', text: 'He disagrees with the woman\'s recruiting strategy.' },
          { key: 'D', text: 'He shares the woman\'s frustration with recruiting.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Câu cảm thán "Tell me about it!" trong hội thoại công sở mang nghĩa "Tôi cũng đang nếm trải y hệt chuyện đó đây!" (hoàn toàn đồng cảm với sự vất vả tuyển dụng), được chứng minh bởi câu than phiền treo 3 vị trí từ tháng Ba mà chỉ có 5 hồ sơ.',
        trapSignal: 'Dịch chữ Tell me thành yêu cầu cung cấp thông tin ở phương án (A).',
        timeTargetSeconds: 15,
      },
    ],
    bridgeToPractice: {
      targetPart: 3,
      partName: 'Part 3: Short Conversations',
      recommendedQuestionCount: 15,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=3&limit=15&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 15 câu Part 3 Hội Thoại & Ngụ Ý',
    },
  },

  // =========================================================================
  // LESSON L09: Part 3 & 4 Visual Graphic Exception Triangulation
  // =========================================================================
  {
    id: 'toeic-listening-09-graphic-exception-triangulation',
    moduleId: 'listening-tactics',
    slug: 'graphic-exception-triangulation',
    order: 9,
    title: 'Part 3 & 4 Tam Giác Hóa Biểu Đồ: Bắt Từ Khóa Bẻ Lái & Quy Chiếu Cột Ẩn',
    englishTitle: 'Part 3 & 4 Visual Graphic Triangulation & Spoken Exception Pivots',
    targetPart: 4,
    targetSections: ['listening'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'ETS Official Sample Form ST-05 - Q43 & Q82 Visual Graphic Clusters',
      'IIBC Official TOEIC Problem Books - Part 3/4 Table & Floor-Plan Items',
      'YBM TOEIC LC 1000 - Graphic Distractor Elimination Tactics',
    ],
    objectives: [
      'Nắm vững quy luật bất biến của 5 câu biểu đồ (3 câu cuối Part 3 + 2 câu cuối Part 4): Nếu đáp án là Mã Phòng / Tên Gói thì băng sẽ đọc Giờ / Giá tiền ở cột đối diện!',
      'Đón lõng từ khóa bẻ lái (however, actually, instead, sold out, revised, budget cap) để không sập bẫy con số đầu tiên được đọc lên.',
    ],
    sections: [
      {
        id: 'l09-s1-column-cross-mapping',
        order: 1,
        title: 'Quy Luật Cột Đối Diện (Opposite-Column Rule) Trong Câu Hỏi Biểu Đồ',
        sectionType: 'rules',
        contentMarkdown:
          'Trong toàn bộ đề thi TOEIC chuẩn ETS (5 câu `Look at the graphic`), **băng ghi âm KHÔNG BAO GIỜ đọc trực tiếp chữ nằm trong 4 phương án A/B/C/D**. Nếu 4 phương án A/B/C/D là **Cột 1 (Tên Phòng Họp: Room A, B, C, D)**, thì người nói trong băng sẽ đọc dữ liệu ở **Cột 2 hoặc Cột 3 (Sức chứa, Thiết bị hoặc Khung giờ)** kèm một cú bẻ lái phút chót!',
        formula: {
          pattern: 'Step 1: Check What Column Options A-D Belong To -> Step 2: Watch the OTHER Column While Listening -> Step 3: Wait for Pivot Word (However/Actually/Instead)',
          elements: [
            {
              symbol: 'Options Column',
              label: 'Cột chứa đáp án A-D',
              explanation: 'Ví dụ: Tên 4 nhà cung cấp / 4 chuyến tàu -> Băng sẽ KHÔNG đọc tên nhà cung cấp đúng!',
              color: 'purple',
            },
            {
              symbol: 'Audio Trigger Column',
              label: 'Cột băng sẽ đọc',
              explanation: 'Giá tiền, Ngày giao, Sức chứa, Hướng bản đồ (North/Opposite elevator).',
              color: 'blue',
            },
            {
              symbol: 'Pivot Override',
              label: 'Cú bẻ lái quyết định',
              explanation: 'Dòng đầu tiên được nhắc ("The $400 monitor looks great...") 99% là BẪY; câu sau "However, our cap is $350" mới chốt đáp án!',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: '4 Dạng Biểu Đồ ETS & Kịch Bản Gài Bẫy Phút Chót',
          headers: ['Loại hình đồ họa', '4 Đáp án A-D là gì?', 'Băng ghi âm thực chất đọc gì?', 'Cú bẻ lái kinh điển'],
          rows: [
            {
              colValues: ['Bảng giá / Danh mục đặt hàng', 'Mã sản phẩm (Model X1..X4)', 'Ngân sách tối đa ($350) hoặc thông số kích thước (27-inch)', '"Model X3 fits best, oh wait—shipping puts it over our $350 limit, so take the 24-inch one."'],
              highlight: true,
              badge: 'ETS ST-05 Pattern',
            },
            {
              colValues: ['Lịch trình hội thảo / Chuyến tàu', 'Khung giờ hoặc Tên diễn giả', 'Việc đổi chỗ 2 phiên do diễn giả kẹt chuyến bay', '"Dr. Patel\'s flight is delayed, so she\'ll swap slots with the 2:00 P.M. panel."'],
              highlight: true,
            },
            {
              colValues: ['Sơ đồ mặt bằng (Floor Plan)', 'Booth 1, Booth 2, Booth 3, Booth 4', 'Mốc định vị cố định (across from the café, next to registration)', '"The corner booth by the café was taken, so we got the one directly opposite the main stairs."'],
            },
            {
              colValues: ['Biểu đồ tròn / Cột doanh số', '4 Danh mục / Khu vực', 'Con số phần trăm nhỏ nhất/lớn thứ nhì hoặc hạng mục bị sụt giảm', '"Everyone expected North America to dip, yet our smallest segment—12%—actually grew fastest."'],
              badge: 'Part 4 Report',
            },
          ],
        },
      },
      {
        id: 'l09-s2-graphic-traps',
        order: 2,
        title: 'Thao Tác 8 Giây Trước Khi Băng Chạy Cho Cụm Có Biểu Đồ',
        sectionType: 'traps',
        tipBox: {
          title: 'Chỉ Quét Cột Đối Diện — Tuyệt Đối Không Đọc Hết Mọi Ô Trong Bảng!',
          type: 'shortcut',
          content:
            'Bạn chỉ có 8 giây nghỉ giữa hai đoạn băng để đọc cả 3 câu hỏi VÀ nhìn biểu đồ. Đừng đọc từng ô chữ! Chỉ làm đúng 2 việc: (1) Nhìn 4 đáp án của câu Graphic xem nó thuộc cột nào, và (2) Đặt mắt sẵn vào cột điều kiện bên cạnh (Giá, Giờ, hoặc Mốc cửa ra vào trên bản đồ).',
          keySignals: [
            'Nghe thấy con số/dòng đầu tiên khớp với bảng -> Kìm tay lại, chờ 3 giây xem có chữ "but / however / actually / unfortunately" không!',
            'Trên sơ đồ mặt bằng (Map): Xác định ngay cửa chính (Entrance), thang máy (Elevator) và hành lang (Hallway) trước khi băng đọc.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Tô Ngay Dòng Đầu Tiên Được Nhắc Tới Trong Băng',
          trapLevel: 'high_distractor',
          trapDescription:
            'Người nói luôn nhắc tới một dòng hấp dẫn trong bảng trước ("I wanted to book the Grand Ballroom for 300 guests..."), rồi lập tức phủ định ("...but maintenance closed it, so we reserved the room holding 220 instead").',
          distractorExample: {
            prompt: '[Bảng phòng họp: Lotus (120 chỗ) | Orchid (220 chỗ) | Bamboo (300 chỗ - Grand) | Pine (80 chỗ)] — Which room did the speaker reserve?',
            incorrectChoice: '(C) Bamboo',
            correctChoice: '(B) Orchid',
            whyDistractorFails: 'Phòng 300 chỗ (Bamboo) được nhắc đầu tiên nhưng bị đóng bảo trì; phòng chốt đặt thật sự là phòng 220 chỗ (Orchid).',
          },
          antidote: 'Không bao giờ tô đáp án câu Graphic trước khi người nói kết thúc trọn câu chứa từ chuyển ý!',
        },
        examples: [
          {
            context: 'Part 4 Conference Announcement Swap',
            english: 'As printed in your program, Keynote B was slated for 1:30 P.M. However, Dr. Lin\'s train is running late, so she will take the 3:15 P.M. slot originally assigned to Workshop D.',
            vietnamese: 'Như in trong tờ chương trình, Bài phát biểu B dự kiến lúc 1:30 chiều. Tuy nhiên tàu của Tiến sĩ Lin đến trễ, nên bà sẽ chuyển sang khung 3:15 chiều vốn xếp cho Hội thảo D.',
            analysis: 'Nếu câu hỏi là "Khung giờ nào bị thay đổi sang Bài phát biểu B?" và 4 đáp án là tên các phiên gốc trên bảng in -> nhìn dòng 3:15 P.M. -> chọn Workshop D.',
            highlights: ['However', '3:15 P.M. slot', 'Workshop D'],
          },
          {
            context: 'Part 3 Budget Cap Order',
            english: 'The Pro-27 monitor has great color accuracy at $420, but departmental policy caps accessory orders at $350 without VP sign-off. Let\'s go with the $310 model.',
            vietnamese: 'Màn hình Pro-27 có độ chuẩn màu tuyệt vời ở mức 420 đô, nhưng quy chế phòng giới hạn đơn phụ kiện ở 350 đô nếu không có chữ ký Phó chủ tịch. Hãy chọn mẫu 310 đô đi.',
            analysis: 'Con số $420 là mồi nhử; con số quyết định là $310 -> dóng ngang từ cột $310 sang cột Mã sản phẩm để chọn đáp án.',
            highlights: ['caps accessory orders at $350', '$310 model'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-l09-01',
        order: 1,
        passage: '[BẢNG CƯỚC VẬN TẢI — Tier A: Express Air ($180, 1 day) | Tier B: Priority Rail ($110, 2 days) | Tier C: Standard Ground ($75, 4 days) | Tier D: Economy Sea ($45, 9 days)] — Transcript (Part 3): Woman: "We need these trade-show banners in Osaka by Friday—that gives us three days." | Man: "Express Air is $180, which puts us over our $130 shipping budget. Fortunately, the two-day option keeps us under budget and still arrives Thursday."',
        prompt: 'Look at the graphic. Which shipping tier will the speakers select?',
        options: [
          { key: 'A', text: 'Tier A' },
          { key: 'B', text: 'Tier B' },
          { key: 'C', text: 'Tier C' },
          { key: 'D', text: 'Tier D' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Tier A ($180) được nhắc trước nhưng vượt trần ngân sách $130; Tier C (4 ngày) không kịp hạn 3 ngày. Người đàn ông chốt "the two-day option" ($110 < $130) -> dóng ngang từ "2 days" sang cột Tên gói ra Tier B.',
        trapSignal: 'Nghe thấy từ khóa Express Air và $180 đầu tiên nên vội khoanh Tier A.',
        timeTargetSeconds: 18,
      },
      {
        id: 'cp-l09-02',
        order: 2,
        passage: '[LỊCH ĐÀO TẠO SÁNG THỨ HAI — 09:00: Workplace Safety (Room 201) | 10:00: Cloud CRM Basics (Room 204) | 11:00: Expense Software (Room 204) | 13:30: Client Ethics (Auditorium)] — Transcript (Part 4): "Good morning, new associates! Everything on your printed agenda remains unchanged except for the session right before lunch—our accounting trainer was called into an audit, so IT will extend the CRM workshop into that eleven o\'clock hour."',
        prompt: 'Look at the graphic. Which session has been postponed?',
        options: [
          { key: 'A', text: 'Workplace Safety' },
          { key: 'B', text: 'Cloud CRM Basics' },
          { key: 'C', text: 'Expense Software' },
          { key: 'D', text: 'Client Ethics' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Băng không đọc tên "Expense Software" mà định vị gián tiếp qua hai mốc: "the session right before lunch" và "that eleven o\'clock hour" (giảng viên kế toán bận kiểm toán). Dóng mốc 11:00 trên bảng ra "Expense Software".',
        trapSignal: 'Nghe thấy chữ CRM workshop được nhắc trực tiếp nên chọn nhầm (B) Cloud CRM Basics.',
        timeTargetSeconds: 18,
      },
      {
        id: 'cp-l09-03',
        order: 3,
        passage: '[SƠ ĐỒ SẢNH TRIỂN LÃM — Entrance ở phía Nam. Ngay bên trái Entrance là Registration. Đối diện Registration qua lối đi chính là Zone 1. Cạnh Bắc sảnh có Coffee Bar; sát bên phải Coffee Bar là Zone 3, đối diện Coffee Bar là Zone 2, góc Đông Nam là Zone 4.] — Transcript (Part 3): Man: "Did we get Zone 1 across from Registration?" | Woman: "That filled up yesterday, and Zone 2 had no power outlets. So I booked the space right next to the Coffee Bar—foot traffic there is fantastic every morning."',
        prompt: 'Look at the graphic. Which zone did the woman reserve?',
        options: [
          { key: 'A', text: 'Zone 1' },
          { key: 'B', text: 'Zone 2' },
          { key: 'C', text: 'Zone 3' },
          { key: 'D', text: 'Zone 4' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Zone 1 và Zone 2 đều được đọc tên trực tiếp nhưng để loại bỏ (hết chỗ và thiếu ổ điện). Vị trí chốt đặt là "right next to the Coffee Bar" -> đối chiếu sơ đồ ra Zone 3.',
        trapSignal: 'Zone 1 và Zone 2 đều vang lên nguyên tên trong băng gây nhiễu thị giác.',
        timeTargetSeconds: 20,
      },
      {
        id: 'cp-l09-04',
        order: 4,
        passage: '[HÓA ĐƠN SỬA CHỮA — Diagnostic Check: $60 | Compressor Valve: $145 | Coolant Flush: $85 | Weekend Labor Surcharge: $90] — Transcript (Part 4 Voicemail): "Hi Mr. Ortiz, I\'m calling about the invoice we e-mailed for your walk-in freezer repair. Since you hold an annual Gold Maintenance plan with us, you shouldn\'t have been billed for the initial inspection—we\'re crediting that sixty-dollar line item back to your card today."',
        prompt: 'Look at the graphic. Which charge will be refunded to Mr. Ortiz?',
        options: [
          { key: 'A', text: 'Weekend Labor Surcharge' },
          { key: 'B', text: 'Compressor Valve' },
          { key: 'C', text: 'Coolant Flush' },
          { key: 'D', text: 'Diagnostic Check' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Người gọi dùng từ đồng nghĩa "the initial inspection" kèm mốc số tiền "$60 line item" sẽ được hoàn lại vào thẻ. Dóng cột $60 trên hóa đơn sang trái ra "Diagnostic Check".',
        trapSignal: 'Không bắt kịp cặp paraphrase initial inspection + $60 <-> Diagnostic Check.',
        timeTargetSeconds: 18,
      },
    ],
    bridgeToPractice: {
      targetPart: 4,
      partName: 'Part 4: Short Talks',
      recommendedQuestionCount: 15,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=4&limit=15&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 15 câu Part 4 Biểu Đồ & Độc Thoại',
    },
  },

  // =========================================================================
  // LESSON L10: Multi-Accent Phonetic Mastery (US, UK, AU, CA)
  // =========================================================================
  {
    id: 'toeic-listening-10-multi-accent-phonetic-mastery',
    moduleId: 'listening-tactics',
    slug: 'multi-accent-phonetic-mastery',
    order: 10,
    title: 'Làm Chủ 4 Giọng Mỹ – Anh – Úc – Canada: Bẫy Biến Âm & Từ Vựng Anh–Úc',
    englishTitle: 'Four-Accent Phonetic Mastery (US, UK, AU, CA) & British Lexical Traps',
    targetPart: 2,
    targetSections: ['listening'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'ETS Official Sample Form ST-05 - W-Am, M-Cn, W-Br, M-Au Speaker Matrix',
      'Tactics for TOEIC Listening and Reading Test - Accent & Connected Speech Units',
      'NamuWiki 400+ to 495 LC Accent Adaptation Guide',
    ],
    objectives: [
      'Không bao giờ nghe nhầm can vs can\'t, fourteen vs forty, hay các từ mất âm /r/ cuối trong giọng Anh (W-Br) và giọng Úc (M-Au).',
      'Thuộc lòng 15 cặp từ vựng công sở Anh/Úc – Mỹ thường dùng để paraphrase trực tiếp giữa băng ghi âm và đáp án in trên giấy.',
    ],
    sections: [
      {
        id: 'l10-s1-phonetic-shifts',
        order: 1,
        title: '4 Hiện Tượng Biến Âm Gây Mất Điểm Nhiều Nhất Ở Mốc 450–495 LC',
        sectionType: 'comparison',
        contentMarkdown:
          'Ở trình độ 400+ LC, giọng Mỹ chuẩn hầu như không còn làm khó bạn. Những câu đánh rơi 495 LC đến từ **giọng Anh (`BrE`) và giọng Úc (`AuE`)** khi kết hợp với tốc độ nối âm tự nhiên:',
        formula: {
          pattern: 'UK/AU Non-Rhotic (Drop final /r/) + Vowel Shift (/ɑː/ in can\'t, /eɪ/->/aɪ/ in AU today) + UK Lexical Pair -> Map to US Printed Option',
          elements: [
            {
              symbol: 'can vs can\'t',
              label: 'Khẳng định vs Phủ định',
              explanation: 'Mỹ: can lướt nhẹ /kən/ (không nhấn), can\'t nhấn mạnh /kænt/ ngắt âm tắc thanh hầu. Anh/Úc: can\'t mở rộng miệng /kɑːnt/!',
              color: 'amber',
            },
            {
              symbol: 'AU Diphthong',
              label: 'Nguyên âm đôi giọng Úc',
              explanation: 'today /təˈdaɪ/, schedule /ˈʃed.juːl/, data /ˈdɑː.tə/, clerk /klɑːk/ (Anh).',
              color: 'purple',
            },
            {
              symbol: 'UK/AU Lexicon',
              label: 'Từ vựng Anh – Úc',
              explanation: 'Băng đọc "fortnight / lorry / post / hire / lift" -> Đáp án giấy in "two weeks / truck / mail / rent / elevator"!',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Quy Đổi Từ Vựng & Phát Âm Anh/Úc (Trong Băng) <-> Mỹ (Trên Đáp Án)',
          headers: ['Từ vang lên trong băng (UK / AU)', 'Cách phát âm đặc trưng', 'Từ tương đương trên đáp án ETS', 'Bẫy nghe nhầm chết người'],
          rows: [
            {
              colValues: ['can\'t (UK / AU)', '/kɑːnt/ (nguyên âm dài, rõ)', 'cannot / unable to', 'Thí sinh quen giọng Mỹ nghe /kɑːnt/ tưởng là "can"!'],
              highlight: true,
              badge: 'Bẫy #1 495 LC',
            },
            {
              colValues: ['schedule / clerk / advertisement (UK)', '/ˈʃed.juːl/ · /klɑːk/ · /ədˈvɜː.tɪs.mənt/', 'timetable · front-desk staff · commercial', 'Nghe /klɑːk/ tưởng là clock (đồng hồ)!'],
              highlight: true,
            },
            {
              colValues: ['fortnight', '/ˈfɔːt.naɪt/ (không rung /r/)', 'two weeks / fourteen days', 'Nghe tưởng là "four nights" (4 đêm)!'],
              highlight: true,
              badge: 'Bẫy số ngày',
            },
            {
              colValues: ['lorry / petrol / motorway', 'Từ vựng giao thông Anh', 'delivery truck / gasoline / highway', 'Không bắt kịp từ lorry trong Part 1 & Part 4'],
            },
            {
              colValues: ['hire / let / cinema / chemist', 'Từ vựng dịch vụ Anh–Úc', 'rent (a car/hall) / lease / movie theater / pharmacy', 'Tưởng hire a coach là tuyển huấn luyện viên (thực ra là thuê xe khách!)'],
              highlight: true,
            },
            {
              colValues: ['ring up / by post / ground floor', 'Giao tiếp văn phòng Anh', 'call by phone / by mail / first floor', 'Nhầm post với bài đăng mạng hoặc cột trụ'],
            },
          ],
        },
      },
      {
        id: 'l10-s2-accent-traps',
        order: 2,
        title: 'Bẫy Nuốt Âm Cuối & Số Đếm -teen vs -ty Trong Thông Báo Part 4',
        sectionType: 'traps',
        tipBox: {
          title: 'Phân Biệt 14 (fourTEEN) vs 40 (FORty) Bằng Trọng Âm Chứ Không Phải Chữ N!',
          type: 'tip',
          content:
            'Trong băng nói nhanh, âm /n/ cuối chữ fourteen rất mờ. Đừng căng tai tìm âm /n/ — hãy nghe TRỌNG ÂM: số hàng chục (FOR-ty, THIR-ty, FIF-ty) nhấn mạnh vần ĐẦU và hạ giọng vần hai (/ˈfɔːr.ɾi/); số mười mấy (four-TEEN, fif-TEEN) ngân dài và nhấn rõ vần HAI (/ˌfɔːrˈtiːn/)!',
          keySignals: [
            'Giọng Anh/Úc đọc /kɑːnt/ mở rộng miệng và nhấn trọng âm vào chính trợ động từ đó -> 100% là PHỦ ĐỊNH (cannot).',
            'Nghe "hire a marquee / hire a coach" trong tổ chức sự kiện -> Nghĩa là THUÊ rạp bạt / THUÊ xe buýt đường dài.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Nghe "/klɑːk/" (Clerk - Giọng Anh) Thành "Clock" & "Fortnight" Thành "Four Nights"',
          trapLevel: 'subtle',
          trapDescription:
            'Khi diễn viên lồng tiếng người Anh đọc "Ask the desk clerk (/klɑːk/)" hoặc "within a fortnight", thí sinh chỉ quen phát âm Mỹ (/klɝːk/) lập tức bị sập bẫy chọn đáp án liên quan đến đồng hồ hoặc khách sạn 4 đêm.',
          distractorExample: {
            prompt: 'Audio (W-Br): "We hired a coach to take delegates to Brighton, and final payment is due in a fortnight."',
            incorrectChoice: '(A) A new athletic trainer was recruited for four nights.',
            correctChoice: '(C) Bus transportation was rented, with payment required in two weeks.',
            whyDistractorFails: 'Trong tiếng Anh-Anh, "hire a coach" = thuê xe khách đường dài (không phải tuyển huấn luyện viên), và "a fortnight" = 14 ngày / 2 tuần (không phải 4 đêm).',
          },
          antidote: 'Nạp cứng bộ đôi Anh-Anh kinh điển: hire a coach = rent a bus; fortnight = two weeks; clerk /klɑːk/ = receptionist.',
        },
        examples: [
          {
            context: 'British Negation Vowel Shift',
            english: 'Speaker (W-Br): "I\'m afraid we can\'t (/kɑːnt/) dispatch the lorry until the customs manifest is stamped."',
            vietnamese: 'Người nói (Giọng Anh): "Tôi e là chúng ta không thể cho xe tải xuất bến cho tới khi tờ khai hải quan được đóng dấu."',
            analysis: 'Cả ngữ cảnh mở đầu "I\'m afraid" lẫn nguyên âm dài được nhấn mạnh /kɑːnt/ xác nhận phủ định; lorry = delivery truck.',
            highlights: ['can\'t (/kɑːnt/)', 'lorry'],
          },
          {
            context: 'Australian Diphthong & Schedule Shift',
            english: 'Speaker (M-Au): "Let\'s double-check the train timetable—the venue hire starts at midday today (/təˈdaɪ/)."',
            vietnamese: 'Người nói (Giọng Úc): "Hãy kiểm tra kỹ lại lịch tàu chạy—thời gian thuê địa điểm bắt đầu vào trưa hôm nay."',
            analysis: 'Từ vựng Anh-Úc: timetable = schedule, venue hire = facility rental, midday = noon.',
            highlights: ['timetable', 'venue hire', 'midday'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-l10-01',
        order: 1,
        passage: 'Audio Transcript — Speaker (W-Br): "We\'ve hired a coach for the site inspection in Bristol, and the deposit must be sent by post within a fortnight."',
        prompt: 'What does the speaker say about the Bristol trip arrangements?',
        options: [
          { key: 'A', text: 'A bus has been rented and the deposit is due in two weeks.' },
          { key: 'B', text: 'An instructor was recruited for a four-night workshop.' },
          { key: 'C', text: 'Delegates must upload their payment receipt to an online forum.' },
          { key: 'D', text: 'Train tickets will be mailed out in four days.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Ba cụm Anh-Anh trong một câu: "hired a coach" = thuê xe buýt/xe khách (bus has been rented); "by post" = qua đường bưu điện; "within a fortnight" = trong vòng 2 tuần (14 ngày). (B) bẫy nghĩa Mỹ của hire/coach và nhại âm fortnight -> four-night.',
        trapSignal: 'Dịch hired a coach thành tuyển huấn luyện viên và fortnight thành 4 đêm.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-l10-02',
        order: 2,
        passage: 'Audio Transcript — Speaker 1 (M-Cn): "Can you authorize the overtime roster now?" | Speaker 2 (W-Br): "I can\'t (/kɑːnt/) sign off on it until the plant director reviews the shift totals."',
        prompt: 'What does the woman mean?',
        options: [
          { key: 'A', text: 'She has already approved the overtime roster.' },
          { key: 'B', text: 'She is able to sign the form right away.' },
          { key: 'C', text: 'She must wait for the director\'s review before approving.' },
          { key: 'D', text: 'The plant director canceled all weekend shifts.' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Trong giọng Anh, "I can\'t" phát âm là /aɪ kɑːnt/ (nhấn mạnh trợ động từ, đi kèm cấu trúc phủ định chờ đợi "until the plant director reviews..."), nghĩa là cô ấy chưa thể ký duyệt cho tới khi giám đốc nhà máy xem qua.',
        trapSignal: 'Nghe /kɑːnt/ không có âm /æ/ kiểu Mỹ nên tưởng là khẳng định "I can" ở câu (B).',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-l10-03',
        order: 3,
        passage: 'Audio Transcript — Speaker (M-Au): "Please leave your completed badge form with the clerk (/klɑːk/) on the ground floor before taking the lift."',
        prompt: 'Where should listeners drop off their forms?',
        options: [
          { key: 'A', text: 'Beneath the lobby wall clock' },
          { key: 'B', text: 'With the receptionist on the first-level entrance floor' },
          { key: 'C', text: 'Inside the upper-floor conference suite' },
          { key: 'D', text: 'With the forklift operator in the warehouse' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Giọng Anh/Úc phát âm "clerk" (nhân viên lễ tân/thư ký quầy) là /klɑːk/; "ground floor" tương đương tầng trệt/tầng 1 lối vào (first-level entrance floor); "lift" = thang máy. (A) bẫy đồng âm clerk /klɑːk/ <-> clock; (D) bẫy chữ lift <-> forklift.',
        trapSignal: 'Bẫy đồng âm Anh-Úc clerk (/klɑːk/) nghe như clock.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-l10-04',
        order: 4,
        passage: 'Audio Transcript — Speaker (W-Am): "Due to brisk pre-orders, we\'re increasing the initial print run from FOR-ty thousand copies to fif-TEEN percent above last year\'s peak—that\'s fifty-seven thousand books."',
        prompt: 'How many copies were originally planned before the increase?',
        options: [
          { key: 'A', text: '14,000' },
          { key: 'B', text: '15,000' },
          { key: 'C', text: '57,000' },
          { key: 'D', text: '40,000' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Câu hỏi hỏi số lượng dự kiến BAN ĐẦU trước khi tăng ("from FOR-ty thousand copies" — nhấn trọng âm vần đầu FOR-ty = 40,000). 57,000 là con số sau khi tăng; 14,000 là bẫy nghe nhầm forty thành fourteen.',
        trapSignal: 'Nhầm FOR-ty (40,000) thành four-TEEN (14,000) hoặc chọn số mới 57,000.',
        timeTargetSeconds: 15,
      },
    ],
    bridgeToPractice: {
      targetPart: 2,
      partName: 'Part 2: Question - Response',
      recommendedQuestionCount: 25,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=2&limit=25&mode=practice&filterMode=unseen',
      ctaText: 'Thực hành ngay 25 câu Nghe Đa Giọng Anh–Mỹ–Úc',
    },
  },
];
