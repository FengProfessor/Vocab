import type { TheoryLesson } from '../types';

/**
 * 5 Chuyên đề Đọc Hiểu Đa Văn Bản & Phá Đảo 495/495 RC (R06 -> R10)
 * Số hóa từ khung học liệu:
 * - ETS Official Guide to the TOEIC Test & IIBC Official Problem Books (New Format)
 * - Hackers TOEIC Reading 1000 Vol. 3 & YBM TOEIC RC 1000
 * - Barron's TOEIC Premium (10th Edition) & Crawled Triple-Passage Micro-Guides
 */
export const elite990ReadingLessons: TheoryLesson[] = [
  // =========================================================================
  // LESSON R06: Multi-Person Text Message / Live Chat Chains & Pragmatics
  // =========================================================================
  {
    id: 'toeic-reading-06-multi-person-chat-pragmatics',
    moduleId: 'reading-mastery',
    slug: 'multi-person-chat-pragmatics',
    order: 6,
    title: 'Part 7 Chuỗi Chat Nhóm 3–4 Người & Giải Mã Hàm Ý Lời Thoại ("Mean When Writing")',
    englishTitle: 'Part 7 Multi-Participant Chat Chains & Pragmatic Intention Decoding',
    targetPart: 7,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'ETS Official Guide to the TOEIC Test - Multi-Participant Text Message Chains',
      'Hackers TOEIC Reading 1000 Vol. 3 - Online Chat Pragmatic Inference Tactics',
      'YBM TOEIC RC 1000 - Conversational Register in Part 7',
    ],
    objectives: [
      'Áp dụng công thức Kẹp Sandwich (1 tin nhắn liền trước + Câu trích dẫn + 1 tin nhắn liền sau) để xử lý chính xác hầu hết câu hỏi hàm ý lời thoại trong 20 giây.',
      'Theo dõi không nhầm lẫn ai đang ở đâu và ai nhận bàn giao việc gì trong nhóm chat 3–4 đồng nghiệp có mốc giờ sát nhau.',
    ],
    sections: [
      {
        id: 'r06-s1-sandwich-bracketing',
        order: 1,
        title: 'Công Thức Kẹp Sandwich 3 Tin Nhắn (Before – Quoted – After)',
        sectionType: 'rules',
        contentMarkdown:
          'Trong Part 7 định dạng mới, đề thi luôn có **2 bài chuỗi tin nhắn điện thoại hoặc chat nội bộ Slack/Teams** (1 bài 2 người và 1 bài nhóm 3–4 người), mỗi bài kèm 1 câu hỏi `"At 10:14 A.M., what does Mr. Diaz most likely mean when he writes, \'...\'?"`. Tuyệt đối không dịch câu trong ngoặc kép một cách tách rời — nghĩa thật của nó bị khóa chặt bởi **tin nhắn kích hoạt liền trước** và **phản ứng xác nhận liền sau**:',
        formula: {
          pattern: '[Msg N-1: Request / Problem] + [Msg N: Quoted Short Reply] + [Msg N+1: Outcome Reaction] -> True Communicative Function',
          elements: [
            {
              symbol: 'Msg N-1 (Trigger)',
              label: 'Tin nhắn kích hoạt',
              explanation: 'Ai đó vừa nhờ vả, báo sự cố hoặc hỏi một lựa chọn A hay B.',
              color: 'blue',
            },
            {
              symbol: 'Msg N (Quote)',
              label: 'Câu ngắn trích dẫn',
              explanation: '"Consider it done", "Good catch", "I\'m tied up", "You beat me to it", "Fair point"...',
              color: 'purple',
            },
            {
              symbol: 'Msg N+1 (Proof)',
              label: 'Phản ứng kiểm chứng',
              explanation: 'Nếu người sau đáp "Thanks for taking care of it!", câu trích dẫn thường mang nghĩa NHẬN VIỆC (vẫn cần kiểm tra xem có ngữ cảnh mỉa mai hay từ chối khéo không).',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: '12 Cụm Chat Công Sở Tần Suất Cao Nhất Trong Part 7 & Cách ETS Paraphrase',
          headers: ['Câu chat trong ngoặc kép', 'Ngữ cảnh kích hoạt', 'Đáp án Paraphrase chuẩn ETS', 'Bẫy nghĩa đen cần tránh'],
          rows: [
            {
              colValues: ['"Good catch." / "Nice spotting that."', 'Đồng nghiệp vừa chỉ ra lỗi sai số liệu/ngày tháng', 'He is grateful that an error was noticed in time.', 'Tưởng liên quan đến bắt bóng hoặc bắt chuyến xe'],
              highlight: true,
              badge: '990 Favorite',
            },
            {
              colValues: ['"You beat me to it."', 'Người trước vừa thông báo đã gửi/làm xong việc X', 'She was just about to perform the same task herself.', 'Tưởng có cuộc thi đấu thắng thua'],
              highlight: true,
            },
            {
              colValues: ['"I\'m tied up until 4:00." / "Swamped today."', 'Đồng nghiệp rủ họp hoặc nhờ xuống sảnh nhận hàng', 'He is too busy to help before 4:00 P.M.', 'Chọn đáp án bị kẹt giao thông hoặc buộc dây'],
            },
            {
              colValues: ['"Consider it done." / "On it."', 'Sếp giao sửa slide hoặc gọi nhà in', 'She will handle the requested task immediately.', 'Tưởng việc đó đã hoàn thành từ hôm qua'],
              highlight: true,
            },
            {
              colValues: ['"That makes two of us."', 'Người trước than chưa nhận được mật khẩu/tài liệu', 'He is experiencing the exact same situation.', 'Chọn đáp án chỉ có đúng 2 nhân viên tham dự'],
              badge: 'Bẫy con số 2',
            },
            {
              colValues: ['"I\'ll loop in Priya." / "Keep me posted."', 'Cần thêm ý kiến bộ phận khác / Chờ cập nhật mới', 'She will add Priya to the discussion / wants updates.', 'Nhầm với gửi bưu phẩm qua bưu điện'],
            },
          ],
        },
      },
      {
        id: 'r06-s2-chat-location-traps',
        order: 2,
        title: 'Bẫy Định Vị Không Gian & Bàn Giao Nhiệm Vụ Trong Nhóm Chat 4 Người',
        sectionType: 'traps',
        tipBox: {
          title: 'Dò Cột Giờ (Timestamp Gap) Để Biết Nhân Vật Đã Di Chuyển Đi Đâu!',
          type: 'shortcut',
          content:
            'Hãy nhìn khoảng cách thời gian giữa hai tin nhắn! Nếu lúc 2:45 Nancy nhắn "I\'m headed to the supply room now" và 12 phút sau (2:57) nhắn "There are no spare projectors here", thì tại thời điểm 2:57 chữ "here" chứng minh Nancy ĐANG Ở TRONG PHÒNG VẬT TƯ (supply room)!',
          keySignals: [
            'Khoảng nghỉ 10–30 phút giữa 2 tin nhắn + đại từ "here" -> Nhân vật đã tới địa điểm vừa nhắc ở tin trước.',
            'Khi A nhờ B làm việc X, B báo kẹt nên C nhắn "I can cover that" -> Người thực sự làm việc X là C (không phải B!).',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Cụm "That makes two of us" Khi Nhóm Chat Có 3–4 Thành Viên',
          trapLevel: 'high_distractor',
          trapDescription:
            'Trong nhóm chat 4 người, Ken than chưa mở được tệp PDF đính kèm và Lisa đáp "That makes two of us". Thí sinh yếu từ vựng thấy chữ "two" liền chọn phương án "Chỉ có 2 người được mời họp".',
          distractorExample: {
            prompt: 'Ken [9:04]: "I still can\'t open the revised budget sheet." — Lisa [9:05]: "That makes two of us." — Omar [9:06]: "Sorry, let me change the sharing permissions now."',
            incorrectChoice: '(A) Only two managers are assigned to the budget.',
            correctChoice: '(C) Lisa is also unable to access the spreadsheet.',
            whyDistractorFails: '"That makes two of us" là thành ngữ đàm thoại nghĩa là "Tôi cũng rơi vào tình trạng giống hệt bạn".',
          },
          antidote: 'Kiểm tra tin nhắn số 3 của Omar ("let me change the sharing permissions") — hành động sửa quyền truy cập xác nhận cả Ken và Lisa đều không mở được file!',
        },
        examples: [
          {
            context: '4-Person Event Setup Slack Thread',
            english: 'Mina [8:12]: "The banner stand states Booth 14, not Booth 40!" — Tariq [8:13]: "Good catch, Mina. Printing Services can reprint the header strip before doors open at ten."',
            vietnamese: 'Mina [8:12]: "Kệ banner ghi Gian 14 chứ không phải Gian 40!" — Tariq [8:13]: "Phát hiện kịp thời lắm Mina. Bên in ấn có thể in lại dải tiêu đề trước giờ mở cửa lúc 10h."',
            analysis: 'Mina phát hiện lỗi in sai số gian hàng -> "Good catch" = Khen ngợi vì phát hiện lỗi kịp lúc.',
            highlights: ['Good catch'],
          },
          {
            context: 'Task Hand-off Chain',
            english: 'hana [14:20]: "I\'m about to e-mail the signed NDA to Apex Corp." — Devon [14:21]: "You beat me to it—I just opened my inbox to send it!"',
            vietnamese: 'Hana [14:20]: "Tôi sắp gửi email bản thỏa thuận bảo mật đã ký cho Apex Corp đây." — Devon [14:21]: "Bạn nhanh tay hơn tôi một bước rồi—tôi vừa mở hộp thư định gửi nó!"',
            analysis: '"You beat me to it" = Người nói cũng vừa định làm đúng hành động đó thì đồng nghiệp đã làm trước.',
            highlights: ['You beat me to it'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-r06-01',
        order: 1,
        passage: 'CHAT THREAD — Elena [11:02]: "Has anyone confirmed the vegetarian meal count with Harbor Catering?" | Marcus [11:03]: "I\'m tied up in the client audit until 1:00." | Sonia [11:04]: "I just hung up with them—twenty-four vegetarian boxes are locked in for noon." | Marcus [11:05]: "Awesome, thanks for staying on top of that, Sonia!"',
        prompt: 'At 11:03, what does Marcus mean when he writes, "I\'m tied up in the client audit"?',
        options: [
          { key: 'A', text: 'He is currently too busy to call the caterer.' },
          { key: 'B', text: 'He disagrees with the audit findings.' },
          { key: 'C', text: 'He already ordered lunch for the auditors.' },
          { key: 'D', text: 'He is stuck in traffic outside the client\'s office.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Đáp án đúng là (A) "He is currently too busy to call the caterer.". Khi Elena hỏi lúc 11:02 đã ai chốt số suất ăn chay với Harbor Catering chưa, Marcus đáp lúc 11:03 "I\'m tied up in the client audit until 1:00" (tôi đang kẹt cứng trong buổi kiểm toán khách hàng tới 1 giờ chiều = không thể gọi giúp được), nên Sonia mới báo cô vừa gọi chốt xong. Loại (B) vì cụm thành ngữ "tied up in the audit" chỉ tình trạng bận rộn không rảnh tay, hoàn toàn không mang nghĩa bất đồng với kết luận kiểm toán; loại (C) vì chính Sonia là người vừa cúp máy chốt 24 hộp cơm chay cho buổi trưa chứ Marcus chưa hề đặt; loại (D) vì nhầm nghĩa thành ngữ "tied up in traffic" (kẹt xe ngoài đường), trong khi văn bản ghi rõ "tied up in the client audit" (bận họp kiểm toán).',
        trapSignal: 'Dịch chữ tied up thành kẹt xe giao thông ở phương án (D).',
        timeTargetSeconds: 20,
      },
      {
        id: 'cp-r06-02',
        order: 2,
        passage: 'CHAT THREAD — Victor [15:10]: "Hold on—page 4 of the press release lists the launch date as July 19, which is a Sunday. Shouldn\'t it be Monday, July 20?" | Claire [15:11]: "Good catch, Victor! Let me pull the file back before PR distributes it to the wire." | Ben [15:12]: "Phew, that was close."',
        prompt: 'At 15:11, what does Claire mean when she writes, "Good catch"?',
        options: [
          { key: 'A', text: 'Victor intercepted a package at the front desk.' },
          { key: 'B', text: 'She appreciates that Victor spotted a date mistake early.' },
          { key: 'C', text: 'The press release has already generated strong media interest.' },
          { key: 'D', text: 'Sunday is a better day to announce the product.' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "She appreciates that Victor spotted a date mistake early.". Lúc 15:10 Victor phát hiện trang 4 thông cáo báo chí ghi ngày ra mắt 19/7 (Chủ nhật) thay vì thứ Hai 20/7; lúc 15:11 Claire khen "Good catch, Victor!" rồi lập tức thu hồi file trước khi bộ phận PR phát lên hãng tin — thể hiện sự cảm kích vì Victor bắt lỗi sai rất kịp thời. Loại (A) vì hiểu "catch" theo nghĩa đen vật lý (đỡ/chặn một kiện hàng ở quầy lễ tân), không liên quan đến việc rà lỗi bản thảo thông cáo báo chí; loại (C) vì Claire khẳng định thông cáo CHƯA được PR phát đi ("before PR distributes it to the wire") nên chưa thể tạo hiệu ứng truyền thông; loại (D) vì ngày Chủ nhật 19/7 là lỗi đánh máy cần rút lại sửa gấp chứ Claire không hề ủng hộ ra mắt sản phẩm vào Chủ nhật.',
        trapSignal: 'Bẫy nghĩa đen của chữ catch (đón/bắt bưu kiện ở A).',
        timeTargetSeconds: 18,
      },
      {
        id: 'cp-r06-03',
        order: 3,
        passage: 'CHAT THREAD — Jin [09:30]: "I\'m heading down to Loading Bay B to check if the Berlin display crates arrived." | Mei [09:32]: "Great, ask Leo to sign the manifest if they\'re intact." | Jin [09:48]: "Bad news—only three of the four crates are here, and Leo says the courier truck already drove off." | Tariq [09:49]: "I\'ll call the freight dispatcher right now with the tracking number."',
        prompt: 'Where most likely is Jin at 09:48?',
        options: [
          { key: 'A', text: 'In Berlin' },
          { key: 'B', text: 'At the freight dispatcher\'s headquarters' },
          { key: 'C', text: 'At Loading Bay B' },
          { key: 'D', text: 'Inside the courier truck' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đáp án đúng là (C) "At Loading Bay B". Đối chiếu chuỗi mốc thời gian và đại từ chỉ định không gian: lúc 09:30 Jin báo đang đi xuống Khu bốc dỡ B ("heading down to Loading Bay B"), và lúc 09:48 Jin nhắn trực tiếp tại hiện trường: "only three of the four crates are HERE, and Leo says..." (chỉ có 3/4 thùng hàng ở ĐÂY và Leo đứng cạnh cho biết xe tải vừa rời đi) -> Jin đang đứng tại Loading Bay B. Loại (A) "In Berlin" vì "Berlin display crates" là các thùng kệ trưng bày gửi TỪ Berlin tới, không phải vị trí hiện tại của Jin; loại (B) "At the freight dispatcher\'s headquarters" vì mãi sau tin nhắn 09:48 nhóm mới liên hệ điều phối vận tải để tra kiện hàng thiếu; loại (D) "Inside the courier truck" vì Jin báo rõ chiếc xe tải giao hàng đã lái đi mất rồi ("the courier truck already drove off").',
        trapSignal: 'Thấy chữ Berlin crates và courier truck ngay trong tin 09:48 nên chọn nhầm A hoặc D.',
        timeTargetSeconds: 22,
      },
      {
        id: 'cp-r06-04',
        order: 4,
        passage: 'CHAT THREAD — Hannah [16:05]: "I was just drafting a reminder to all booth volunteers about tomorrow\'s 7:00 A.M. dress code." | Nora [16:06]: "Oh, I blasted that out to the volunteer mailing list ten minutes ago!" | Hannah [16:07]: "Haha, you beat me to it—one less thing on my checklist."',
        prompt: 'What does Hannah indicate at 16:07?',
        options: [
          { key: 'A', text: 'She needs Nora to proofread her draft.' },
          { key: 'B', text: 'She disagrees with the 7:00 A.M. arrival time.' },
          { key: 'C', text: 'She won a workplace productivity contest.' },
          { key: 'D', text: 'Nora completed a task that Hannah was preparing to do.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Đáp án đúng là (D) "Nora completed a task that Hannah was preparing to do.". Lúc 16:05 Hannah nói cô đang soạn thư nhắc trang phục cho tình nguyện viên thì lúc 16:06 Nora báo đã gửi thư đó cho toàn danh sách cách đây 10 phút; câu "you beat me to it—one less thing on my checklist" của Hannah có nghĩa là "bạn nhanh tay làm trước tôi một bước rồi — tôi bớt được một đầu việc phải làm". Loại (A) vì việc gửi thông báo đã được Nora hoàn tất 10 phút trước nên Hannah không còn cần gửi bản nháp nhờ Nora đọc soát nữa; loại (B) vì Hannah chính là người định nhắc tình nguyện viên giờ tập trung 7:00 sáng, hoàn toàn không phản đối mốc giờ này; loại (C) vì sập bẫy dịch nghĩa đen động từ "beat" sang thắng giải một cuộc thi năng suất lao động tại công ty.',
        trapSignal: 'Dịch chữ beat thành thắng một cuộc thi ở phương án (C).',
        timeTargetSeconds: 20,
      },
    ],
    bridgeToPractice: {
      targetPart: 7,
      partName: 'Part 7: Reading Comprehension',
      recommendedQuestionCount: 20,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=7&limit=20&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 20 câu Part 7 Đọc Hiểu Thực Chiến',
    },
  },

  // =========================================================================
  // LESSON R07: Part 7 Sentence Insertion [1] [2] [3] [4] Locks
  // =========================================================================
  {
    id: 'toeic-reading-07-sentence-insertion-locks',
    moduleId: 'reading-mastery',
    slug: 'sentence-insertion-locks',
    order: 7,
    title: 'Part 7 Điền Câu Vào `[1] [2] [3] [4]`: Khóa Định Danh, Đại Từ & Bản Lề Tương Phản',
    englishTitle: 'Part 7 Sentence Insertion [1][2][3][4]: Referent Locks & Contrast Hinges',
    targetPart: 7,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'IIBC Official TOEIC Problem Books - Part 7 Four-Position Insertion Items',
      'YBM TOEIC RC 1000 - Cohesion & Paragraph Flow Mastery',
      'ETS Official Guide - Reading Sentence Placement Specifications',
    ],
    objectives: [
      'Giải nhanh và chính xác cao câu hỏi chèn câu vào 4 ô vuông [1], [2], [3], [4] bằng khóa đại từ & liên kết ngữ nghĩa.',
      'Sử dụng Luật Định Danh Lần Đầu (a/an/full name -> the/this/surname) để loại ngay 2 vị trí sai quy tắc diễn ngôn trong 5 giây.',
    ],
    sections: [
      {
        id: 'r07-s1-referent-locks',
        order: 1,
        title: 'Luật Định Danh Lần Đầu -> Nhắc Lại (Indefinite-to-Definite Chain)',
        sectionType: 'rules',
        contentMarkdown:
          'Trong tiếng Anh báo chí và công văn chuẩn ETS, một thực thể mới luôn xuất hiện theo trình tự bất khả xâm phạm: **Giới thiệu không xác định (`a new subsidy`, `Dr. Helena Vance`) -> Quy chiếu xác định (`this subsidy`, `the program`, `Ms. Vance`, `she`)**. Do đó, câu cần chèn (Target Sentence) tự tố cáo vị trí đứng của nó thông qua mạo từ và từ chỉ định:',
        formula: {
          pattern: 'Analyze Target Sentence First -> Extract Left Hook (This/Such/However/Also) + Right Hook (New Noun Introduced) -> Test [N] Only Where Both Hooks Click',
          elements: [
            {
              symbol: 'Left Hook',
              label: 'Móc nối về câu trước',
              explanation: 'This initiative, Such concerns, Despite that setback, For this reason -> Phải đứng SAU câu chứa khái niệm gốc!',
              color: 'blue',
            },
            {
              symbol: 'Right Hook',
              label: 'Móc nối sang câu sau',
              explanation: 'Nếu câu sau ô [3] viết "The workshop is free" mà chưa đoạn nào nhắc workshop -> Câu chèn có chữ "a half-day workshop" BẮT BUỘC vào [3]!',
              color: 'emerald',
            },
            {
              symbol: 'No Split Pair',
              label: 'Cấm cắt đôi cặp sẵn có',
              explanation: 'Nếu câu trước [2] và câu sau [2] đã khóa chặt bằng "These two clinics" -> CẤM chèn câu lạc chủ đề chen ngang vào [2]!',
              color: 'amber',
            },
          ],
        },
        comparisonTable: {
          title: '4 Dấu Hiệu Khóa Cứng Ô Vuông `[1] [2] [3] [4]` Trong 15 Giây',
          headers: ['Dấu hiệu trong Câu Cần Chèn', 'Yêu cầu bắt buộc ở Câu Trước `[N]`', 'Yêu cầu thường gặp ở Câu Sau `[N]`', 'Lỗi sập bẫy phổ biến'],
          rows: [
            {
              colValues: ['"This / These / Such + Noun"', 'Phải vừa nêu đúng đối tượng/hiện tượng đó (hoặc từ đồng nghĩa)', 'Triển khai tiếp chi tiết/kết quả của đối tượng đó', 'Đặt vào [1] khi đối tượng chưa được giới thiệu'],
              highlight: true,
              badge: 'Quy tắc vàng',
            },
            {
              colValues: ['Giới thiệu thực thể mới ("a pilot shuttle...")', 'Chuyển đoạn sang giải pháp/dịch vụ mới', 'Câu sau dùng "The shuttle / It" để nhắc lại!', 'Đặt sau câu đã dùng chữ "The shuttle"'],
              highlight: true,
            },
            {
              colValues: ['"However / Yet / Still..."', 'Mang sắc thái ngược cực (Tích cực <-> Hạn chế)', 'Giải thích hoặc làm dịu hạn chế vừa nêu', 'Đặt giữa 2 câu đang liệt kê cùng chiều tích cực'],
            },
            {
              colValues: ['"In addition / It also..."', 'Đã nêu đặc điểm/quyền lợi số 1 của CÙNG chủ ngữ', 'Kết đoạn hoặc chuyển chủ đề khác', 'Đặt ở chỗ chủ ngữ "It" bị trỏ nhầm sang danh từ khác'],
              badge: 'Bẫy lệch đại từ It',
            },
          ],
        },
      },
      {
        id: 'r07-s2-insertion-traps',
        order: 2,
        title: 'Phương Pháp "Kiểm Tra Vết Đứt": Tìm Ô Vuông Đang Bị Hẫng Đại Từ!',
        sectionType: 'traps',
        tipBox: {
          title: 'Tìm Câu Sau Ô Vuông Có Đại Từ Mồ Côi ("Orphan Pronoun")',
          type: 'shortcut',
          content:
            'Khi đọc lướt bài văn có [1] [2] [3] [4], hễ bạn thấy câu đứng NGAY SAU một ô vuông (ví dụ sau [3]) dùng chữ "They / This fee / That requirement" mà câu trước [3] lại KHÔNG HỀ có danh từ tương ứng -> 100% câu bị rút ra chính là mảnh ghép nằm ở [3]!',
          keySignals: [
            'Đọc câu đề bài cho sẵn TRƯỚC khi đọc đoạn văn để gạch chân Móc Trái và Móc Phải.',
            'Sau khi chọn ô [N], đọc nối 3 câu (Trước [N] -> Câu chèn -> Sau [N]) để kiểm tra đại từ và mạch logic có liền lạc không.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Trùng Từ Khóa Bề Mặt (Lexical Echo Trap) Cắt Ngang Cặp Câu Khóa Chặt',
          trapLevel: 'high_distractor',
          trapDescription:
            'Thí sinh thấy câu cần chèn có chữ "parking" liền nhét ngay vào ô [2] cạnh câu có chữ "parking", làm đứt gãy cặp câu trước–sau [2] vốn đang nối với nhau bằng "two new garages" -> "Both facilities...".',
          distractorExample: {
            prompt: 'Target: "A refundable $25 deposit is required to obtain the card." | Text: "...Employees may request an electronic access card from Security. [2] This payment will be returned upon resignation..."',
            incorrectChoice: '[1] (trước câu giới thiệu access card)',
            correctChoice: '[2] (giữa câu giới thiệu the card và câu nhắc lại This payment)',
            whyDistractorFails: 'Nếu không chèn vào [2], cụm "This payment" ở câu sau trở thành đại từ mồ côi vì câu trước [2] chưa hề nhắc khoản tiền nào ("$25 deposit").',
          },
          antidote: 'Luôn ưu tiên khớp Móc Đại Từ (a $25 deposit -> This payment; an access card -> the card) hơn là khớp từ khóa chủ đề chung!',
        },
        examples: [
          {
            context: 'Press Release Insertion Lock',
            english: 'Before [3]: "The city launched a weekend ferry linking Harbor Park and East Island." -> Insert at [3]: "A single-ride ticket costs four dollars for adults." -> After [3]: "Commuters under twelve, however, may board free of charge."',
            vietnamese: 'Trước [3]: "Thành phố đã khai trương tuyến phà cuối tuần..." -> Chèn [3]: "Vé một lượt có giá 4 đô cho người lớn." -> Sau [3]: "Tuy nhiên hành khách dưới 12 tuổi được lên phà miễn phí."',
            analysis: 'Câu sau [3] có "Commuters under twelve, however, may board free" đòi hỏi câu ngay trước phải nêu mức giá vé thu phí của người lớn để tạo thế tương phản hoàn chỉnh.',
            highlights: ['four dollars for adults', 'however, may board free'],
          },
          {
            context: 'Orphan Pronoun Resolution',
            english: 'Before [4]: "All lab coats must be dropped in the basement chute each Friday." -> Insert at [4]: "An external linen vendor collects the garments at 6:00 P.M." -> After [4]: "They are sanitized and returned to lockers by Monday morning."',
            vietnamese: 'Trước [4]: "Áo blouse phải thả vào ống thu tầng hầm mỗi thứ Sáu." -> Chèn [4]: "Đơn vị giặt là bên ngoài thu gom trang phục lúc 18h." -> Sau [4]: "Chúng được khử khuẩn và trả lại tủ trước sáng thứ Hai."',
            analysis: 'Trình tự thời gian khép kín: Thả áo chiều thứ Sáu -> Thu gom 18h -> Khử khuẩn và trả lại sáng thứ Hai.',
            highlights: ['collects the garments at 6:00 P.M.', 'returned to lockers by Monday'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-r07-01',
        order: 1,
        passage: 'ARTICLE: Northstar Robotics unveiled its compact warehouse drone in Munich yesterday. [1] Designed for narrow storage aisles, the device scans pallet barcodes three times faster than handheld readers. [2] Early trials took place at two pharmaceutical distribution centers in Lyon. [3] Managers at both sites reported a ninety-percent drop in inventory counting errors. [4]',
        prompt: 'In which position—[1], [2], [3], or [4]—does this sentence best belong? "It can also operate continuously for six hours on a single battery charge."',
        options: [
          { key: 'A', text: '[1]' },
          { key: 'B', text: '[2]' },
          { key: 'C', text: '[3]' },
          { key: 'D', text: '[4]' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "[2]". Câu cần chèn "It can also operate continuously for six hours on a single battery charge" có đại từ số ít "It" (= the compact warehouse drone) và phó từ bổ sung "also", đòi hỏi câu liền trước phải vừa nêu tính năng kỹ thuật thứ nhất của thiết bị ("scans pallet barcodes three times faster than handheld readers" ngay trước [2]). Loại (A) "[1]" vì câu mở đầu mới chỉ thông báo sự kiện ra mắt chiếc drone ở Munich hôm qua, chưa nêu bất kỳ khả năng vận hành nào để nối bằng "It can ALSO..."; loại (C) "[3]" vì chèn vào [3] sẽ cắt đứt cặp liên kết không gian khóa chặt giữa "two pharmaceutical distribution centers in Lyon" (trước [3]) và "Managers at both sites..." (sau [3]); loại (D) "[4]" vì phần cuối đoạn đã chuyển hẳn sang kết quả thử nghiệm và kế hoạch thương mại của các giám đốc kho tại Lyon, quay lại nói thời lượng pin của máy sẽ làm gãy bố cục.',
        trapSignal: 'Chèn nhầm vào [3] làm gãy cầu nối "two centers" <-> "both sites".',
        timeTargetSeconds: 25,
      },
      {
        id: 'cp-r07-02',
        order: 2,
        passage: 'NOTICE: Starting April 1, employees parking in Deck C must display a digital transponder on their windshield. [1] Transponders can be picked up at the Security Desk on Floor 1. [2] This fee will be refunded in full when the device is returned undamaged. [3] Visitors staying under two hours should continue using the metered lot on Elm Street. [4]',
        prompt: 'In which position does this sentence best belong? "Staff members will see a one-time $20 deposit deducted from their April paycheck."',
        options: [
          { key: 'A', text: '[1]' },
          { key: 'B', text: '[2]' },
          { key: 'C', text: '[3]' },
          { key: 'D', text: '[4]' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "[2]". Câu ngay sau ô [2] mở đầu bằng cụm danh từ xác định "This fee will be refunded in full when the device is returned undamaged" (Khoản phí này sẽ được hoàn trả toàn bộ...), nhưng hai câu trước [2] mới nhắc thẻ từ ("digital transponder") và quầy nhận thẻ chứ CHƯA HỀ xuất hiện bất kỳ khoản tiền nào; chèn câu chứa "a one-time $20 deposit" vào [2] cung cấp tiền ngữ duy nhất cho "This fee". Loại (A) "[1]" vì nếu đặt câu trừ tiền cọc $20 ngay sau câu 1 sẽ làm đứt mạch hướng dẫn nhân viên đến nhận thiết bị ở Quầy An ninh tầng 1 trước, đồng thời tách rời "$20 deposit" khỏi cụm "This fee" ở sau [2]; loại (C) "[3]" vì nếu để trống [2] thì cụm "This fee" ở câu trước [3] trở thành đại từ mồ côi không có đối tượng quy chiếu phía trước; loại (D) "[4]" vì câu cuối đoạn đã chuyển sang quy định dành riêng cho khách vãng lai đỗ xe dưới 2 giờ ("Visitors staying under two hours"), không còn nói về lương tháng Tư của nhân viên.',
        trapSignal: 'Bỏ qua cụm đại từ mồ côi "This fee" ngay sau ô [2].',
        timeTargetSeconds: 22,
      },
      {
        id: 'cp-r07-03',
        order: 3,
        passage: 'EMAIL: Thank you for submitting your manuscript to the Pacific Architecture Quarterly. [1] Our editorial board found your case study on modular timber housing timely and insightful. [2] Specifically, the structural load tables on page 11 lack metric unit conversions. [3] Once you upload a corrected draft, we plan to feature the article in our Autumn issue. [4]',
        prompt: 'In which position does this sentence best belong? "Before we can grant final acceptance, however, a few minor revisions are necessary."',
        options: [
          { key: 'A', text: '[1]' },
          { key: 'B', text: '[4]' },
          { key: 'C', text: '[2]' },
          { key: 'D', text: '[3]' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đáp án đúng là (C) "[2]" (lưu ý phương án C mang giá trị "[2]", không phải "[3]"). Trước [2] ban biên tập khen bản thảo rất kịp thời và sâu sắc ("timely and insightful"), nhưng ngay sau [2] lại đi thẳng vào lỗi kỹ thuật ("Specifically, the structural load tables on page 11 lack metric unit conversions"); chèn câu bản lề "Before we can grant final acceptance, however, a few minor revisions are necessary" vào [2] vừa đảo chiều hợp lý bằng "however" vừa mở đầu hoàn hảo cho trạng từ minh họa "Specifically" ("Cụ thể là..."). Loại (A) "[1]" vì ngay sau lời cảm ơn mở đầu chưa có nhận xét khen ngợi nào để dùng liên từ tương phản "however"; loại (B) "[4]" vì đặt ở cuối thư sẽ khiến câu phê bình "Specifically..." sau [2] đứng đột ngột ngay sau câu khen mà không có câu dẫn nhập "a few minor revisions"; loại (D) "[3]" vì câu sau [3] ("Once you upload a corrected version...") tiếp nối trực tiếp yêu cầu bổ sung bảng quy đổi hệ mét ở trang 11.',
        trapSignal: 'Không đọc kỹ ký hiệu phương án (C) là [2] hoặc bỏ qua trạng từ Specifically sau [2].',
        timeTargetSeconds: 25,
      },
      {
        id: 'cp-r07-04',
        order: 4,
        passage: 'PRESS RELEASE: Finova Bank will open its flagship advisory center in District 1 next Monday. [1] Clients will be able to consult certified wealth planners without booking weeks ahead. [2] Evening appointments will be offered every Tuesday and Thursday until 8:00 P.M. [3] These extended hours are tailored to salaried professionals who cannot visit during standard banking times. [4]',
        prompt: 'In which position does this sentence best belong? "A complimentary parking validation stamp will also be provided at the reception counter."',
        options: [
          { key: 'A', text: '[1]' },
          { key: 'B', text: '[2]' },
          { key: 'C', text: '[3]' },
          { key: 'D', text: '[4]' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Đáp án đúng là (D) "[4]". Kiểm tra các khóa đại từ trong đoạn: câu trước [3] nêu lịch hẹn buổi tối thứ Ba/thứ Năm tới 8:00 P.M. và câu sau [3] mở đầu bằng "These extended hours..." (khóa cứng ô [3]); câu cần chèn giới thiệu một tiện ích dịch vụ cộng thêm độc lập ("A complimentary parking validation stamp will also be provided at the reception counter") nên đặt ở cuối đoạn [4] vừa bổ sung trọn vẹn quyền lợi khách hàng vừa không phá vỡ chuỗi liên kết giờ giấc phía trước. Loại (A) "[1]" vì câu đầu mới thông báo ngày khai trương trung tâm tư vấn tại Quận 1 thứ Hai tới, chưa liệt kê dịch vụ khách hàng nào để dùng "will ALSO be provided"; loại (B) "[2]" vì câu trước [2] và câu sau [2] đang đi theo một mạch thống nhất về lịch đặt hẹn tư vấn tài chính (không cần đặt trước nhiều tuần -> mở thêm khung giờ tối); loại (C) "[3]" vì nhét câu đóng dấu gửi xe miễn phí vào [3] sẽ cắt đứt trực tiếp cụm quy chiếu "until 8:00 P.M." với chủ ngữ "These extended hours" ngay sau đó.',
        trapSignal: 'Nhét nhầm vào [3] làm đứt cặp liên kết 8:00 P.M. <-> These extended hours.',
        timeTargetSeconds: 25,
      },
    ],
    bridgeToPractice: {
      targetPart: 7,
      partName: 'Part 7: Reading Comprehension',
      recommendedQuestionCount: 20,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=7&limit=20&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 20 câu Part 7 Điền Câu & Mạch Văn',
    },
  },

  // =========================================================================
  // LESSON R08: Double & Triple Passage Cross-Document Triangulation
  // =========================================================================
  {
    id: 'toeic-reading-08-triple-passage-triangulation',
    moduleId: 'reading-mastery',
    slug: 'triple-passage-triangulation',
    order: 8,
    title: 'Part 7 Tam Giác Hóa Đa Văn Bản (Q176–200): Suy Luận Bắc Cầu & Dòng Chữ Nhỏ',
    englishTitle: 'Part 7 Double & Triple Passage Triangulation & Small-Print Exceptions',
    targetPart: 7,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 25,
    textbookSources: [
      'Barron\'s TOEIC Premium 10th Edition - Double & Triple Passage Cross-Referencing',
      'Crawled Estudyme Triple-Passage Lesson 4 - Charts, Tables, Forms & Small-Print Guide',
      'Hackers TOEIC Reading 1000 Vol. 3 - Multi-Hop Inference Sets (Q176-Q200)',
    ],
    objectives: [
      'Giải gọn 25 câu cuối bài thi (2 bộ Double + 3 bộ Triple = Q176–Q200) trong 30 phút bằng kỹ thuật Bắc Cầu Mã Định Danh (Pivot Entity Linking).',
      'Không bao giờ sập bẫy dòng chú thích hoa thị (* / Note / Small print) ở đáy biểu phí, hóa đơn và điều khoản hoàn tiền.',
    ],
    sections: [
      {
        id: 'r08-s1-pivot-entity-bridge',
        order: 1,
        title: 'Mô Hình Bắc Cầu 3 Bước (Pivot Entity Bridge) Xuyên 3 Văn Bản',
        sectionType: 'rules',
        contentMarkdown:
          'Trong mỗi bộ Triple Passage (5 câu hỏi), luôn có **2 câu hỏi KHÔNG THỂ trả lời nếu chỉ nhìn 1 văn bản**. ETS thiết kế một **Thực Thể Bản Lề (Pivot Key)** — thường là Mã sản phẩm (`Model LX-4`), Ngày giao hàng (`October 14`), hoặc Hạng thành viên — ẩn tên ở câu hỏi, buộc bạn phải bắc cầu qua hai hoặc ba văn bản:',
        formula: {
          pattern: 'Question Stem [Person / Order] -> Doc 2 [Extract Pivot Key: Code / Date / Quantity] -> Doc 1 or Doc 3 [Apply Rule + Asterisk * Small Print] -> Exact Answer',
          elements: [
            {
              symbol: 'Pivot Key',
              label: 'Từ khóa bản lề trung gian',
              explanation: 'Câu hỏi hỏi "Ông Dawson được miễn phí gì?" -> Doc 2 cho biết ông đặt gói "60 khách vào Thứ Ba".',
              color: 'blue',
            },
            {
              symbol: 'Rule Table (Doc 1)',
              label: 'Bảng quy chiếu chính',
              explanation: 'Dóng "60 khách" lên Bảng giá ở Doc 1 -> Gói Silver Hall.',
              color: 'purple',
            },
            {
              symbol: 'Small Print (*)',
              label: 'Dòng chữ nhỏ lật kèo',
              explanation: 'Chú thích đáy bảng Doc 1 ghi: "*Weekday bookings over 50 guests receive free audio equipment" -> Đáp án!',
              color: 'amber',
            },
          ],
        },
        comparisonTable: {
          title: '4 Tổ Hợp Triple Passage Kinh Điển Nhất Của ETS & Công Thức Móc Xích',
          headers: ['Bộ 3 Văn bản (Doc 1 + Doc 2 + Doc 3)', 'Câu nối chéo hay hỏi gì?', 'Đường đi của thông tin bắc cầu', 'Bẫy dòng chữ nhỏ (Small Print)'],
          rows: [
            {
              colValues: ['Bảng giá/Quảng cáo + Email đặt hàng + Hóa đơn/Phản hồi', 'Tại sao số tiền trên hóa đơn khác giá niêm yết?', 'Số lượng ở Email kích hoạt chiết khấu sỉ hoặc phụ phí giao gấp ở đáy Bảng giá', 'Dòng *Orders under $200 incur a $18 handling fee'],
              highlight: true,
              badge: 'Kinh điển #1',
            },
            {
              colValues: ['Lịch bay/Tàu + Email đổi lịch + Đánh giá của khách (Review)', 'Khách viết Review đã đi chuyến mấy giờ?', 'Khách bình luận "bữa tối miễn phí trên tàu" -> So lại cột dịch vụ từng chuyến ở Doc 1', 'Chuyến tối bị hủy Thứ Bảy/Chủ nhật ở footnote'],
              highlight: true,
            },
            {
              colValues: ['Tin tuyển dụng + Hồ sơ ứng viên + Email nội bộ HR', 'Ứng viên thiếu tiêu chí nào hoặc được xếp phỏng vấn ngày nào?', 'Đối chiếu số năm kinh nghiệm/chứng chỉ trong CV với mục Preferred vs Required ở Doc 1', 'Nhầm ngày nộp đơn với hạn chót nhận hồ sơ'],
            },
            {
              colValues: ['Thông báo sự kiện + Sơ đồ/Danh sách diễn giả + Bài báo hậu sự kiện', 'Diễn giả nào đã thay đổi chủ đề hoặc phòng thuyết trình?', 'Bài báo khen chủ đề X -> Dò bảng gốc ở Doc 2 thấy chủ đề X vốn thuộc khung giờ khác', 'Đổi phòng phút chót ở câu cuối Email'],
              badge: 'Q196–Q200',
            },
          ],
        },
      },
      {
        id: 'r08-s2-small-print-traps',
        order: 2,
        title: 'Luật Quét Đáy Bảng ("Read the Small Print First")',
        sectionType: 'traps',
        tipBox: {
          title: 'Đọc 3 Tiêu Đề Văn Bản + Dòng Hoa Thị (*) Trước Khi Giải Câu Bắc Cầu!',
          type: 'rule',
          content:
            'Theo tài liệu khảo thí Triple Passages: Bất cứ khi nào biểu mẫu, hóa đơn hoặc bảng lịch trình có dấu hoa thị (*), chữ "Note:", hoặc dòng in nghiêng cỡ nhỏ ở cuối bảng -> 95% sẽ có 1 câu hỏi xoay quanh chính ngoại lệ đó! Đừng dừng lại ngay khi dóng trúng một dòng trong bảng chính; hãy liếc xuống đáy bảng mất 2 giây để kiểm tra xem dòng đó có dính ngoại lệ không.',
          keySignals: [
            'Câu hỏi có dạng "How much will Ms. X pay?" / "Which perk is Mr. Y eligible for?" -> Luôn là câu bắc cầu + kiểm tra chú thích đáy bảng.',
            'Giải theo từng cụm: Đọc Câu hỏi 1–2 -> Quét Doc 1; Đọc Câu hỏi 3–5 -> Quét Doc 2 & Doc 3 tìm Pivot Key.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Con Số Trực Diện Ở Văn Bản 1 Bị Lật Ngược Bởi Văn Bản 2 Hoặc Văn Bản 3',
          trapLevel: 'high_distractor',
          trapDescription:
            'Doc 1 (Lịch trình gốc) ghi rõ Ông Dawson đi tuyến Eagle\'s Peak, và đáp án (A) ghi nguyên chữ Eagle\'s Peak. Nhưng ở Doc 2 (Email phản hồi), ông Dawson viết "I\'ve done that route before—I\'m keen on Whispering Falls instead".',
          distractorExample: {
            prompt: 'Doc 1: Standard Installation $120 (*Waived for 24-month commercial contracts). | Doc 2: Client signs a two-year office fiber agreement. -> How much is the installation charge?',
            incorrectChoice: '(B) $120',
            correctChoice: '(A) $0 (Free of charge)',
            whyDistractorFails: 'Hợp đồng "two-year" ở Doc 2 chính là "24-month" ở dòng hoa thị Doc 1, nên phí lắp đặt $120 được miễn hoàn toàn (waived).',
          },
          antidote: 'Trong câu hỏi số tiền/lịch trình của bài Kép và Ba, con số in to rõ nhất ở bảng đầu tiên gần như luôn là MỒI NHỬ cho thí sinh lười đọc văn bản 2!',
        },
        examples: [
          {
            context: 'Double Passage Route Override (Crawled ETS Format)',
            english: 'Doc 1 Itinerary: "March 5 — Guided trek to Eagle\'s Peak." | Doc 2 Email: "As for Eagle\'s Peak, I\'ve done that route before. I\'m more keen on Whispering Falls."',
            vietnamese: 'Doc 1 Lịch trình: "5/3 — Leo núi có hướng dẫn tới Đỉnh Đại Bàng." | Doc 2 Email: "Về Đỉnh Đại Bàng thì tôi đi cung đó rồi. Tôi hứng thú với Thác Thì Thầm hơn."',
            analysis: 'Văn bản 2 ghi đè kế hoạch dự kiến ở Văn bản 1; đáp án đúng cho mong muốn của khách phải là Whispering Falls.',
            highlights: ['done that route before', 'Whispering Falls'],
          },
          {
            context: 'Triple Passage Warranty Triangulation',
            english: 'Doc 1 Policy: "2-year warranty on motors; glass carafes excluded." | Doc 2 Receipt: "Purchased May 10, 2025 — BrewPro Maker." | Doc 3 Claim (June 2026): "The heating motor failed." -> Covered free under warranty.',
            vietnamese: 'Doc 1 Chính sách: "Bảo hành 2 năm cho mô-tơ; không áp dụng bình thủy tinh." | Doc 2 Hóa đơn: "Mua 10/5/2025." | Doc 3 Khiếu nại (6/2026): "Mô-tơ nhiệt bị hỏng." -> Được bảo hành miễn phí.',
            analysis: 'Bắc cầu 3 điểm: Thời hạn (13 tháng < 2 năm) + Bộ phận hỏng (heating motor, không phải glass carafe) -> Đủ điều kiện bảo hành 100%.',
            highlights: ['2-year warranty on motors', 'May 10, 2025', 'June 2026'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-r08-01',
        order: 1,
        passage: '[DOC 1 — HARBOR HALL RENTAL RATES]\n• Pearl Room (up to 40 guests): $400\n• Coral Suite (up to 90 guests): $750\n• Grand Atrium (up to 200 guests): $1,400\n*Note: Nonprofit organizations booking Monday–Thursday receive a 20% room discount and complimentary podium microphones.\n\n[DOC 2 — E-MAIL]\nTo: bookings@harborhall.com | From: l.chen@greenearth.org\nWe would like to reserve a space for 75 attendees for our Green Earth Foundation charity fundraiser on Wednesday, November 12. Please confirm our rate.',
        prompt: 'How much will Ms. Chen\'s organization pay for the room rental?',
        options: [
          { key: 'A', text: '$600' },
          { key: 'B', text: '$750' },
          { key: 'C', text: '$400' },
          { key: 'D', text: '$1,120' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Đáp án đúng là (A) "$600". Tam giác hóa 3 mảnh dữ kiện xuyên văn bản: (1) sự kiện có 75 khách nên vượt sức chứa Pearl Room (tối đa 40 khách), bắt buộc chọn Coral Suite (tối đa 90 khách, giá gốc $750); (2) tổ chức của bà Chen là quỹ phi lợi nhuận ("Green Earth Foundation") đặt phòng vào thứ Tư (nằm trong khung Thứ Hai–Thứ Năm); (3) dòng *Note cuối bảng Doc 1 giảm 20% tiền phòng cho tổ chức phi lợi nhuận đặt ngày thường: $750 × (1 − 0.20) = $600. Loại (B) "$750" vì đây là đơn giá niêm yết của Coral Suite khi quên áp dụng mức chiết khấu 20% ở dòng *Note cuối bảng; loại (C) "$400" vì là giá phòng Pearl Room chỉ chứa tối đa 40 người, không đủ chỗ cho đoàn 75 khách của bà Chen; loại (D) "$1,120" vì là giá phòng Grand Atrium ($1,400) sau khi giảm 20%, trong khi quy mô 75 khách chỉ đặt Coral Suite chứ không thuê sảnh 200 chỗ.',
        trapSignal: 'Khoanh vội giá gốc $750 ở bảng chính mà bỏ sót dòng *Note giảm 20% cho tổ chức phi lợi nhuận ngày thường.',
        timeTargetSeconds: 35,
      },
      {
        id: 'cp-r08-02',
        order: 2,
        passage: '[DOC 1 — CORPORATE OPEN-SOURCE POLICY MEMO]\nLibraries under MIT, BSD, and Apache licenses are pre-cleared for commercial builds. Libraries under GPL or AGPL copyleft licenses require written authorization from the Legal Department prior to integration.\n\n[DOC 2 — PROJECT DEPENDENCY LOG (Submitted by Dev Team B)]\n• ChartLite v4 (MIT License)\n• FastSync Engine v2 (AGPL License)\n• SafeAuth Core (Apache 2.0 License)',
        prompt: 'What action must Dev Team B take before shipping its product?',
        options: [
          { key: 'A', text: 'Remove ChartLite v4 from the codebase' },
          { key: 'B', text: 'Obtain written approval from the Legal Department' },
          { key: 'C', text: 'Upgrade SafeAuth Core to a GPL license' },
          { key: 'D', text: 'Pay a commercial royalty for MIT libraries' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "Obtain written approval from the Legal Department". Bắc cầu dữ kiện từ Nhật ký phụ thuộc của Dev Team B (Doc 2) ngược lên Bản ghi nhớ chính sách mã nguồn mở (Doc 1): danh sách thư viện của Team B có tích hợp "FastSync Engine v2 (AGPL License)", mà Doc 1 quy định rõ mọi thư viện mang giấy phép copyleft GPL hoặc AGPL bắt buộc phải xin văn bản chấp thuận từ Phòng Pháp chế trước khi tích hợp. Loại (A) vì ChartLite v4 dùng giấy phép MIT, thuộc nhóm đã được phê duyệt sẵn ("pre-cleared for commercial builds") ở Doc 1 nên không cần gỡ bỏ; loại (C) vì SafeAuth Core vốn mang giấy phép Apache 2.0 đã hợp lệ sẵn, chuyển sang GPL chỉ làm phát sinh thủ tục pháp lý không cần thiết và không hề được yêu cầu; loại (D) vì các thư viện MIT được miễn trừ và duyệt sẵn cho bản dựng thương mại, hoàn toàn không có quy định đóng tiền bản quyền thương mại trong chính sách.',
        trapSignal: 'Không nối từ khóa bản lề AGPL License ở Doc 2 ngược lên đoạn quy định copyleft ở Doc 1.',
        timeTargetSeconds: 28,
      },
      {
        id: 'cp-r08-03',
        order: 3,
        passage: '[DOC 1 — EXPRESS TRAIN TIMETABLE ( OSLO -> BERGEN )]\n• Train 102: Departs 07:15 (Complimentary pastry box)\n• Train 204: Departs 11:40 (Bistro car open for purchase)\n• Train 308: Departs 16:20 (Complimentary hot dinner in Comfort Class)\n\n[DOC 2 — E-MAIL]\nHi Soren, My client meeting ran past noon, so I missed the morning train I originally booked and hopped on the late-afternoon departure in Comfort Class instead.\n\n[DOC 3 — PASSENGER SURVEY]\n"The salmon entrée served at my seat was delicious, though we arrived twenty minutes late due to track snow." — Posted by M. Lindahl',
        prompt: 'Which train did M. Lindahl most likely take?',
        options: [
          { key: 'A', text: 'Train 102' },
          { key: 'B', text: 'Train 204' },
          { key: 'C', text: 'Train 308' },
          { key: 'D', text: 'An overnight sleeper train' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đáp án đúng là (C) "Train 308". Khớp chéo cả 3 văn bản: ở Email (Doc 2), M. Lindahl báo cuộc họp kéo dài quá trưa nên lỡ chuyến sáng và chuyển sang chuyến chiều muộn ghế hạng Comfort ("hopped on the late-afternoon departure in Comfort Class"); ở Đánh giá dịch vụ (Doc 3), hành khách khen món cá hồi nóng phục vụ tận ghế; dóng lên Bảng giờ tàu (Doc 1), chỉ duy nhất "Train 308: Departs 16:20 (Complimentary hot dinner in Comfort Class)" thỏa mãn cả giờ chiều muộn lẫn bữa tối nóng miễn phí. Loại (A) "Train 102" vì khởi hành lúc 07:15 sáng (chỉ có hộp bánh ngọt) và chính là chuyến tàu buổi sáng mà Lindahl xác nhận đã bị lỡ trong Doc 2; loại (B) "Train 204" vì khởi hành lúc 11:40 trưa (trong khi cuộc họp của Lindahl kéo dài quá 12 giờ trưa — "ran past noon") và chỉ bán đồ ăn tại toa Bistro chứ không phục vụ bữa tối miễn phí tại ghế; loại (D) "An overnight sleeper train" vì bảng lịch trình tốc hành Oslo–Bergen hoàn toàn không có chuyến tàu giường nằm qua đêm nào.',
        trapSignal: 'Thấy chữ morning train ở Doc 2 nên chọn nhầm Train 102 mà không đọc vế missed... hopped on late-afternoon.',
        timeTargetSeconds: 30,
      },
      {
        id: 'cp-r08-04',
        order: 4,
        passage: '[DOC 1 — JOB POSTING: URBAN GREENING MANAGER]\nRequired: Bachelor\'s degree in Environmental Science or Urban Planning. Preferred: At least 4 years of municipal grant-writing experience. Deadline: October 15.\n\n[DOC 2 — APPLICANT SUMMARY: JACOB THORNTON]\nEducation: Master\'s in Urban Planning. Work History: 3 years as Project Coordinator at CityScape Innovations overseeing park infrastructure; 1 year as Junior Drafter (no grant applications).\n\n[DOC 3 — HR INTERNAL NOTE]\n"Let\'s interview Jacob—he exceeds the degree requirement, even though he falls short on our preferred criterion."',
        prompt: 'Which qualification does Jacob Thornton lack according to the HR note?',
        options: [
          { key: 'A', text: 'An academic degree in urban planning' },
          { key: 'B', text: 'Experience supervising park infrastructure' },
          { key: 'C', text: 'On-time submission before October 15' },
          { key: 'D', text: 'Four years of municipal grant-writing experience' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Đáp án đúng là (D) "Four years of municipal grant-writing experience". Ghi chú tuyển dụng HR (Doc 3) nhận xét ứng viên Jacob Thornton vượt yêu cầu bắt buộc nhưng thiếu tiêu chí ưu tiên ("falls short on our preferred criterion"); đối chiếu mục "Preferred" ở Thông báo tuyển dụng (Doc 1: "At least 4 years of municipal grant-writing experience") với Hồ sơ ứng viên (Doc 2: chưa từng viết hồ sơ xin tài trợ đô thị), xác định chính xác điểm thiếu là 4 năm kinh nghiệm viết hồ sơ xin tài trợ. Loại (A) vì Thornton đã có bằng Thạc sĩ Quy hoạch Đô thị ("Master\'s in Urban Planning"), vượt xa mức Cử nhân bắt buộc ở Doc 1; loại (B) vì hồ sơ công tác ở Doc 2 ghi nhận ông đã có kinh nghiệm trực tiếp giám sát hạ tầng công viên đô thị; loại (C) vì hồ sơ của ông được phòng nhân sự tiếp nhận và thẩm định hợp lệ trước hạn chót ngày 15 tháng 10.',
        trapSignal: 'Nhầm giữa mục Required (đã vượt) và mục Preferred (đang thiếu).',
        timeTargetSeconds: 30,
      },
    ],
    bridgeToPractice: {
      targetPart: 7,
      partName: 'Part 7: Reading Comprehension',
      recommendedQuestionCount: 25,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=7&limit=25&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 25 câu Part 7 Đa Văn Bản (Double & Triple)',
    },
  },

  // =========================================================================
  // LESSON R09: ETS 990 Double-Paraphrase Matrix & NOT/TRUE Elimination
  // =========================================================================
  {
    id: 'toeic-reading-09-double-paraphrase-not-true-matrix',
    moduleId: 'reading-mastery',
    slug: 'double-paraphrase-not-true-matrix',
    order: 9,
    title: 'Ma Trận 25 Cặp Paraphrase Kép Sát Thủ & Thuật Toán Giải Câu `NOT / TRUE`',
    englishTitle: 'ETS 990 Double-Paraphrase Matrix & Exhaustive NOT/TRUE Elimination',
    targetPart: 7,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 22,
    textbookSources: [
      'ETS Official TOEIC Practice Test Books - High-Difficulty Lexical Paraphrases',
      'Cambridge Grammar and Vocabulary for the TOEIC Test - Synonym Substitution',
      'Hackers TOEIC Reading 1000 - NOT / TRUE Time-Saving Verification Rules',
    ],
    objectives: [
      'Nhận diện ngay lập tức 25 cặp diễn đạt tương đương (Double Paraphrases) mà ETS dùng để giấu đáp án đúng mà không lặp lại bất kỳ từ nào trong bài đọc.',
      'Phân biệt chính xác các cặp từ bẫy thời gian/tần suất dễ chết nhất ở mốc 980–990: biannual vs biennial, biweekly, quarterly, prior to, in lieu of.',
    ],
    sections: [
      {
        id: 'r09-s1-paraphrase-dictionary',
        order: 1,
        title: 'Từ Điển 20 Cặp Paraphrase Cấp Độ 990 Bắt Buộc Phản Xạ Trong 2 Giây',
        sectionType: 'comparison',
        contentMarkdown:
          'Bản chất toàn bộ bài đọc TOEIC Part 7 là một trò chơi **đánh tráo từ đồng nghĩa cấp độ cụm từ**. Phương án lặp lại y nguyên chữ trong bài thường là bẫy ghép râu ông nọ cắm cằm bà kia, còn đáp án đúng luôn thay cả động từ lẫn danh từ:',
        comparisonTable: {
          title: 'Ma Trận Paraphrase Chuẩn ETS (Chữ Trong Bài Đọc <-> Chữ Trên Đáp Án Đúng)',
          headers: ['Diễn đạt gốc trong Bài Đọc', 'Cách viết lại trên Đáp Án Đúng', 'Bản chất ngữ nghĩa', 'Bẫy chết người cần tránh'],
          rows: [
            {
              colValues: ['biannual / semiannual', 'twice a year / every six months', '2 lần trong 1 năm', 'Nhầm với biennial (2 năm mới có 1 lần!)'],
              highlight: true,
              badge: 'Bẫy #1 990',
            },
            {
              colValues: ['biennial', 'once every two years', '2 năm 1 lần', 'Nhầm thành 2 lần mỗi năm'],
              highlight: true,
            },
            {
              colValues: ['waive the fee / complimentary', 'at no charge / free of cost', 'Miễn phí hoàn toàn', 'Tưởng khách vẫn phải đóng khoản phí nhỏ'],
              highlight: true,
            },
            {
              colValues: ['in lieu of + X', 'as a substitute for X / instead of X', 'Dùng để thay thế cho X', 'Tưởng là bên cạnh/bổ sung thêm vào X'],
            },
            {
              colValues: ['subject to change / tentative', 'not yet final / may be modified', 'Dự kiến, còn có thể thay đổi', 'Chọn đáp án ghi lịch trình đã chốt cứng (finalized)'],
              highlight: true,
            },
            {
              colValues: ['reimburse / cover out-of-pocket costs', 'pay back expenses incurred', 'Hoàn trả lại tiền đã chi trước', 'Nhầm với trả tiền ứng trước (advance payment)'],
            },
            {
              colValues: ['inclement weather / heavy precipitation', 'severe storm / adverse conditions', 'Thời tiết xấu, mưa bão lớn', 'Không biết từ C1 inclement (khắc nghiệt)'],
              badge: 'C1 Weather',
            },
            {
              colValues: ['unsolicited / walk-in patrons', 'not requested / guests without reservations', 'Tự gửi không được yêu cầu / Khách vãng lai không đặt chỗ', 'Đọc lướt bỏ sót tiền tố phủ định un-'],
            },
          ],
        },
      },
      {
        id: 'r09-s2-not-true-algorithm',
        order: 2,
        title: 'Thuật Toán Giải Câu `NOT` Và Câu `TRUE` Tiết Kiệm 40 Giây Mỗi Câu',
        sectionType: 'shortcuts',
        formula: {
          pattern: 'Scan Options A-D for Concrete Anchors (Numbers / Proper Names / Bullet Lists) -> Verify Against Bulleted List First -> Spot Scope Distortion (all/never/only)',
          elements: [
            {
              symbol: 'Bullet List First',
              label: 'Ưu tiên danh sách gạch đầu dòng',
              explanation: '80% câu hỏi "What is NOT mentioned about X?" lấy 3 đáp án từ một cụm liệt kê (dấu phẩy hoặc bullet) trong bài!',
              color: 'blue',
            },
            {
              symbol: 'Concept Swap',
              label: 'Đánh tráo khái niệm sát cạnh',
              explanation: 'Bài ghi "request a replacement unit" (đổi bảo hành) -> Đáp án NOT ghi "buy another tablet" (mua thêm máy mới)!',
              color: 'amber',
            },
            {
              symbol: 'Extreme Quantifiers',
              label: 'Từ cực đoan sai trong câu TRUE',
              explanation: 'exclusively, all, never, mandatory (khi bài chỉ ghi preferred hoặc optional) -> Gạch ngay trong câu hỏi TRUE!',
              color: 'purple',
            },
          ],
        },
        tipBox: {
          title: 'Để Câu `NOT / TRUE` Làm Sau Các Câu Chi Tiết Trong Cùng Bài Đọc!',
          type: 'shortcut',
          content:
            'Nếu câu số 1 của bài đọc là "What is indicated/true about the company?" (câu hỏi rộng khắp bài), ĐỪNG giải nó đầu tiên! Hãy giải 2–3 câu hỏi chi tiết cụ thể bên dưới trước; sau khi giải xong chúng, bạn đã nắm 80% dữ kiện bài đọc nên quay lại khoanh câu TRUE/NOT chỉ mất 10 giây!',
          keySignals: [
            'Bài viết "preferred" (ưu tiên) nhưng đáp án ghi "required / mandatory" (bắt buộc) -> Đáp án đó SAI!',
            'Bài viết "up to 30%" (tối đa 30%) nhưng đáp án ghi "at least 30%" (ít nhất 30%) -> Đáp án đó SAI!',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Đánh Tráo Biannual (6 Tháng/Lần) Với Biennial (2 Năm/Lần) & Preferred Với Mandatory',
          trapLevel: 'high_distractor',
          trapDescription:
            'Đây là cặp bẫy kinh điển phân định 985 với 990. Thí sinh thấy tiền tố "bi-" cộng với "ennial" liền đinh ninh là 2 lần một năm, hoặc thấy tiêu chí tuyển dụng có liệt kê kỹ năng X liền chọn "X is mandatory" mà quên chữ "preferred" cuối câu.',
          distractorExample: {
            prompt: 'Passage: "The Maritime Trade Expo is a biennial gathering hosted in Rotterdam." -> How often does the expo take place?',
            incorrectChoice: '(A) Twice a year',
            correctChoice: '(C) Every two years',
            whyDistractorFails: 'biennial (gốc enni = chu kỳ nhiều năm, giống centennial) là 2 năm 1 lần; biannual / semiannual mới là 2 lần 1 năm.',
          },
          antidote: 'Mẹo nhớ vĩnh viễn: bi-ANNUAL (có chữ A của Annual = trong 1 năm cắt đôi -> 2 lần/năm); bi-ENNIAL (có chữ E = Every two years -> 2 năm/lần)!',
        },
        examples: [
          {
            context: 'Crawled Complaint Letter Concept Swap',
            english: 'Letter: "The screen had a small crack... I would appreciate a replacement unit or a full refund." -> NOT true: "She wants to purchase an additional tablet."',
            vietnamese: 'Thư: "Màn hình có vết nứt nhỏ... Tôi mong được đổi máy thay thế hoặc hoàn tiền đủ." -> Điều KHÔNG đúng: "Cô ấy muốn mua thêm một chiếc máy tính bảng mới."',
            analysis: 'Đổi máy bảo hành (replacement unit) hoàn toàn khác với bỏ tiền mua máy thứ hai (purchase an additional tablet).',
            highlights: ['replacement unit', 'purchase an additional tablet'],
          },
          {
            context: 'Double Paraphrase in Corporate Policy',
            english: 'Notice: "Employees working on national holidays may request paid leave on an alternative date in lieu of overtime pay."',
            vietnamese: 'Thông báo: "Nhân viên làm việc vào ngày lễ quốc gia có thể xin nghỉ phép hưởng lương vào ngày khác thay vì nhận tiền làm thêm giờ."',
            analysis: 'in lieu of overtime pay được paraphrase thành instead of receiving extra wages.',
            highlights: ['in lieu of'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-r09-01',
        order: 1,
        passage: 'ANNOUNCEMENT: The International Clean-Grid Symposium, a biennial forum rotating among Nordic capitals, will convene in Helsinki this September. Registration fees are waived for accredited university doctoral researchers who submit abstracts prior to June 1.',
        prompt: 'What is indicated about the Clean-Grid Symposium?',
        options: [
          { key: 'A', text: 'It is held once every two years.' },
          { key: 'B', text: 'It takes place in Helsinki twice a year.' },
          { key: 'C', text: 'All university students may attend free of charge after June 1.' },
          { key: 'D', text: 'It is hosted permanently in the same city.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Đáp án đúng là (A) "It is held once every two years.". Cụm danh từ C1 trong thông báo "a biennial forum rotating among Nordic capitals" được paraphrase chuẩn xác: "biennial" = tổ chức 2 năm một lần ("once every two years") và luân phiên qua các thủ đô Bắc Âu. Loại (B) vì gài bẫy cặp từ dễ nhầm nhất đề 900+: đánh tráo "biennial" (2 năm 1 lần) thành "biannual / semiannual" (1 năm 2 lần) và nói luôn tổ chức tại Helsinki; loại (C) vì sai cả đối tượng lẫn mốc thời gian: văn bản chỉ miễn phí cho nghiên cứu sinh tiến sĩ ("accredited university doctoral researchers") nộp tóm tắt TRƯỚC ngày 1/6 ("prior to June 1"), không phải mọi sinh viên sau ngày 1/6; loại (D) vì từ "rotating among Nordic capitals" chứng minh hội nghị luân chuyển giữa các thủ đô Bắc Âu chứ không cố định vĩnh viễn tại một thành phố.',
        trapSignal: 'Nhầm lẫn kinh điển giữa biennial (2 năm/lần) và biannual (2 lần/năm).',
        timeTargetSeconds: 20,
      },
      {
        id: 'cp-r09-02',
        order: 2,
        passage: 'POLICY EXCERPT: Should an evening outdoor concert at Riverfront Amphitheater be canceled due to inclement weather, ticketholders may exchange their passes for any upcoming performance within ninety days in lieu of a cash refund.',
        prompt: 'What option is offered if a concert is canceled because of a storm?',
        options: [
          { key: 'A', text: 'An automatic cash refund plus a complimentary pass' },
          { key: 'B', text: 'Tickets to another show within three months instead of money back' },
          { key: 'C', text: 'Indoor seating inside the municipal convention center' },
          { key: 'D', text: 'A fifty-percent discount on parking for ninety days' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "Tickets to another show within three months instead of money back". Phương án (B) thực hiện chuỗi paraphrase kép 3 tầng hoàn hảo từ quy định gốc: (1) "inclement weather" (thời tiết khắc nghiệt) <-> "a storm" (cơn bão); (2) "exchange their passes for any upcoming performance within ninety days" <-> "Tickets to another show within three months"; (3) cụm giới từ C1 "in lieu of a cash refund" <-> "instead of money back" (thay vì hoàn tiền mặt). Loại (A) vì hiểu sai cụm "in lieu of" (thay cho) thành được nhận đồng thời CẢ tiền mặt hoàn lại lẫn vé tặng miễn phí; loại (C) vì đoạn trích chính sách hoàn toàn không đề cập việc chuyển khán giả ngoài trời vào ngồi trong trung tâm hội nghị thành phố; loại (D) vì bịa thêm ưu đãi giảm 50% phí gửi xe bằng cách nhại lại con số "ninety days" trong văn bản.',
        trapSignal: 'Hiểu nhầm in lieu of là được nhận CẢ tiền hoàn lại lẫn vé mới ở câu (A).',
        timeTargetSeconds: 22,
      },
      {
        id: 'cp-r09-03',
        order: 3,
        passage: 'PRODUCT BRIEF — COMLINK WORKSPACE:\n• Streamlines inter-departmental messaging across global offices\n• Includes mandatory onboarding workshops for all team leaders next month\n• Collects user satisfaction feedback three months after deployment\n• Integrates with existing single-sign-on employee credentials',
        prompt: 'What is NOT mentioned as a feature or plan for ComLink Workspace?',
        options: [
          { key: 'A', text: 'Training sessions will be held for team leaders.' },
          { key: 'B', text: 'Employee feedback will be gathered after a three-month period.' },
          { key: 'C', text: 'Archived chat logs will be automatically deleted every ninety days.' },
          { key: 'D', text: 'It works with current employee login accounts.' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đáp án đúng là (C) "Archived chat logs will be automatically deleted every ninety days.". Với câu hỏi phủ định "NOT mentioned", ta kiểm chứng từng gạch đầu dòng của bản tóm tắt ComLink Workspace: (C) nhại lại khoảng thời gian "three months" (= ninety days) ở dòng thứ 3 nhưng bịa ra tính năng tự động xóa lịch sử tin nhắn lưu trữ — chi tiết không hề tồn tại trong bài. Loại (A) vì khớp trực tiếp với dòng thứ 2 ("Includes mandatory onboarding workshops for all team leaders" <-> "Training sessions will be held for team leaders"); loại (B) vì khớp trực tiếp với dòng thứ 3 ("Collects user satisfaction feedback three months after deployment" <-> "Employee feedback will be gathered after a three-month period"); loại (D) vì khớp trực tiếp với dòng thứ 4 ("Integrates with existing single-sign-on employee credentials" <-> "It works with current employee login accounts").',
        trapSignal: 'Thấy con số ninety days (= three months) quen mắt nên tưởng (C) có trong bài.',
        timeTargetSeconds: 22,
      },
      {
        id: 'cp-r09-04',
        order: 4,
        passage: 'VENDOR GUIDELINES: Blueprint submissions from unsolicited architectural firms will not be reviewed. Invited bidders must upload itemized cost estimates by Friday; prior experience with LEED-Gold hospital renovations is strongly preferred.',
        prompt: 'What is true about the bidding process?',
        options: [
          { key: 'A', text: 'Any architectural firm may submit an uninvited proposal.' },
          { key: 'B', text: 'LEED-Gold hospital experience is strictly mandatory for all bidders.' },
          { key: 'C', text: 'Cost estimates may be submitted without itemization.' },
          { key: 'D', text: 'Only firms asked to participate will have their blueprints evaluated.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Đáp án đúng là (D) "Only firms asked to participate will have their blueprints evaluated.". Ghép hai câu đầu của Hướng dẫn nhà thầu: "Blueprint submissions from unsolicited architectural firms will not be reviewed. Invited bidders must upload..." — trong đó "unsolicited" nghĩa là tự nộp khi không được mời, suy ra chỉ những công ty kiến trúc được mời tham gia dự thầu ("asked to participate / Invited bidders") mới được xét duyệt bản vẽ. Loại (A) vì trái ngược 100% với câu đầu tiên (hồ sơ không được mời sẽ không được xem xét — bỏ sót tiền tố phủ định "un-" trong "unsolicited" sẽ dính bẫy này); loại (B) vì đánh tráo mức độ yêu cầu kinh điển của ETS: bài gốc chỉ ghi kinh nghiệm bệnh viện chuẩn LEED-Gold là "strongly preferred" (rất được ưu tiên), không phải "strictly mandatory" (bắt buộc tuyệt đối); loại (C) vì câu hai quy định nhà thầu bắt buộc phải tải lên bảng dự toán chi phí bóc tách chi tiết từng hạng mục ("itemized cost estimates"), không được nộp bản không chi tiết.',
        trapSignal: 'Bỏ sót tiền tố un- trong unsolicited hoặc đánh đồng preferred với mandatory.',
        timeTargetSeconds: 25,
      },
    ],
    bridgeToPractice: {
      targetPart: 7,
      partName: 'Part 7: Reading Comprehension',
      recommendedQuestionCount: 25,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=7&limit=25&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 25 câu Part 7 Paraphrase & Loại Trừ',
    },
  },

  // =========================================================================
  // LESSON R10: 75-Minute Zero-Fatigue RC Marathon & 990 Endgame Protocol
  // =========================================================================
  {
    id: 'toeic-reading-10-endgame-75min-marathon-990-equating',
    moduleId: 'reading-mastery',
    slug: 'endgame-75min-marathon-990-equating',
    order: 10,
    title: 'Kỷ Luật Marathon 75 Phút Không Mỏi & Bảng Quy Đổi Điểm Thực Tế 990',
    englishTitle: '75-Minute Zero-Fatigue RC Marathon & Official 990 Score Equating',
    targetPart: 7,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 18,
    textbookSources: [
      'IIBC Official TOEIC L&R Score Guide - Equating & Scaled Score Tolerances',
      'NamuWiki 900-to-990 Stamina & Time-Attack Protocol',
      'Hackers TOEIC Actual Tests Vol. 3 - Full 200-Question Endurance Strategy',
    ],
    objectives: [
      'Nắm rõ biên độ sai số thực tế của thang điểm 990 (LC cho phép sai 0–3 câu vẫn đạt 495, nhưng RC chỉ cho phép sai 0–1 câu trên toàn bộ 100 câu).',
      'Vận hành quy trình chống tụt đường huyết não ở phút thứ 95 (Q176–Q200) và quy tắc đảo thứ tự giải khi bị trễ mốc đồng hồ.',
    ],
    sections: [
      {
        id: 'r10-s1-equating-reality',
        order: 1,
        title: 'Sự Thật Về Thang Quy Đổi Equating Của ETS Để Chạm Đỉnh 990/990',
        sectionType: 'comparison',
        contentMarkdown:
          'ETS không chấm điểm theo công thức nhân 5 điểm cố định mỗi câu, mà dùng thuật toán thống kê **Equating** dựa trên độ khó của từng mã đề. Tuy nhiên, đối chiếu hàng trăm bảng điểm thực tế từ IIBC Nhật Bản và Hàn Quốc cho thấy **sự bất đối xứng cực lớn giữa Listening và Reading ở ngưỡng điểm tuyệt đối 495**:',
        formula: {
          pattern: '990 Total = 495 LC (96-100/100 Raw Correct) + 495 RC (99-100/100 Raw Correct) + Zero Unanswered Bubbles',
          elements: [
            {
              symbol: '495 LC Buffer',
              label: 'Dung sai Nghe: 0–4 câu',
              explanation: 'Đạt 96–97/100 câu LC thường đã chạm trần 495 điểm -> Lỡ trượt 1–2 câu Part 2 tuyệt đối KHÔNG được hoảng loạn!',
              color: 'emerald',
            },
            {
              symbol: '495 RC Buffer',
              label: 'Dung sai Đọc: 0–1 câu!',
              explanation: 'Sai 2 câu Reading (98/100) thường rớt xuống 485 hoặc 490! Mọi câu đọc nên đối chiếu trực tiếp bằng chứng văn bản trước khi chốt.',
              color: 'amber',
            },
            {
              symbol: '2-Min Audit',
              label: '2 phút vàng cuối giờ',
              explanation: 'Phút 73:00–75:00 dành riêng kiểm tra lệch dòng tô phiếu và chốt tối đa 2 câu đã cắm cờ.',
              color: 'blue',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Tham Chiếu Điểm Quy Đổi Thực Tế Ở Vùng Đỉnh 900–990 (ETS Equating)',
          headers: ['Số câu đúng thô (/100)', 'Điểm Listening quy đổi', 'Điểm Reading quy đổi', 'Chiến lược tâm lý trong phòng thi'],
          rows: [
            {
              colValues: ['100 / 100', '495 (Tuyệt đối)', '495 (Tuyệt đối)', 'Độ chính xác chuẩn mực không phụ thuộc mã đề'],
              highlight: true,
              badge: '990 Guaranteed',
            },
            {
              colValues: ['99 / 100', '495', '490 – 495 (495 ở đề khó)', 'Ngưỡng sinh tử của Reading: không được phép sai cẩu thả ở Part 5–6'],
              highlight: true,
            },
            {
              colValues: ['98 / 100', '495', '485 (hiếm khi 490)', 'Đủ 980+, nhưng muốn chắc chắn 990 phải kéo RC lên >= 99/100'],
            },
            {
              colValues: ['96 – 97 / 100', '495 (biên dưới 495 LC)', '475 – 480', 'Nếu lỡ nghe trượt 2 câu Part 2/3, bạn VẪN CÒN NGUYÊN cơ hội 990!'],
              highlight: true,
              badge: 'Cứu cánh tâm lý LC',
            },
            {
              colValues: ['93 – 95 / 100', '480 – 490', '455 – 470', 'Vùng điểm 940–960: thường do hụt giờ 5 câu cuối Part 7'],
            },
          ],
        },
      },
      {
        id: 'r10-s2-marathon-recovery',
        order: 2,
        title: 'Chiến Thuật Đảo Ngược Q200 -> Q176 Khi Bị Lố Giờ & Chống Mỏi Mắt Phút 95',
        sectionType: 'shortcuts',
        tipBox: {
          title: 'Khi Đồng Hồ Chỉ Còn 24 Phút Ở Q176: Đừng Hoảng — Bộ Triple Cuối Thường Dễ Hơn Đoạn Đơn Q168–175!',
          type: 'tip',
          content:
            'Ít thí sinh biết rằng 2 bài đọc đơn dài cuối cùng (Q168–175, dạng bài báo hoặc văn bản pháp lý 1 đoạn đặc chữ) thường tốn thời gian và lắt léo hơn cả bộ Triple Passage Q196–200 (vốn có 1 hóa đơn + 1 biểu mẫu rất thoáng chữ)! Nếu tới Q168 mà đồng hồ chỉ còn dưới 34 phút, bạn có thể nhảy sang xử lý gọn 3 bộ Triple (Q186–200) khi não còn tỉnh táo rồi quay lại Q168–185 — miễn là phải đánh dấu đúng số câu trên phiếu trả lời!',
          keySignals: [
            'Mốc kiểm tra đồng hồ cứng: Q131 (còn 65:00) -> Q147 (còn 57:00) -> Q176 (còn 32:00) -> Q186 (còn 20:00) -> Xong Q200 (còn 02:00).',
            'Mỗi câu Reading ở vùng 990 BẮT BUỘC phải chỉ tay được vào đúng dòng bằng chứng (Evidence Line) trong bài trước khi tô — cấm suy diễn ngoài văn bản!',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Suy Diễn Quá Đà ("Over-Inference") Của Người Giỏi Tiếng Anh',
          trapLevel: 'subtle',
          trapDescription:
            'Những người có nền tảng tiếng Anh rất giỏi hoặc từng thi IELTS/SAT hay trượt từ 990 xuống 975 vì tự suy luận logic đời thực vượt quá câu chữ ETS cho phép.',
          distractorExample: {
            prompt: 'Passage: "Ms. Cho has managed our Busan branch for eight years and will lead the new Daegu office next month." -> What is implied about Ms. Cho?',
            incorrectChoice: '(A) She requested a transfer to be closer to her family in Daegu.',
            correctChoice: '(C) She is an experienced manager within the organization.',
            whyDistractorFails: 'Trong TOEIC, "implied / suggested" KHÔNG phải là đoán tâm lý tiểu thuyết mà đơn giản là một phép suy diễn 1 bước có chứng cứ 100% ("8 years managing" -> "experienced manager").',
          },
          antidote: 'Luật Bằng Chứng 1 Bước Của ETS: Mọi câu hỏi "implied/suggested" chỉ là phép viết lại (paraphrase) hoặc cộng số học từ dữ kiện có thật trên mặt giấy; hễ chi tiết nào không có chữ đỡ lưng -> GẠCH!',
        },
        examples: [
          {
            context: '1-Step ETS Inference Verification',
            english: 'Text: "Orders placed before 2:00 P.M. ship the same day; Mr. Sato submitted his order at 4:15 P.M. on Tuesday." -> Valid ETS Inference: "Mr. Sato\'s order did not ship on Tuesday."',
            vietnamese: 'Văn bản: "Đơn đặt trước 14h giao trong ngày; ông Sato nộp đơn lúc 16h15 Thứ Ba." -> Suy luận chuẩn ETS: "Đơn của ông Sato không được xuất kho vào Thứ Ba."',
            analysis: 'Suy luận chuẩn 990 luôn dựa trên phép đối chiếu điều kiện toán học/thời gian 1 bước chặt chẽ, không đoán mò.',
            highlights: ['before 2:00 P.M.', '4:15 P.M. on Tuesday'],
          },
          {
            context: 'Listening Psychological Reset',
            english: 'Even if two ambiguous Part 2 items slip past at Question 24 and 29, maintaining composure through Parts 3 and 4 still secures a 98/100 raw score—well inside the 495 LC ceiling.',
            vietnamese: 'Ngay cả khi lỡ tuột 2 câu Part 2 khó ở câu 24 và 29, việc giữ cái đầu lạnh xuyên suốt Part 3 và 4 vẫn mang về 98/100 câu đúng—nằm gọn trong trần 495 điểm Nghe.',
            analysis: 'Hiểu rõ cơ chế equating giúp thí sinh không bị sụp đổ tâm lý giữa chừng.',
            highlights: ['98/100 raw score', '495 LC ceiling'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-r10-01',
        order: 1,
        prompt: 'Theo cơ chế chấm điểm quy đổi (Equating) thực tế của bài thi TOEIC Listening & Reading, nhận định nào sau đây phản ánh chính xác nhất biên độ sai số để đạt tổng điểm tuyệt đối 990/990?',
        options: [
          { key: 'A', text: 'Cả hai phần Nghe và Đọc đều cho phép sai tối đa 5 câu mỗi phần mà vẫn đạt 495/495.' },
          { key: 'B', text: 'Phần Nghe thường cho phép sai 0–3 câu vẫn đạt 495, nhưng phần Đọc chỉ cho phép sai tối đa 0–1 câu trên 100 câu.' },
          { key: 'C', text: 'Mỗi câu trả lời sai bị trừ âm 5 điểm nên thí sinh nên bỏ trống câu không chắc chắn.' },
          { key: 'D', text: 'Phần Đọc cho phép sai nhiều câu hơn phần Nghe nhờ thời gian làm bài dài 75 phút.' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Đáp án đúng là (B) "Phần Nghe thường cho phép sai 0–3 câu vẫn đạt 495, nhưng phần Đọc chỉ cho phép sai tối đa 0–1 câu trên 100 câu.". Theo cơ chế quy đổi điểm thống kê (Equating) thực tế của ETS/IIBC giữa các mã đề, phần Listening thường chạm trần 495 ở ngưỡng ~96–100/100 câu đúng, trong khi thang Reading khắt khe hơn hẳn ở đỉnh tháp (đa số mã đề đòi hỏi 99/100 hoặc tuyệt đối 100/100 mới đạt 495 RC) để đạt tổng 990/990. Loại (A) vì nếu sai tới 5 câu ở phần Reading (95/100) thì điểm quy đổi thực tế thường chỉ rơi vào khoảng 470–480 RC, không thể đạt 495; loại (C) vì bài thi TOEIC chỉ tính điểm trên số câu trả lời đúng và TUYỆT ĐỐI KHÔNG trừ điểm âm cho câu sai, nên bỏ trống câu là tự đánh mất 25%–50% xác suất ăn điểm; loại (D) vì ngược hoàn toàn với bảng quy đổi thực tế: phần Đọc có biên độ dung sai ở mốc 495 hẹp hơn phần Nghe chứ không hề rộng hơn.',
        trapSignal: 'Tưởng cả LC và RC có cùng dung sai số câu sai hoặc sợ bị trừ điểm âm.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-r10-02',
        order: 2,
        prompt: 'Trong chiến thuật phân bổ 75 phút của phần thi Reading mục tiêu 495/495, khi vừa hoàn thành câu Q146 (kết thúc Part 6 để bước sang câu đầu tiên Q147 của Part 7), đồng hồ đếm ngược cần còn tối thiểu bao nhiêu phút?',
        options: [
          { key: 'A', text: 'Còn khoảng 57 phút (tức đã giải xong 46 câu Part 5 + Part 6 trong tối đa 18 phút)' },
          { key: 'B', text: 'Còn khoảng 35 phút (dành 40 phút đầu làm thật kỹ từng câu Part 5 và Part 6)' },
          { key: 'C', text: 'Còn khoảng 45 phút' },
          { key: 'D', text: 'Còn khoảng 25 phút' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Đáp án đúng là (A) "Còn khoảng 57 phút (tức đã giải xong 46 câu Part 5 + Part 6 trong tối đa 18 phút)". Để chinh phục trọn vẹn 54 câu đọc hiểu dài của Part 7 (10 bài đơn + 2 cụm bài kép + 3 cụm bài ba văn bản) mà không bị đánh lụi 10 câu cuối, thí sinh mục tiêu 495 RC bắt buộc giữ ngân sách trung bình ~1 phút/câu cho Part 7 cộng 2–3 phút rà phiếu (= 57 phút), nghĩa là khóa sổ Part 5 (10 phút) + Part 6 (8 phút) = tối đa 18 phút. Loại (B) vì nếu đốt tới 40 phút cho Part 5+6 thì chỉ còn 35 phút cho 54 câu Part 7 (~38 giây/câu dài), chắc chắn cháy giờ ở 3 bộ Triple Passages cuối đề; loại (C) vì còn 45 phút (tức mất 30 phút cho Part 5+6) vẫn thiếu khoảng 10–12 phút ở chặng nước rút Q186–Q200, khiến độ chính xác tụt khỏi ngưỡng 99/100; loại (D) vì còn 25 phút cho 54 câu đọc hiểu đồng nghĩa với việc bỏ dở gần một nửa Part 7.',
        trapSignal: 'Dành tới 30 phút cho Part 5+6 dẫn đến cháy giờ 15 câu cuối Part 7.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-r10-03',
        order: 3,
        passage: 'PRESS NOTE: Veridian Solar\'s Q3 installation volume rose 28 percent in commercial warehouses. Chief Engineer Tomas Novak, who joined Veridian from Prague Grid Corp in 2018, attributed the gain to pre-wired roof brackets that cut on-site labor from two days to six hours.',
        prompt: 'Theo chuẩn suy luận 1 bước của ETS, điều gì có căn cứ mạnh nhất về ông Tomas Novak?',
        options: [
          { key: 'A', text: 'Ông có ý định quay lại làm việc tại Prague vào cuối năm nay.' },
          { key: 'B', text: 'Ông là người trực tiếp phát minh ra tấm pin mặt trời đầu tiên của châu Âu.' },
          { key: 'C', text: 'Ông đã làm việc tại Veridian Solar hơn 5 năm.' },
          { key: 'D', text: 'Ông không hài lòng với đội ngũ kỹ thuật lắp đặt trước đây.' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đáp án đúng là (C) "Ông đã làm việc tại Veridian Solar hơn 5 năm.". Theo chuẩn suy luận 1 bước có bằng chứng trực tiếp của ETS: bản tin nêu rõ "Chief Engineer Tomas Novak, who joined Veridian from Prague Grid Corp in 2018, attributed the gain..." — ông gia nhập Veridian năm 2018 và hiện tại (Q3 hiện hành) vẫn là Kỹ sư trưởng của hãng, nên phép trừ thời gian trực tiếp khẳng định chắc chắn ông đã làm việc tại đây trên 5 năm. Loại (A) vì việc trước kia ông từng chuyển từ Prague Grid Corp sang không hề hàm ý ông định quay lại Prague vào cuối năm nay (suy diễn vô căn cứ); loại (B) vì ông chỉ ghi nhận mức tăng trưởng lắp đặt nhờ giá đỡ mái đấu dây sẵn ("pre-wired roof brackets"), không hề có dữ kiện nào nói ông phát minh tấm pin mặt trời đầu tiên của châu Âu; loại (D) vì việc rút ngắn thời gian nhân công lắp đặt từ 2 ngày xuống 6 giờ nhờ cải tiến giá đỡ kỹ thuật không đồng nghĩa với việc ông bất mãn với đội ngũ thợ trước đây.',
        trapSignal: 'Suy diễn quá đà từ chi tiết Prague hoặc thời gian thi công cũ.',
        timeTargetSeconds: 20,
      },
      {
        id: 'cp-r10-04',
        order: 4,
        prompt: 'Nếu đang ở câu Q128 (cuối Part 5) và gặp một câu từ vựng C1 có 2 phương án hoàn toàn xa lạ sau khi đã loại được 2 phương án sai, thao tác nào đúng kỷ luật chiến đấu 990 nhất?',
        options: [
          { key: 'A', text: 'Ngồi phân tích gốc từ Latin trong 3 phút cho tới khi chắc chắn 100% rồi mới sang Part 6.' },
          { key: 'B', text: 'Bỏ trống chưa chọn đáp án nào để cuối giờ quay lại điền sau.' },
          { key: 'C', text: 'Dịch lại từ đầu toàn bộ 27 câu Part 5 trước đó để tìm gợi ý.' },
          { key: 'D', text: 'Chốt ngay trong vòng 30 giây phương án khớp collocation tân ngữ hơn, đánh dấu Flag để nếu còn dư 2 phút cuối giờ sẽ xem lại, và chuyển sang Part 6 ngay lập tức.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Đáp án đúng là (D) "Chốt ngay trong vòng 30 giây phương án khớp collocation tân ngữ hơn, đánh dấu Flag để nếu còn dư 2 phút cuối giờ sẽ xem lại, và chuyển sang Part 6 ngay lập tức.". Khi đã loại được 2 phương án sai, xác suất chọn đúng theo cảm thức collocation đã từ 50% trở lên; kỷ luật cắt lỗ 30 giây vừa giữ nguyên cơ hội ăn điểm câu Q128 vừa bảo toàn ngân sách 57 phút cho 54 câu Part 7 phía trước. Loại (A) vì sa lầy 3 phút vào 1 câu từ vựng đơn lẻ sẽ cướp mất thời gian làm 3–4 câu đọc hiểu có bằng chứng rõ ràng ở cuối Part 7 (lỗ nặng về điểm kỳ vọng); loại (B) vì bỏ trống ô trả lời trên phiếu OMR cực kỳ nguy hiểm: dễ tô lệch dòng các câu kế tiếp từ Q129 trở đi hoặc mất trắng 50% cơ hội đúng nếu hết giờ chưa kịp quay lại; loại (C) vì 30 câu Part 5 là các câu đơn hoàn toàn độc lập về ngữ cảnh, đọc lại 27 câu trước không hề chứa gợi ý nào cho câu Q128 mà chỉ làm kiệt sức và vỡ trận thời gian.',
        trapSignal: 'Bỏ trống ô trả lời (nguy cơ lệch dòng hoặc mất trắng điểm khi hết giờ) hoặc đốt 3 phút vào 1 câu đơn.',
        timeTargetSeconds: 15,
      },
    ],
    bridgeToPractice: {
      targetPart: 7,
      partName: 'Part 7: Reading Comprehension',
      recommendedQuestionCount: 30,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=7&limit=30&mode=practice&filterMode=unseen',
      ctaText: 'Thực hành ngay 30 câu Marathon Đọc Hiểu 990',
    },
  },
];
