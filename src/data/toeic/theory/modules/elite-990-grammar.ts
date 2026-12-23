import type { TheoryLesson } from '../types';

/**
 * 6 Chuyên đề Ngữ Pháp & Từ Vựng Đỉnh Cao 900–990 (G07 -> G12)
 * Số hóa từ khung chương trình nâng cao:
 * - Hackers TOEIC Reading (David Cho) Ch.08, Ch.11, Ch.16-17, Ch.22 & Section 4 Collocations
 * - YBM TOEIC Reading 1000 & Cambridge Grammar and Vocabulary for the TOEIC Test
 * - Barron's TOEIC Premium (10th Edition) & ETS Official Format (Q101-Q146)
 */
export const elite990GrammarLessons: TheoryLesson[] = [
  // =========================================================================
  // LESSON G07: Inversion, Mandative Subjunctive & Ellipsis
  // =========================================================================
  {
    id: 'toeic-grammar-07-inversion-subjunctive-ellipsis',
    moduleId: 'grammar-foundation',
    slug: 'inversion-subjunctive-ellipsis',
    order: 7,
    title: 'Đảo Ngữ Điều Kiện, Giả Định Thức Pháp Lý & Tỉnh Lược Mệnh Đề (990)',
    englishTitle: 'Conditional Inversion, Mandative Subjunctive & Clause Ellipsis',
    targetPart: 5,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'Hackers TOEIC Reading (David Cho) - Ch.08 Subjunctives & Ch.22 Inversion',
      'Cambridge Grammar and Vocabulary for the TOEIC Test - Advanced Clauses',
      'YBM TOEIC RC 1000 - Part 5 High-Difficulty Syntax Traps',
    ],
    objectives: [
      'Nhận diện trong 3 giây 3 mẫu đảo ngữ điều kiện đầu câu (Should / Were / Had) trong văn bản hợp đồng và biên bản họp.',
      'Khóa chặt động từ nguyên mẫu không chia (V-inf / be + V3) sau các động từ và tính từ giả định thức bắt buộc.',
      'Giải mã cấu trúc đảo ngữ với trạng từ phủ định đầu câu (Under no circumstances, Not until, Only after) và tỉnh lược mệnh đề so sánh.',
    ],
    sections: [
      {
        id: 'g07-s1-inversion-subjunctive',
        order: 1,
        title: 'Hệ Công Thức Đảo Ngữ Điều Kiện & Giả Định Thức Bắt Buộc (Mandative Subjunctive)',
        sectionType: 'rules',
        contentMarkdown:
          'Ở phân khúc **900–990**, đề thi ETS hiếm khi đặt chữ `If` trực diện ở câu khó cuối Part 5 hoặc câu chốt Part 6. Thay vào đó, người ra đề đảo trợ động từ (`Should`, `Were`, `Had`) lên đầu câu hoặc kích hoạt **giả định thức pháp lý** khiến thí sinh 800 điểm bị bẫy chia thì theo chủ ngữ số ít.',
        formula: {
          pattern: 'Should + S + V-inf | Were + S + to V-inf | Had + S + V3 || Demand/Imperative + that + S + (not) V-inf / be V3',
          elements: [
            {
              symbol: 'Should / Were / Had',
              label: 'Đảo ngữ loại 1 / 2 / 3',
              explanation: 'Thay cho If: Should đi với V nguyên mẫu; Were đi với to V hoặc N/Adj; Had đi với V3/ed.',
              color: 'blue',
            },
            {
              symbol: 'Trigger + that',
              label: 'Kích hoạt giả định',
              explanation: 'stipulate, mandate, insist, recommend, urge, imperative, essential, vital + that',
              color: 'purple',
            },
            {
              symbol: '(not) V-inf / be V3',
              label: 'Động từ không chia',
              explanation: 'Luôn giữ nguyên mẫu (comply, be submitted) bất kể chủ ngữ số ít hay câu ở thì quá khứ.',
              color: 'emerald',
            },
          ],
          notes: 'Khi trạng từ phủ định đứng đầu câu (Under no circumstances, Seldom, Only after + mệnh đề phụ), mệnh đề chính bắt buộc đảo trợ động từ lên trước chủ ngữ.',
        },
        comparisonTable: {
          title: 'Ma Trận Đối Chiếu 5 Cấu Trúc Cú Pháp 990 Dễ Gây Mất Điểm',
          headers: ['Cấu trúc 990', 'Mẫu chuẩn trong đề ETS', 'Dấu hiệu khóa đáp án (3 giây)', 'Bẫy sai phổ biến'],
          rows: [
            {
              colValues: [
                'Đảo ngữ loại 1',
                'Should any issue arise, contact IT.',
                'Sau chủ ngữ là V nguyên mẫu; vế chính dùng mệnh lệnh hoặc will/may',
                'Chọn Were hoặc Had trước V nguyên mẫu',
              ],
              highlight: true,
              badge: 'Tần suất #1 Part 6',
            },
            {
              colValues: [
                'Đảo ngữ loại 2',
                'Were the bid to fail, we would re-tender.',
                'Sau chủ ngữ có cụm to + V-inf hoặc tính từ; vế chính có would + V-inf',
                'Quên chữ "to" khi chủ ngữ đi với động từ thường',
              ],
            },
            {
              colValues: [
                'Đảo ngữ loại 3',
                'Had the team audited earlier, losses would have dropped.',
                'Sau chủ ngữ là V3/ed (hoặc not + V3); vế chính có would have + V3',
                'Nhầm Had sở hữu với Had trợ động từ quá khứ hoàn thành',
              ],
              highlight: true,
            },
            {
              colValues: [
                'Giả định thức (Subjunctive)',
                'The charter stipulates that each vendor undergo vetting.',
                'Trước that có stipulate, mandate, insist, imperative, vital',
                'Chia undergoes hoặc was undergone theo thì câu trước',
              ],
              highlight: true,
              badge: 'Bẫy sát thủ 990',
            },
            {
              colValues: [
                'Đảo ngữ phủ định',
                'Under no circumstances are visitors allowed inside Vault B.',
                'Cụm phủ định mở đầu câu -> Aux/Be + S + V',
                'Giữ trật tự xuôi visitors are allowed',
              ],
            },
          ],
        },
      },
      {
        id: 'g07-s2-traps-examples',
        order: 2,
        title: 'Bẫy Lồng Phủ Định & Tỉnh Lược So Sánh Trong Văn Bản Pháp Lý',
        sectionType: 'traps',
        tipBox: {
          title: 'Quy Tắc Quét Ngược Từ Mệnh Đề Chính Sang Đầu Câu',
          type: 'shortcut',
          content:
            'Khi chỗ trống đứng đầu câu trước chủ ngữ (___ the shipment...), đừng nhìn đáp án trước. Nhìn thẳng vào động từ ngay sau chủ ngữ và động từ mệnh đề chính để khớp cặp công thức cố định.',
          keySignals: [
            'Thấy V-inf sau chủ ngữ + câu mệnh lệnh (please contact) -> Chọn ngay Should.',
            'Thấy V3/ed sau chủ ngữ + would have V3 ở mệnh đề chính -> Chọn ngay Had.',
            'Thấy that + S + ___ sau mandate/stipulate/imperative -> Chọn ngay V-inf hoặc be + V3.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Chia Thì & Số Ít Sau Động Từ Giả Định Pháp Lý',
          trapLevel: 'high_distractor',
          trapDescription:
            'ETS cố tình đặt động từ chính ở thì quá khứ (recommended, insisted, stipulated) và chủ ngữ sau "that" ở ngôi thứ 3 số ít để dụ thí sinh chọn động từ thêm -s hoặc chia quá khứ -ed.',
          distractorExample: {
            prompt: 'The external auditor insisted that the chief accountant _____ the travel expense ledger before Friday.',
            incorrectChoice: '(C) reconciles / (D) reconciled',
            correctChoice: '(A) reconcile',
            whyDistractorFails: 'Dù "insisted" ở quá khứ và "the chief accountant" là số ít, mệnh đề sau insist that bắt buộc dùng giả định thức nguyên mẫu không chia.',
          },
          antidote: 'Ghi nhớ nhóm từ khóa pháp lý "S-M-I-R-U" (Stipulate, Mandate, Insist, Recommend, Urge) + tính từ "I-E-V" (Imperative, Essential, Vital) -> khóa cứng V-inf / be + V3.',
        },
        examples: [
          {
            context: 'Internal Audit Memo',
            english: 'Should any discrepancy arise during the quarterly inventory count, supervisors must notify the comptroller immediately.',
            vietnamese: 'Nếu phát sinh bất kỳ sự chênh lệch nào trong quá trình kiểm kê hàng tồn kho quý, giám sát viên phải báo ngay cho kế toán trưởng.',
            analysis: 'Đảo ngữ câu điều kiện loại 1: Should + S (any discrepancy) + V-inf (arise) thay thế hoàn toàn cho If any discrepancy arises.',
            highlights: ['Should', 'arise', 'discrepancy'],
          },
          {
            context: 'Vendor Compliance Charter',
            english: 'The procurement policy stipulates that every subcontractor be vetted for cybersecurity compliance prior to onboarding.',
            vietnamese: 'Chính sách mua sắm quy định rằng mọi nhà thầu phụ phải được thẩm định tuân thủ an ninh mạng trước khi tiếp nhận.',
            analysis: 'Giả định thức bị động: stipulates that + S (every subcontractor) + be vetted (không dùng is vetted).',
            highlights: ['stipulates that', 'be vetted'],
          },
          {
            context: 'Customs Platform Report',
            english: 'The upgraded freight portal processes customs declarations twice as rapidly as the legacy system did.',
            vietnamese: 'Cổng vận tải nâng cấp xử lý tờ khai hải quan nhanh gấp đôi so với hệ thống cũ trước đây.',
            analysis: 'Tỉnh lược động từ trong so sánh: trợ động từ "did" thay thế cho cụm "processed customs declarations" ở quá khứ để tránh lặp từ.',
            highlights: ['twice as rapidly as', 'did'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g07-01',
        order: 1,
        prompt: '_____ the legal counsel not flagged the indemnity clause yesterday, the acquisition agreement would have been signed without protection.',
        options: [
          { key: 'A', text: 'Had' },
          { key: 'B', text: 'Should' },
          { key: 'C', text: 'Were' },
          { key: 'D', text: 'Unless' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Mệnh đề chính dùng "would have been signed" (điều kiện loại 3 trái ngược quá khứ) và sau chủ ngữ là "not flagged" (V3). Bắt buộc dùng đảo ngữ loại 3 với "Had" đầu câu (= If the legal counsel had not flagged).',
        trapSignal: 'Chữ not xen giữa chủ ngữ và V3 dễ làm thí sinh quên nhận diện cấu trúc Had + S + not + V3.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g07-02',
        order: 2,
        prompt: 'It is imperative that all prototype schematics _____ encrypted inside the isolated server outside laboratory hours.',
        options: [
          { key: 'A', text: 'are' },
          { key: 'B', text: 'remain' },
          { key: 'C', text: 'remained' },
          { key: 'D', text: 'remaining' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Cấu trúc giả định thức bắt buộc "It is imperative that + S + V-inf". Động từ liên kết "remain" giữ nguyên mẫu không chia, đi cùng tính từ phân từ "encrypted".',
        trapSignal: 'Bẫy chọn "are" theo chủ ngữ số nhiều schematics.',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-g07-03',
        order: 3,
        prompt: 'Under no circumstances _____ temporary contractors permitted to authorize wire transfers on behalf of the treasury unit.',
        options: [
          { key: 'A', text: 'is' },
          { key: 'B', text: 'do' },
          { key: 'C', text: 'are' },
          { key: 'D', text: 'have' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Cụm trạng ngữ phủ định "Under no circumstances" đứng đầu câu kích hoạt đảo ngữ trợ động từ lên trước chủ ngữ số nhiều "temporary contractors"; phía sau là bị động "permitted to authorize" nên cần động từ to be số nhiều "are".',
        trapSignal: 'Nhầm do hoặc is mà không kiểm tra cấu trúc bị động be permitted.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g07-04',
        order: 4,
        prompt: '_____ the municipal zoning board to reject our expansion blueprint, management would relocate the assembly hub to Hai Phong.',
        options: [
          { key: 'A', text: 'Should' },
          { key: 'B', text: 'Had' },
          { key: 'C', text: 'If' },
          { key: 'D', text: 'Were' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Sau chủ ngữ "the municipal zoning board" là cụm nguyên mẫu có to ("to reject") và mệnh đề chính dùng "would relocate" (điều kiện loại 2). Công thức đảo ngữ duy nhất khớp với "S + to V-inf" là "Were".',
        trapSignal: 'Nhầm Should (đi với V-inf không có to) với Were (đi với to V-inf).',
        timeTargetSeconds: 12,
      },
    ],
    bridgeToPractice: {
      targetPart: 5,
      partName: 'Part 5: Incomplete Sentences',
      recommendedQuestionCount: 30,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=5&limit=30&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 30 câu Part 5 Cú Pháp 990',
    },
  },

  // =========================================================================
  // LESSON G08: Participle Clauses, With + O + Participle & Quasi-Prepositions
  // =========================================================================
  {
    id: 'toeic-grammar-08-participles-quasi-prepositions',
    moduleId: 'grammar-foundation',
    slug: 'participles-quasi-prepositions',
    order: 8,
    title: 'Rút Gọn Phân Từ, Cấu Trúc Tuyệt Đối & Giới Từ Hóa C1 (Part 5 & 6)',
    englishTitle: 'Participle Reductions, Absolute Phrases & C1 Quasi-Prepositions',
    targetPart: 5,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'Hackers TOEIC Reading (David Cho) - Ch.11 Participles & Ch.16-17 Conjunctions vs. Prepositions',
      'Barron\'s TOEIC Premium 10th Edition - Part 5 Structural Modifiers',
    ],
    objectives: [
      'Phân biệt chính xác V-ing (chủ động), V-ed/V3 (bị động) và Having V3 (hoàn thành trước) trong mệnh đề phân từ rút gọn.',
      'Xử lý gọn cấu trúc tuyệt đối With + Tân ngữ + V-ing / V-ed thường xuất hiện trong báo cáo tài chính.',
      'Không bao giờ mắc bẫy cặp từ lưỡng tính Giới từ vs Liên từ cấp C1: given vs given that, provided that, notwithstanding, pending, barring, pursuant to.',
    ],
    sections: [
      {
        id: 'g08-s1-participle-absolutes',
        order: 1,
        title: 'Rút Gọn Mệnh Đề Phân Từ & Cấu Trúc Tuyệt Đối (With + Object + Participle)',
        sectionType: 'rules',
        contentMarkdown:
          'Khi hai vế câu có **cùng chủ ngữ**, mệnh đề phụ được rút gọn thành `V-ing` (nếu chủ ngữ tự thực hiện hành động, thường có tân ngữ theo sau) hoặc `V3/ed` (nếu chủ ngữ chịu tác động, thường theo sau bởi giới từ `by, in, at, with, to` hoặc trạng từ). Khi hai vế **khác chủ ngữ**, tiếng Anh thương mại dùng cấu trúc tuyệt đối `With + Danh từ + V-ing / V3`.',
        formula: {
          pattern: '[Conjunction] + V-ing (có O) / V3 (không O) , S + V || With + Noun + V-ing (chủ động) / V3 (bị động)',
          elements: [
            {
              symbol: 'V-ing + Object',
              label: 'Phân từ chủ động',
              explanation: 'Chủ ngữ mệnh đề chính trực tiếp tác động lên tân ngữ theo sau (e.g. Facing fierce competition, the firm...).',
              color: 'blue',
            },
            {
              symbol: 'V3/ed + Prep/Adv',
              label: 'Phân từ bị động',
              explanation: 'Chủ ngữ mệnh đề chính nhận tác động (e.g. Located near the port, the warehouse...).',
              color: 'emerald',
            },
            {
              symbol: 'With + N + V-ing/V3',
              label: 'Cấu trúc tuyệt đối',
              explanation: 'Không được điền động từ chia thì (is/was/are) sau With + Noun!',
              color: 'amber',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Phân Định Giới Từ C1 vs Liên Từ Mệnh Đề Trong TOEIC 990',
          headers: ['Từ khóa C1', 'Loại từ & Cấu trúc bắt buộc', 'Nghĩa thương mại chuẩn', 'Từ đồng nghĩa tương đương'],
          rows: [
            {
              colValues: ['given + Noun Phrase', 'Giới từ (+ Cụm danh từ)', 'Xét tới, dựa trên', 'considering / in light of + N'],
              highlight: true,
            },
            {
              colValues: ['given that + S + V', 'Liên từ (+ Mệnh đề có V chia thì)', 'Xét việc rằng', 'considering that / since + S + V'],
              highlight: true,
            },
            {
              colValues: ['notwithstanding + Noun', 'Giới từ (đứng trước hoặc sau N)', 'Bất chấp, mặc dù', 'despite / in spite of + N'],
              badge: 'C1 Legal',
            },
            {
              colValues: ['pending + Noun', 'Giới từ (+ Cụm danh từ)', 'Trong khi chờ đợi', 'awaiting / until + N'],
            },
            {
              colValues: ['barring + Noun', 'Giới từ (+ Cụm danh từ)', 'Trừ phi có, nếu không có', 'except for / unless there is + N'],
              badge: '990 Trap',
            },
            {
              colValues: ['provided (that) / supposing + S + V', 'Liên từ điều kiện (+ Mệnh đề)', 'Miễn là, với điều kiện là', 'as long as / on condition that'],
            },
          ],
        },
      },
      {
        id: 'g08-s2-quasi-prep-traps',
        order: 2,
        title: 'Hóa Giải Bẫy Ngoại Động Từ Không Có Tân Ngữ & Giới Từ Phân Từ',
        sectionType: 'traps',
        tipBox: {
          title: 'Mẹo Kiểm Tra Tân Ngữ Sau Chỗ Trống Trong 4 Giây',
          type: 'tip',
          content:
            'Với ngoại động từ (update, revise, enclose, attach, constrain, equip), nếu ngay sau chỗ trống KHÔNG có cụm danh từ làm tân ngữ mà là giới từ (by, with, in, for) hoặc dấu phẩy -> 99% chọn dạng phân từ bị động V3/ed.',
          keySignals: [
            'With + Danh từ + ___ -> Cấm chọn động từ chia thì (are/were/will); chỉ chọn V-ing hoặc V3.',
            'Sau chỗ trống là Cụm danh từ (không có động từ chia thì) -> Loại provided/unless/although, chọn given/pending/barring/notwithstanding.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Điền Động Từ Chia Thì Sau Cấu Trúc "With + Danh Từ"',
          trapLevel: 'high_distractor',
          trapDescription:
            'Thí sinh nhìn thấy cụm danh từ dài sau "With" (e.g., With raw material costs...) liền tưởng đó là chủ ngữ mệnh đề nên chọn động từ chia thì "are rising" hoặc "rose".',
          distractorExample: {
            prompt: 'With semiconductor shipments _____ by customs inspections, assembly lines operated at reduced capacity.',
            incorrectChoice: '(A) were delayed / (B) delaying',
            correctChoice: '(C) delayed',
            whyDistractorFails: '"With" là giới từ nên cụm theo sau không phải mệnh đề độc lập (loại were delayed); shipments chịu tác động bởi customs inspections nên dùng bị động "delayed".',
          },
          antidote: 'Khoanh tròn chữ "With" đầu câu: With + N + [chỉ được phép điền V-ing, V3/ed, Adj hoặc Cụm giới từ].',
        },
        examples: [
          {
            context: 'Quarterly Earnings Release',
            english: 'With operating margins expanding across Asia, the conglomerate raised its annual dividend forecast.',
            vietnamese: 'Với biên lợi nhuận vận hành đang mở rộng khắp châu Á, tập đoàn đã nâng dự báo cổ tức hằng năm.',
            analysis: 'Cấu trúc tuyệt đối chủ động: With + operating margins + expanding (nội động từ tăng/mở rộng dùng V-ing).',
            highlights: ['With', 'expanding'],
          },
          {
            context: 'Regulatory Filing',
            english: 'Barring unforeseen weather disruptions, the offshore wind turbine installation will conclude by November.',
            vietnamese: 'Nếu không có những gián đoạn thời tiết bất ngờ, việc lắp đặt tua-bin gió ngoài khơi sẽ hoàn tất trước tháng 11.',
            analysis: 'Giới từ phân từ C1 "Barring" + cụm danh từ (unforeseen weather disruptions) = Nếu không xảy ra.',
            highlights: ['Barring', 'unforeseen weather disruptions'],
          },
          {
            context: 'Contract Addendum',
            english: 'The licensing contract remains suspended pending formal clearance from the antitrust commission.',
            vietnamese: 'Hợp đồng cấp phép vẫn tạm dừng trong khi chờ phê duyệt chính thức từ ủy ban chống độc quyền.',
            analysis: 'Giới từ "pending" + cụm danh từ = trong lúc chờ đợi cái gì được giải quyết.',
            highlights: ['pending', 'formal clearance'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g08-01',
        order: 1,
        prompt: '_____ persistent supply-chain headwinds, the medical device manufacturer achieved record fourth-quarter exports.',
        options: [
          { key: 'A', text: 'Notwithstanding' },
          { key: 'B', text: 'Even though' },
          { key: 'C', text: 'Provided' },
          { key: 'D', text: 'Whereas' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Phía sau chỗ trống là cụm danh từ "persistent supply-chain headwinds" (không có động từ chia thì), mang nghĩa tương phản với "achieved record... exports". Chỉ "Notwithstanding" là giới từ nhượng bộ (= Despite); B, C, D đều là liên từ đòi hỏi mệnh đề S + V.',
        trapSignal: 'Nhầm Even though/Whereas đi được với cụm danh từ.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g08-02',
        order: 2,
        prompt: '_____ specifically for cold-chain pharmaceutical transport, the new insulated containers maintain sub-zero temperatures for 96 hours.',
        options: [
          { key: 'A', text: 'Engineering' },
          { key: 'B', text: 'Engineered' },
          { key: 'C', text: 'Engineers' },
          { key: 'D', text: 'To engineer' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Rút gọn mệnh đề phân từ cùng chủ ngữ "the new insulated containers". Các thùng cách nhiệt được thiết kế (bị động) và ngay sau chỗ trống không có tân ngữ mà là trạng từ + giới từ "specifically for..." -> chọn V3 "Engineered".',
        trapSignal: 'Chọn To engineer (chỉ mục đích nhưng sai chủ ngữ thực hiện hành động thiết kế).',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g08-03',
        order: 3,
        prompt: 'With final regulatory sign-off _____ next Tuesday, the biotech firm has scheduled its press briefing for Wednesday morning.',
        options: [
          { key: 'A', text: 'expects' },
          { key: 'B', text: 'is expected' },
          { key: 'C', text: 'expected' },
          { key: 'D', text: 'expecting' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Cấu trúc tuyệt đối "With + Noun (final regulatory sign-off) + Participle". Phê duyệt pháp lý được dự kiến (bị động) vào thứ Ba tới -> dùng quá khứ phân từ "expected"; tuyệt đối không dùng động từ chia thì "is expected" sau giới từ With.',
        trapSignal: 'Bẫy điền is expected vì tưởng sign-off là chủ ngữ câu.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-g08-04',
        order: 4,
        prompt: '_____ any last-minute objections from minority shareholders, the merger resolution will take effect on April 1.',
        options: [
          { key: 'A', text: 'Unless' },
          { key: 'B', text: 'Assuming' },
          { key: 'C', text: 'Provided' },
          { key: 'D', text: 'Barring' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Sau chỗ trống là cụm danh từ "any last-minute objections..." mang nghĩa "Trừ phi có / Nếu không có phản đối phút chót nào". Giới từ duy nhất khớp ngữ pháp và ngữ nghĩa là "Barring" (= Except for).',
        trapSignal: 'Chọn Unless (liên từ không đi trực tiếp với cụm danh từ không rút gọn).',
        timeTargetSeconds: 12,
      },
    ],
    bridgeToPractice: {
      targetPart: 5,
      partName: 'Part 5: Incomplete Sentences',
      recommendedQuestionCount: 30,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=5&limit=30&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 30 câu Part 5 Phân Từ & Giới Từ C1',
    },
  },

  // =========================================================================
  // LESSON G09: C1 Polysemy & Near-Synonym Traps
  // =========================================================================
  {
    id: 'toeic-grammar-09-c1-polysemy-traps',
    moduleId: 'grammar-foundation',
    slug: 'c1-polysemy-traps',
    order: 9,
    title: 'Giải Mã 20 Từ Đa Nghĩa (Polysemy) & Cặp Từ Dễ Nhầm Mức 990',
    englishTitle: 'C1 Business Polysemy & High-Difficulty Lexical Discrimination',
    targetPart: 5,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 25,
    textbookSources: [
      'YBM TOEIC Reading 1000 - Advanced Business Polysemy Bank',
      'Barron\'s TOEIC Essential Words - Secondary Corporate Meanings',
      'ETS Official TOEIC Practice Sets - Vocabulary-in-Context Items',
    ],
    objectives: [
      'Loại bỏ phản xạ dịch nghĩa sơ cấp (nghĩa trường học) để kích hoạt ngay nghĩa thương mại/pháp lý thứ cấp của 20 từ đa nghĩa hay ra thi nhất.',
      'Phân biệt dứt điểm các bộ tứ từ gần âm/gần nghĩa: waive vs wave, defray vs delay, commensurate vs consecutive, observe vs watch.',
    ],
    sections: [
      {
        id: 'g09-s1-polysemy-matrix',
        order: 1,
        title: 'Từ Điển 20 Từ Đa Nghĩa (Polysemy) Quyết Định Điểm Số 950–990',
        sectionType: 'comparison',
        contentMarkdown:
          'Thí sinh 750–850 điểm thường biết nghĩa phổ thông của từ (`address` = địa chỉ, `observe` = quan sát, `retire` = nghỉ hưu, `table` = cái bàn), nhưng lại bế tắc khi ETS dùng những từ này với **nghĩa động từ điều hành hoặc pháp lý**. Dưới đây là bảng đối chiếu cốt lõi bắt buộc thuộc lòng:',
        comparisonTable: {
          title: 'Ma Trận Nghĩa Phổ Thông vs Nghĩa Khảo Thí ETS 990',
          headers: ['Từ vựng', 'Nghĩa sơ cấp (Bẫy dịch thô)', 'Nghĩa ETS 990 (Thương mại / Pháp lý)', 'Collocation chuẩn trong đề thi'],
          rows: [
            {
              colValues: ['address (v)', 'địa chỉ nhà', 'giải quyết (vấn đề) / phát biểu trước hội nghị', 'address a bottleneck / address the delegates'],
              highlight: true,
            },
            {
              colValues: ['observe (v)', 'quan sát, nhìn', 'tuân thủ (quy định, luật) / kỷ niệm (ngày lễ)', 'observe safety regulations / observe a holiday'],
              highlight: true,
              badge: 'Hay hỏi Part 7',
            },
            {
              colValues: ['honor (v)', 'danh dự', 'chấp nhận thanh toán (voucher/séc) / giữ đúng cam kết', 'honor an expired coupon / honor a warranty'],
              highlight: true,
            },
            {
              colValues: ['yield (v / n)', 'nhường đường', 'mang lại (lợi nhuận, kết quả) / tỷ suất sinh lời', 'yield substantial savings / bond yield'],
            },
            {
              colValues: ['retire (v)', 'nghỉ hưu', 'thu hồi, ngừng sử dụng (sản phẩm cũ/nợ)', 'retire outdated software / retire a debt'],
              badge: '990 Polysemy',
            },
            {
              colValues: ['second (v)', 'thứ hai / giây', 'tán thành một đề xuất trong cuộc họp; biệt phái nhân sự', 'second a motion / be seconded to Tokyo'],
            },
            {
              colValues: ['tender (v / n)', 'mềm mại', 'nộp (đơn từ chức, hồ sơ thầu) / gói thầu', 'tender a resignation / competitive tender'],
              highlight: true,
            },
            {
              colValues: ['underwrite (v)', 'viết bên dưới', 'bảo lãnh tài chính, tài trợ chi phí rủi ro', 'underwrite the symposium / underwrite an IPO'],
            },
            {
              colValues: ['waive (v) / defray (v)', 'vẫy tay / trì hoãn (nhầm âm)', 'miễn bỏ (phí, yêu cầu) / trang trải, bù đắp (chi phí)', 'waive the late fee / defray relocation costs'],
              highlight: true,
              badge: 'Cặp vàng tài chính',
            },
            {
              colValues: ['instrument (n) / minute (n/adj)', 'nhạc cụ / phút', 'văn kiện pháp lý, công cụ / biên bản họp (minutes); cực nhỏ', 'legal instrument / meeting minutes / minute crack'],
            },
          ],
        },
      },
      {
        id: 'g09-s2-polysemy-traps',
        order: 2,
        title: 'Chiến Thuật Khớp Tân Ngữ (Object-Verb Pairing) Cho Câu Từ Vựng C1',
        sectionType: 'traps',
        formula: {
          pattern: 'Identify Target Object (fee / regulation / coupon / resignation) -> Lock Exact Executive Verb',
          elements: [
            {
              symbol: 'fee / requirement',
              label: 'Phí hoặc điều kiện',
              explanation: 'Đi với waive (miễn bỏ) hoặc impose (áp đặt).',
              color: 'blue',
            },
            {
              symbol: 'cost / expense',
              label: 'Chi phí phát sinh',
              explanation: 'Đi với defray, offset, incur (phát sinh) hoặc reimburse (hoàn trả).',
              color: 'emerald',
            },
            {
              symbol: 'policy / law',
              label: 'Quy chế, luật định',
              explanation: 'Đi với observe, comply with, adhere to, abide by.',
              color: 'purple',
            },
          ],
        },
        tipBox: {
          title: 'Đừng Dịch Chủ Ngữ — Hãy Dịch Cụm Động Từ + Tân Ngữ',
          type: 'shortcut',
          content:
            'Trong 90% câu từ vựng mức 900+, đáp án đúng nằm ở sự kết hợp tự nhiên giữa Động từ và Tân ngữ ngay phía sau (collocational restriction). Hãy nhìn tân ngữ trước rồi chọn động từ đi cặp với nó.',
          keySignals: [
            'Tân ngữ là "a warranty / a coupon / a contract" -> Chọn honor.',
            'Tân ngữ là "one\'s resignation / a formal bid" -> Chọn tender.',
            'Tân ngữ là "relocation expenses" -> Chọn defray hoặc reimburse.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Loại Nhầm Đáp Án Đúng Vì Dịch Theo Nghĩa Đời Thường',
          trapLevel: 'subtle',
          trapDescription:
            'Khi gặp câu "All contractors must _____ local noise ordinances", thí sinh thấy (B) observe liền gạch bỏ vì dịch là "quan sát tiếng ồn" và chọn nhầm (A) watch over hoặc (C) listen.',
          distractorExample: {
            prompt: 'Even though the promotional voucher expired yesterday, the store manager agreed to _____ it for the loyal customer.',
            incorrectChoice: '(A) admire / (C) celebrate',
            correctChoice: '(B) honor',
            whyDistractorFails: 'Trong thương mại, "honor a voucher/coupon/check" nghĩa là chấp nhận giá trị thanh toán của phiếu/séc đó.',
          },
          antidote: 'Khi một từ quen thuộc xuất hiện trong ngữ cảnh tài chính/hợp đồng mà nghĩa phổ thông nghe vô lý, đó gần như chắc chắn là đáp án đa nghĩa C1!',
        },
        examples: [
          {
            context: 'Executive Board Minutes',
            english: 'Ms. Lindqvist tendered her resignation as chief operating officer to lead a clean-energy startup.',
            vietnamese: 'Bà Lindqvist đã đệ trình đơn từ chức giám đốc vận hành để dẫn dắt một công ty khởi nghiệp năng lượng sạch.',
            analysis: 'Cụm cố định trang trọng: tender one\'s resignation = nộp đơn từ chức chính thức.',
            highlights: ['tendered her resignation'],
          },
          {
            context: 'Corporate Sponsorship',
            english: 'A consortium of regional banks agreed to underwrite the annual maritime trade exposition.',
            vietnamese: 'Một liên danh các ngân hàng khu vực đã đồng ý bảo lãnh tài trợ chi phí cho triển lãm thương mại hàng hải thường niên.',
            analysis: 'Động từ underwrite = cam kết tài trợ hoặc bảo lãnh rủi ro tài chính cho dự án/sự kiện.',
            highlights: ['underwrite'],
          },
          {
            context: 'HR Relocation Policy',
            english: 'The company provides a lump-sum allowance of $4,000 to help defray moving expenses for transferred engineers.',
            vietnamese: 'Công ty cấp khoản phụ cấp trọn gói 4.000 đô la để giúp trang trải chi phí chuyển chỗ ở cho các kỹ sư luân chuyển.',
            analysis: 'Động từ C1 defray (costs/expenses) = cung cấp tiền để thanh toán, bù đắp một phần chi phí.',
            highlights: ['defray moving expenses'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g09-01',
        order: 1,
        prompt: 'The telecommunications carrier agreed to _____ the early-termination fee for subscribers relocating outside its coverage area.',
        options: [
          { key: 'A', text: 'wave' },
          { key: 'B', text: 'waive' },
          { key: 'C', text: 'weigh' },
          { key: 'D', text: 'wake' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Collocation chuẩn trong hợp đồng dịch vụ: "waive a fee / requirement" = miễn bỏ một khoản phí hoặc yêu cầu. (A) wave là từ đồng âm bẫy (vẫy tay).',
        trapSignal: 'Bẫy từ đồng âm waive (/weɪv/ - miễn phí) và wave (/weɪv/ - vẫy tay, làn sóng).',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-g09-02',
        order: 2,
        prompt: 'All municipal laboratories must strictly _____ federal biosecurity protocols when shipping diagnostic samples.',
        options: [
          { key: 'A', text: 'glance' },
          { key: 'B', text: 'witness' },
          { key: 'C', text: 'observe' },
          { key: 'D', text: 'behold' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Đi với tân ngữ "federal biosecurity protocols" (các quy chuẩn an toàn sinh học), động từ "observe" mang nghĩa pháp lý C1 là tuân thủ nghiêm ngặt (= comply with / adhere to), không mang nghĩa nhìn ngắm như A, B, D.',
        trapSignal: 'Loại nhầm observe vì tưởng chỉ có nghĩa là quan sát bằng mắt.',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g09-03',
        order: 3,
        prompt: 'Following the rollout of its cloud platform, the bank plans to _____ its twenty-year-old mainframe billing software in December.',
        options: [
          { key: 'A', text: 'retire' },
          { key: 'B', text: 'resign' },
          { key: 'C', text: 'recruit' },
          { key: 'D', text: 'rehearse' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Ngoại động từ "retire" khi đi với tân ngữ thiết bị, máy bay hoặc phần mềm cũ ("retire legacy software/equipment") có nghĩa là ngừng vận hành, loại biên hệ thống cũ. "resign" chỉ dùng cho người tự từ chức.',
        trapSignal: 'Tưởng retire chỉ dùng cho nhân sự nghỉ hưu.',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-g09-04',
        order: 4,
        prompt: 'Proceeds from the charity gala will help _____ the operational costs of three community health clinics.',
        options: [
          { key: 'A', text: 'detain' },
          { key: 'B', text: 'deflect' },
          { key: 'C', text: 'deplete' },
          { key: 'D', text: 'defray' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Cụm từ tài chính C1 "defray operational costs" nghĩa là trang trải, chi trả chi phí hoạt động. (C) deplete là làm cạn kiệt (ngược nghĩa với help).',
        trapSignal: 'Bẫy 4 động từ cùng tiền tố de- (detain, deflect, deplete, defray).',
        timeTargetSeconds: 15,
      },
    ],
    bridgeToPractice: {
      targetPart: 5,
      partName: 'Part 5: Incomplete Sentences',
      recommendedQuestionCount: 30,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=5&limit=30&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 30 câu Từ Đa Nghĩa Part 5',
    },
  },

  // =========================================================================
  // LESSON G10: Executive Collocations, Prepositional Idioms & Phrasal Verbs
  // =========================================================================
  {
    id: 'toeic-grammar-10-executive-collocations-idioms',
    moduleId: 'grammar-foundation',
    slug: 'executive-collocations-idioms',
    order: 10,
    title: '24 Cụm Collocation Điều Hành, Giới Từ Cố Định & Phrasal Verbs 990',
    englishTitle: 'Executive Collocations, Prepositional Phrases & Phrasal Verb Traps',
    targetPart: 5,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'Hackers TOEIC Reading (David Cho) - Section 4 Collocations (Ch.01-05)',
      'Cambridge Grammar and Vocabulary for the TOEIC Test - Business Idioms',
      'ETS Official TOEIC Practice Sets - Prepositional Idioms',
    ],
    objectives: [
      'Khóa đáp án trong 5 giây nhờ giới từ đi kèm cố định phía sau chỗ trống (with, upon, to, of, for).',
      'Thuộc lòng 12 cụm tính từ/giới từ điều hành và 12 phrasal verbs phân hóa điểm 900–990.',
    ],
    sections: [
      {
        id: 'g10-s1-collocation-locks',
        order: 1,
        title: 'Khóa Đáp Án Bằng Giới Từ Neo (Prepositional Anchor Matrix)',
        sectionType: 'comparison',
        contentMarkdown:
          'Trong Part 5 & Part 6, nhiều câu có 4 tính từ hoặc động từ mang nghĩa tiếng Việt gần giống nhau, nhưng **chỉ duy nhất 1 phương án ghép được với giới từ đứng ngay sau chỗ trống**. Đây là vũ khí ăn điểm tuyệt đối không tốn thời gian dịch cả câu:',
        formula: {
          pattern: 'Blank [ _____ ] + Anchor Preposition (with / upon / to / of) -> Instant Collocation Match',
          elements: [
            {
              symbol: '... + WITH',
              label: 'Đi với WITH',
              explanation: 'commensurate with (tương xứng với), in compliance with, compatible with, affiliated with',
              color: 'blue',
            },
            {
              symbol: '... + ON / UPON',
              label: 'Đi với ON / UPON',
              explanation: 'contingent upon (phụ thuộc vào điều kiện), incumbent upon (là bổn phận của)',
              color: 'emerald',
            },
            {
              symbol: '... + TO',
              label: 'Đi với TO (giới từ!)',
              explanation: 'be privy to (được biết thông tin mật), conducive to, subject to, tantamount to, prior to',
              color: 'purple',
            },
          ],
        },
        comparisonTable: {
          title: '20 Cụm Collocation & Phrasal Verbs Cấp Độ 990 Trọng Tâm',
          headers: ['Cụm Collocation / Phrasal Verb', 'Nghĩa chuẩn xác trong ETS', 'Giới từ / Tân ngữ đi kèm', 'Bẫy nhầm lẫn'],
          rows: [
            {
              colValues: ['commensurate with', 'tương xứng, tỷ lệ thuận với (lương theo kinh nghiệm)', 'salary commensurate with experience', 'Nhầm với comparable to'],
              highlight: true,
              badge: 'Kinh điển tuyển dụng',
            },
            {
              colValues: ['contingent on / upon', 'tùy thuộc vào điều kiện gì xảy ra trước', 'approval contingent upon inspection', 'Nhầm với confident of'],
              highlight: true,
            },
            {
              colValues: ['at the discretion of', 'tùy theo toàn quyền quyết định của ai', 'bonuses at the discretion of the board', 'Nhầm giới từ at thành in/by'],
            },
            {
              colValues: ['be privy to + Noun', 'được tiếp cận/biết thông tin nội bộ kín', 'only executives privy to the bid', 'Tưởng to là nguyên mẫu to V'],
              badge: 'C1 Idiom',
            },
            {
              colValues: ['in lieu of / by virtue of', 'thay vì / nhờ vào căn cứ hoặc tư cách gì', 'time off in lieu of overtime pay', 'Nhầm nghĩa gốc của lieu'],
              highlight: true,
            },
            {
              colValues: ['earmark (funds) for', 'phân bổ, dành riêng ngân sách cho mục đích gì', 'capital earmarked for R&D', 'Dịch đen là đánh dấu tai'],
            },
            {
              colValues: ['stave off / ward off', 'ngăn chặn, đẩy lùi (phá sản, suy thoái, đình công)', 'measures to stave off insolvency', 'Nhầm với call off (hủy bỏ)'],
              highlight: true,
            },
            {
              colValues: ['iron out / phase out', 'giải quyết êm đẹp (khúc mắc nhỏ) / loại bỏ dần theo lộ trình', 'iron out contractual details / phase out plastic', 'Nhầm phase out với phase in'],
            },
          ],
        },
      },
      {
        id: 'g10-s2-phrasal-traps',
        order: 2,
        title: 'Bẫy Giới Từ "To" Đóng Vai Trò Giới Từ (+ V-ing / Noun)',
        sectionType: 'traps',
        tipBox: {
          title: '7 Cụm Kết Thúc Bằng "TO" Nhưng Bắt Buộc Cộng V-ing / Danh Từ',
          type: 'warning',
          content:
            'Đừng máy móc điền V nguyên mẫu sau chữ "to"! Trong 7 cụm cố định sau đây, "to" là GIỚI TỪ nên theo sau phải là V-ing hoặc Cụm danh từ:',
          keySignals: [
            'look forward to + V-ing | be committed / dedicated / devoted to + V-ing',
            'be accustomed / used to + V-ing | object to + V-ing',
            'with a view to + V-ing (với mục đích) | prior to / subsequent to + V-ing / Noun',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Điền V Nguyên Mẫu Sau "dedicated to / committed to / with a view to"',
          trapLevel: 'high_distractor',
          trapDescription:
            'ETS đặt các động từ nguyên mẫu rất hợp nghĩa ngay sau chữ "to" trong cụm "committed to ____ carbon emissions" khiến thí sinh làm nhanh chọn ngay "reduce" thay vì "reducing".',
          distractorExample: {
            prompt: 'The task force was formed with a view to _____ cross-border customs clearance.',
            incorrectChoice: '(A) streamline',
            correctChoice: '(C) streamlining',
            whyDistractorFails: 'Trong cụm "with a view to" (= in order to), chữ "to" là giới từ, bắt buộc theo sau là danh động từ V-ing hoặc cụm danh từ.',
          },
          antidote: 'Thấy dedicated/committed/devoted/object/with a view + to -> khóa ngay V-ing hoặc Danh từ!',
        },
        examples: [
          {
            context: 'Executive Job Posting',
            english: 'Starting compensation will be commensurate with the candidate\'s regional management track record.',
            vietnamese: 'Mức đãi ngộ khởi điểm sẽ tương xứng với thành tích quản lý khu vực của ứng viên.',
            analysis: 'Tính từ C1 commensurate luôn khóa chặt với giới từ with.',
            highlights: ['commensurate with'],
          },
          {
            context: 'M&A Term Sheet',
            english: 'Final closing of the transaction remains contingent upon antitrust approval in the European Union.',
            vietnamese: 'Việc hoàn tất giao dịch cuối cùng vẫn phụ thuộc vào điều kiện được phê duyệt chống độc quyền tại Liên minh Châu Âu.',
            analysis: 'Cụm contingent upon = chỉ xảy ra nếu điều kiện theo sau được đáp ứng.',
            highlights: ['contingent upon'],
          },
          {
            context: 'Municipal Budget Notice',
            english: 'Over twelve million dollars has been earmarked for upgrading suburban commuter rail stations.',
            vietnamese: 'Hơn 12 triệu đô la đã được phân bổ riêng cho việc nâng cấp các nhà ga đường sắt ngoại ô.',
            analysis: 'be earmarked for + V-ing / Noun = được khoanh vùng ngân sách riêng cho mục tiêu cụ thể.',
            highlights: ['earmarked for'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g10-01',
        order: 1,
        prompt: 'The starting salary for the chief risk officer role is _____ with the applicant\'s regulatory credentials and prior banking tenure.',
        options: [
          { key: 'A', text: 'commensurate' },
          { key: 'B', text: 'equivalent' },
          { key: 'C', text: 'dependent' },
          { key: 'D', text: 'responsive' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Ngay sau chỗ trống là giới từ "with" trong ngữ cảnh tiền lương tương xứng với năng lực. Chỉ "commensurate" đi với "with" (equivalent/responsive đi với to; dependent đi với on/upon).',
        trapSignal: 'Chọn equivalent mà quên kiểm tra giới từ with phía sau.',
        timeTargetSeconds: 8,
      },
      {
        id: 'cp-g10-02',
        order: 2,
        prompt: 'Negotiators from both airlines met in Geneva yesterday to _____ the remaining scheduling details of their code-share alliance.',
        options: [
          { key: 'A', text: 'step down' },
          { key: 'B', text: 'iron out' },
          { key: 'C', text: 'fall through' },
          { key: 'D', text: 'turn down' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Phrasal verb "iron out (details/differences/problems)" nghĩa là thảo luận tháo gỡ, giải quyết êm đẹp các vướng mắc còn lại. (A) từ chức, (C) thất bại/đổ bể (nội động từ), (D) từ chối.',
        trapSignal: 'Nhầm fall through (thương vụ đổ bể, không có tân ngữ).',
        timeTargetSeconds: 12,
      },
      {
        id: 'cp-g10-03',
        order: 3,
        prompt: 'Only three senior partners were _____ to the confidential valuation report prior to Monday\'s public announcement.',
        options: [
          { key: 'A', text: 'familiar' },
          { key: 'B', text: 'aware' },
          { key: 'C', text: 'privy' },
          { key: 'D', text: 'eligible' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Sau chỗ trống là giới từ "to" + thông tin bảo mật ("the confidential valuation report"). Cụm C1 duy nhất đúng cả giới từ lẫn nghĩa là "be privy to" (được phép biết thông tin mật). familiar đi với with, aware đi với of, eligible đi với for.',
        trapSignal: 'Chọn aware hoặc familiar theo nghĩa tiếng Việt mà bỏ sót giới từ to.',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-g10-04',
        order: 4,
        prompt: 'The logistics conglomerate restructured its short-term credit lines with a view to _____ a liquidity crunch during peak season.',
        options: [
          { key: 'A', text: 'stave off' },
          { key: 'B', text: 'staves off' },
          { key: 'C', text: 'staved off' },
          { key: 'D', text: 'staving off' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Trong cấu trúc "with a view to" (nhằm mục đích), chữ "to" là giới từ nên động từ theo sau bắt buộc chia V-ing: "staving off" (ngăn chặn, đẩy lùi khủng hoảng thanh khoản).',
        trapSignal: 'Điền nguyên mẫu stave off sau chữ to.',
        timeTargetSeconds: 10,
      },
    ],
    bridgeToPractice: {
      targetPart: 5,
      partName: 'Part 5: Incomplete Sentences',
      recommendedQuestionCount: 30,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=5&limit=30&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 30 câu Collocations & Idioms 990',
    },
  },

  // =========================================================================
  // LESSON G11: Part 6 Sentence Insertion & Discourse Cohesion Traps
  // =========================================================================
  {
    id: 'toeic-grammar-11-part6-discourse-cohesion',
    moduleId: 'grammar-foundation',
    slug: 'part6-discourse-cohesion',
    order: 11,
    title: 'Khóa Liên Kết Diễn Ngôn & Điền Câu Nguyên Vẹn Part 6 (16/16 Đúng)',
    englishTitle: 'Part 6 Sentence Insertion, Anaphora & Cross-Sentence Cohesion',
    targetPart: 6,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 20,
    textbookSources: [
      'ETS Official Guide to the TOEIC Test - Updated Part 6 Sentence Insertion',
      'Hackers TOEIC Reading - Part 6 Text Completion Discourse Strategies',
    ],
    objectives: [
      'Đạt tuyệt đối 16/16 câu Part 6 trong vòng tối đa 8 phút bằng kỹ thuật bắt mỏ neo quy chiếu (anaphoric hooks).',
      'Tránh bẫy chọn thì câu đơn trong Part 6 bằng cách đối chiếu trục thời gian của đoạn văn trước và sau.',
    ],
    sections: [
      {
        id: 'g11-s1-anaphora-locks',
        order: 1,
        title: '3 Mỏ Neo Giải Quyết 100% Câu Điền Nguyên Câu (Sentence Insertion) Trong Part 6',
        sectionType: 'rules',
        contentMarkdown:
          'Mỗi đoạn văn Part 6 (Q131–146) luôn có **1 câu hỏi bắt chọn cả một câu văn hoàn chỉnh** trong 4 phương án A/B/C/D. Đáp án đúng không bao giờ đứng cô lập mà luôn cài **mỏ neo hai chiều** nối câu liền trước và câu liền sau:',
        formula: {
          pattern: 'Preceding Sentence [Antecedent Noun] <-> Inserted Sentence [This / Such / They / Polarity Pivot] <-> Following Sentence [Consequence]',
          elements: [
            {
              symbol: 'Anaphora Hook',
              label: 'Từ quy chiếu ngược',
              explanation: 'Each of them, These measures, Such delays, Do so, It must be reserved...',
              color: 'blue',
            },
            {
              symbol: 'Polarity Pivot',
              label: 'Trục đảo hoặc nối logic',
              explanation: 'However (thêm điều kiện giới hạn), As a result / Accordingly (hệ quả), In doing so (kết quả của thao tác).',
              color: 'amber',
            },
            {
              symbol: 'Forward Bridge',
              label: 'Cầu nối sang câu sau',
              explanation: 'Nếu câu sau bắt đầu bằng "Each of them...", câu điền vào BẮT BUỘC phải giới thiệu một danh từ số nhiều!',
              color: 'emerald',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Giải Mã Từ Nối Liên Câu (Conjunctive Adverbs) Trong Part 6',
          headers: ['Nhóm quan hệ logic', 'Trạng từ liên kết ETS hay hỏi', 'Mạch ý Câu Trước -> Câu Sau', 'Bẫy sai điển hình'],
          rows: [
            {
              colValues: ['Hệ quả / Tuân theo yêu cầu', 'Accordingly / Consequently / Hence / Thus', 'Khách yêu cầu / Sự cố xảy ra -> Hành động điều chỉnh tương ứng', 'Nhầm Accordingly với Similarly'],
              highlight: true,
            },
            {
              colValues: ['Nhượng bộ / Rào điều kiện', 'Nevertheless / Even so / However / Nonetheless', 'Tin tốt (Thang hàng vẫn mở) -> Rào cản (Tuy nhiên phải đặt trước)', 'Chọn Moreover khi câu sau là điều kiện hạn chế'],
              highlight: true,
            },
            {
              colValues: ['Bổ sung cùng chiều', 'Furthermore / Moreover / In addition / Likewise', 'Lợi ích số 1 -> Lợi ích số 2 cùng đối tượng', 'Dùng khi 2 câu trái cực cảm xúc'],
            },
            {
              colValues: ['Đổi phương án thay thế', 'Alternatively / Instead / Otherwise', 'Phương án A bị kẹt (Instead) / Đưa thêm lựa chọn B (Alternatively) / Cảnh báo nếu không làm (Otherwise)', 'Nhầm Instead với Otherwise'],
              badge: '990 High-Yield',
            },
          ],
        },
      },
      {
        id: 'g11-s2-tense-shift-traps',
        order: 2,
        title: 'Bẫy Chuyển Thì Xuyên Đoạn (Cross-Paragraph Tense Shift)',
        sectionType: 'traps',
        tipBox: {
          title: 'Đọc Câu Ngay Sau Chỗ Trống Trước Khi Chốt Câu Điền Vào!',
          type: 'shortcut',
          content:
            'Sai lầm lớn nhất ở Part 6 là chỉ đọc từ đầu bài tới chỗ trống rồi chọn ngay. Trong 50% câu điền câu, manh mối quyết định (như đại từ "Each of them", "This option", "For that reason") nằm ở CÂU NGAY PHÍA SAU chỗ trống!',
          keySignals: [
            'Câu sau có "Each of them / Both options" -> Câu điền vào phải giới thiệu danh từ số nhiều tương ứng.',
            'Câu trống là câu cuối cùng của hướng dẫn lắp đặt/quy trình -> Chọn câu hướng dẫn tháo dỡ, bảo quản hoặc liên hệ hỗ trợ.',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Phương Án Lặp Lại Từ Khóa Chủ Đề Nhưng Mâu Thuẫn Chi Tiết',
          trapLevel: 'high_distractor',
          trapDescription:
            'ETS rất thích viết 3 phương án nhiễu dùng đúng từ vựng chủ đề của bài (ví dụ bài nói về lắp kệ trưng bày có đèn pin sạc thì đáp án nhiễu viết "Thợ điện sẽ nối đèn vào ổ cắm tường").',
          distractorExample: {
            prompt: 'Đoạn văn nêu: "The lights are powered by a rechargeable battery pack, so no outlet is needed. One person can set it up in ten minutes. [134]"',
            incorrectChoice: '(A) An electrician will need to connect the lights to an outlet.',
            correctChoice: '(D) To take it down, simply follow these steps in reverse order.',
            whyDistractorFails: 'Dù (A) chứa từ khóa "lights" và "outlet", nó mâu thuẫn trực tiếp với mệnh đề "no outlet is needed" vừa nêu ở câu trước.',
          },
          antidote: 'Kiểm tra 2 tiêu chí: (1) Khớp đại từ quy chiếu với câu trước/sau và (2) Tuyệt đối không mâu thuẫn thông tin thực tế trong đoạn.',
        },
        examples: [
          {
            context: 'Tailoring Order Email (Crawled ETS Format)',
            english: 'We would be happy to make your suit from a similar fabric. I have attached photographs of three fabrics in the same shade. Each of them has the same weight and finish as your original choice.',
            vietnamese: 'Chúng tôi sẵn lòng may bộ vest của bà từ loại vải tương tự. Tôi đã đính kèm ảnh của ba mẫu vải cùng tông màu. Mỗi mẫu trong số đó đều có cùng định lượng và độ hoàn thiện như lựa chọn ban đầu.',
            analysis: 'Cụm "three fabrics" ở câu chèn vào là tiền ngữ bắt buộc để đại từ "Each of them" ở câu kế tiếp có đối tượng quy chiếu hợp lệ.',
            highlights: ['three fabrics', 'Each of them'],
          },
          {
            context: 'Building Maintenance Notice',
            english: 'The freight elevator at the rear of the building will remain available for moving heavy equipment. However, it must be reserved in advance through the management office.',
            vietnamese: 'Thang máy chở hàng phía sau tòa nhà vẫn sẽ mở cho việc vận chuyển thiết bị nặng. Tuy nhiên, thang này phải được đặt lịch trước qua văn phòng ban quản lý.',
            analysis: 'Đại từ "it" quy chiếu chính xác về "The freight elevator", còn "However" bổ sung điều kiện ràng buộc cho quyền sử dụng vừa nêu.',
            highlights: ['The freight elevator', 'However, it'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g11-01',
        order: 1,
        passage: 'MEMO: Beginning February 10, all visitors to the Halvorsen Research Campus must wear a security badge throughout their stay. These measures are being introduced to protect confidential laboratory data. [ _____ ] Similar protocols have already been adopted at our Rotterdam facility.',
        prompt: 'Choose the best sentence to complete the blank in the memo.',
        options: [
          { key: 'A', text: 'They will also bring our domestic campus in line with updated international ISO standards.' },
          { key: 'B', text: 'Visitors were previously allowed to download confidential laboratory data.' },
          { key: 'C', text: 'The cafeteria menu on campus will be revised next month.' },
          { key: 'D', text: 'Only Rotterdam employees are required to return badges at reception.' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Đại từ "They" đầu phương án (A) quy chiếu hoàn hảo cho danh từ số nhiều "These measures" ở câu trước; từ "also" bổ sung lý do thứ hai của quy định mới trước khi câu sau dẫn chứng cơ sở Rotterdam.',
        trapSignal: 'Chọn (B) hoặc (D) vì thấy lặp lại chữ confidential data / Rotterdam nhưng sai sự thật.',
        timeTargetSeconds: 25,
      },
      {
        id: 'cp-g11-02',
        order: 2,
        passage: 'Dear Mr. Becker, The titanium valves you ordered are temporarily back-ordered at our Munich foundry until May 18. [ _____ ], your consolidated shipment will depart on May 20 rather than May 6.',
        prompt: 'Choose the best transition expression for the blank.',
        options: [
          { key: 'A', text: 'Even so' },
          { key: 'B', text: 'In contrast' },
          { key: 'C', text: 'Consequently' },
          { key: 'D', text: 'Otherwise' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Việc chuyến hàng lùi ngày xuất phát từ 6/5 sang 20/5 là hệ quả trực tiếp của việc nhà máy Munich thiếu hàng đến 18/5 -> cần trạng từ chỉ kết quả "Consequently" (= As a result).',
        trapSignal: 'Nhầm Otherwise (nếu không thì - đòi hỏi giả định điều kiện).',
        timeTargetSeconds: 15,
      },
      {
        id: 'cp-g11-03',
        order: 3,
        passage: 'If the delayed delivery schedule does not meet your construction timeline, we can substitute an equivalent valve model from our Osaka plant. [ _____ ] Both carry identical pressure certifications and can be dispatched tomorrow at no extra charge.',
        prompt: 'Choose the best sentence to complete the blank.',
        options: [
          { key: 'A', text: 'Unfortunately, our Osaka warehouse closed permanently last winter.' },
          { key: 'B', text: 'I have enclosed specification sheets for two compatible Osaka models.' },
          { key: 'C', text: 'A 15 percent surcharge applies to all alternative valve shipments.' },
          { key: 'D', text: 'Your original order has already been delivered to the construction site.' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Câu ngay sau chỗ trống mở đầu bằng đại từ số lượng "Both" (Cả hai mẫu đều có chứng nhận áp suất giống hệt) -> câu điền vào bắt buộc phải giới thiệu đúng 2 đối tượng số nhiều ("two compatible Osaka models").',
        trapSignal: 'Không đọc câu phía sau nên bỏ lỡ mỏ neo đại từ "Both".',
        timeTargetSeconds: 25,
      },
      {
        id: 'cp-g11-04',
        order: 4,
        passage: 'Last quarter, Harborview Logistics operated only twelve electric delivery vans across the metro area. By the end of next quarter, however, the fleet _____ to forty-five zero-emission vehicles.',
        prompt: 'Choose the correct verb tense based on cross-sentence time markers.',
        options: [
          { key: 'A', text: 'expanded' },
          { key: 'B', text: 'has expanded' },
          { key: 'C', text: 'was expanding' },
          { key: 'D', text: 'will have expanded' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Câu đầu dùng quá khứ đơn ("Last quarter... operated"), nhưng câu hai chuyển trục thời gian bằng "By the end of next quarter" (Trước thời điểm cuối quý tới) -> bắt buộc chia tương lai hoàn thành "will have expanded".',
        trapSignal: 'Quán tính chia quá khứ đơn expanded theo câu đầu tiên.',
        timeTargetSeconds: 15,
      },
    ],
    bridgeToPractice: {
      targetPart: 6,
      partName: 'Part 6: Text Completion',
      recommendedQuestionCount: 16,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=6&limit=16&mode=practice&filterMode=unseen',
      ctaText: 'Luyện ngay 16 câu Part 6 Liên Kết Diễn Ngôn',
    },
  },

  // =========================================================================
  // LESSON G12: 18-Minute Part 5+6 Speed-Elimination Matrix
  // =========================================================================
  {
    id: 'toeic-grammar-12-speed-elimination-matrix',
    moduleId: 'grammar-foundation',
    slug: 'speed-elimination-matrix',
    order: 12,
    title: 'Ma Trận Tốc Chiến 18 Phút Part 5+6: Quy Trình Giải Đề Không Đọc Thừa',
    englishTitle: '18-Minute Part 5 & 6 Speed-Elimination Protocol for 990 Scorers',
    targetPart: 6,
    targetSections: ['reading'],
    difficulty: 'elite_990',
    estimatedMinutes: 15,
    textbookSources: [
      'YBM TOEIC Reading 1000 - Time-Attack Pacing Guide',
      'Hackers TOEIC Reading - 10-Second vs. 25-Second Item Triage',
      'IIBC / ETS Reading Section 75-Minute Management Benchmark',
    ],
    objectives: [
      'Phân loại mọi câu Part 5 thành Nhóm Hình Thái (giải trong 8–12 giây) và Nhóm Ngữ Nghĩa (giải trong 20–25 giây) ngay từ giây đầu nhìn 4 đáp án.',
      'Chốt trọn vẹn 46 câu Part 5 + Part 6 trong đúng 18 phút (còn dư 57 phút trên đồng hồ cho 54 câu Part 7).',
    ],
    sections: [
      {
        id: 'g12-s1-options-first-triage',
        order: 1,
        title: 'Thuật Toán Nhìn 4 Đáp Án Trước — Phân Loại 3 Nhịp Tốc Độ',
        sectionType: 'shortcuts',
        contentMarkdown:
          'Thí sinh 990 **không bao giờ đọc câu hỏi Part 5 từ chữ đầu tiên bên trái**. Thao tác chuẩn bắt đầu từ **4 phương án A/B/C/D** để phân luồng tốc độ, giúp tiết kiệm trung bình 8–10 phút trên toàn bài Reading:',
        formula: {
          pattern: 'Step 1: Scan Options A-D (1s) -> Step 2: Classify (POS 8s | Verb/Syntax 12s | Lexical 22s) -> Step 3: Lock Clock at 57:00 Remaining after Q146',
          elements: [
            {
              symbol: 'Type A (8s)',
              label: '4 đáp án cùng gốc từ',
              explanation: 'finalize / final / finally / finality -> Chỉ nhìn 2 từ sát cạnh chỗ trống, CẤM dịch cả câu.',
              color: 'emerald',
            },
            {
              symbol: 'Type B (12s)',
              label: 'Chia động từ / Đại từ',
              explanation: 'delivers / will have delivered / be delivered -> Kiểm tra V_main, tân ngữ sau chỗ trống và mốc thời gian.',
              color: 'blue',
            },
            {
              symbol: 'Type C (22s)',
              label: '4 từ khác gốc / Liên từ',
              explanation: 'waive / defray / honor / retire -> Nhìn giới từ neo trước, sau đó khớp cặp Động từ - Tân ngữ.',
              color: 'purple',
            },
          ],
        },
        comparisonTable: {
          title: 'Bảng Phân Bổ Ngân Sách Thời Gian Chuẩn 495/495 Reading (Tổng 75 Phút)',
          headers: ['Phần thi', 'Số lượng câu', 'Thời gian mục tiêu', 'Đồng hồ đếm ngược còn lại', 'Sai số tối đa cho 495 RC'],
          rows: [
            {
              colValues: ['Part 5 (Q101–Q130)', '30 câu', '10 phút (tối đa 11p)', 'Còn 65:00', '0 câu sai (tối đa 1 câu C1)'],
              highlight: true,
            },
            {
              colValues: ['Part 6 (Q131–Q146)', '16 câu (4 bài)', '8 phút (2 phút/bài)', 'Còn 57:00', '0 câu sai'],
              highlight: true,
              badge: 'Mốc bản lề 990',
            },
            {
              colValues: ['Part 7 Đơn (Q147–Q175)', '29 câu (10 bài)', '25 phút', 'Còn 32:00', '0 câu sai'],
            },
            {
              colValues: ['Part 7 Kép + Ba (Q176–Q200)', '25 câu (5 bộ)', '30 phút (6 phút/bộ)', 'Còn 02:00 soát phiếu', 'Tổng toàn bài RC sai <= 1 câu'],
              badge: 'Endgame Buffer',
            },
          ],
        },
      },
      {
        id: 'g12-s2-speed-traps',
        order: 2,
        title: 'Bẫy Cháy Giờ Do Sa Lầy Vào 1 Câu Từ Vựng Lạ Ở Q125–Q130',
        sectionType: 'traps',
        tipBox: {
          title: 'Luật Cắt Lỗ 30 Giây Ở Cuối Part 5',
          type: 'rule',
          content:
            'Từ Q125 đến Q130 thường có 1–2 câu từ vựng C1 khó. Nếu sau 30 giây đã loại được 2 phương án nhưng còn phân vân 2 từ chưa gặp bao giờ, hãy chọn ngay phương án có collocation quen hơn, cắm cờ (Flag) và sang Part 6. Đừng bao giờ đổi 2 phút lấy 1 câu 5 điểm để rồi mất 3 câu dễ cuối Part 7!',
          keySignals: [
            'Đồng hồ đếm ngược chạm 64:00 -> Bắt buộc phải đang ở câu Q131 (đầu Part 6).',
            'Đồng hồ đếm ngược chạm 57:00 -> Bắt buộc phải đang ở câu Q147 (đầu Part 7).',
          ],
        },
        trapAlert: {
          trapName: 'Bẫy Nhầm Danh Từ Đếm Được Làm Tân Ngữ Với Danh Từ Ghép (Compound Noun)',
          trapLevel: 'common',
          trapDescription:
            'Khi giải nhanh 8 giây ở câu từ loại, thí sinh thấy cấu trúc "the [ _____ ] standards" liền điền Tính từ mà quên mất trong tiếng Anh thương mại có những cụm Danh từ ghép cố định không dùng tính từ (e.g., safety standards, performance appraisal, attendance record).',
          distractorExample: {
            prompt: 'All manufacturing plants must comply with international _____ regulations.',
            incorrectChoice: '(A) safely / (B) safe',
            correctChoice: '(C) safety',
            whyDistractorFails: '"safe regulations" là quy định an toàn (bản thân văn bản quy định không gây nguy hiểm — vô nghĩa); cụm danh từ ghép chuẩn là "safety regulations" (quy định về an toàn lao động).',
          },
          antidote: 'Khi tính từ nghe lệch nghĩa phẩm chất của danh từ sau (safe regulations, productive manager -> sai), hãy kiểm tra ngay danh từ ghép chỉ lĩnh vực (safety regulations, production manager).',
        },
        examples: [
          {
            context: '8-Second POS Scan',
            english: 'Ms. Petrova\'s proposal was received enthusiastically by the executive committee.',
            vietnamese: 'Đề xuất của bà Petrova đã được đón nhận một cách hào hứng bởi ủy ban điều hành.',
            analysis: 'Nhìn 4 đáp án (enthusiastic / enthusiastically / enthusiasm / enthusiast) -> Nhìn trước/sau chỗ trống (was received ___ by) -> Cấu trúc bị động hoàn chỉnh cần Trạng từ -> Chọn enthusiastically trong 6 giây.',
            highlights: ['was received enthusiastically by'],
          },
          {
            context: 'Compound Noun Discrimination',
            english: 'Please submit your travel reimbursement form to the accounting department within five business days.',
            vietnamese: 'Vui lòng nộp biểu mẫu hoàn tiền công tác của bạn cho phòng kế toán trong vòng 5 ngày làm việc.',
            analysis: 'Chuỗi danh từ ghép chuẩn thương mại: travel reimbursement form & accounting department (không dùng account department hay reimbursing form).',
            highlights: ['travel reimbursement form', 'accounting department'],
          },
        ],
      },
    ],
    checkpoints: [
      {
        id: 'cp-g12-01',
        order: 1,
        prompt: 'All assembly supervisors must complete the annual _____ appraisal for their team members before December 15.',
        options: [
          { key: 'A', text: 'performance' },
          { key: 'B', text: 'performed' },
          { key: 'C', text: 'performing' },
          { key: 'D', text: 'perform' },
        ],
        correctAnswer: 'A',
        explanationVi: 'Cụm danh từ ghép chuyên ngành nhân sự cố định: "performance appraisal / evaluation / review" (đánh giá hiệu suất làm việc). Không dùng phân từ performing hay performed bổ nghĩa cho appraisal.',
        trapSignal: 'Máy móc chọn V-ing/V-ed đứng trước danh từ appraisal.',
        timeTargetSeconds: 8,
      },
      {
        id: 'cp-g12-02',
        order: 2,
        prompt: 'By the time the expanded container terminal in Da Nang opens next autumn, the port authority _____ twelve automated cranes.',
        options: [
          { key: 'A', text: 'installed' },
          { key: 'B', text: 'installs' },
          { key: 'C', text: 'will have installed' },
          { key: 'D', text: 'had installed' },
        ],
        correctAnswer: 'C',
        explanationVi: 'Quét mốc thời gian 10 giây: "By the time + S + opens (hiện tại đơn chỉ tương lai next autumn)" -> mệnh đề chính bắt buộc chia tương lai hoàn thành "will have installed".',
        trapSignal: 'Nhầm By the time luôn đi với quá khứ hoàn thành had installed.',
        timeTargetSeconds: 10,
      },
      {
        id: 'cp-g12-03',
        order: 3,
        prompt: 'The newly launched inventory scanner is _____ more accurate at reading damaged barcodes than the previous handheld model.',
        options: [
          { key: 'A', text: 'very' },
          { key: 'B', text: 'considerably' },
          { key: 'C', text: 'too' },
          { key: 'D', text: 'so' },
        ],
        correctAnswer: 'B',
        explanationVi: 'Ngay sau chỗ trống là cấu trúc so sánh hơn "more accurate ... than". Các trạng từ very, too, so KHÔNG bổ nghĩa cho so sánh hơn; phải dùng trạng từ nhấn mạnh mức độ so sánh hơn "considerably" (hoặc much, far, significantly).',
        trapSignal: 'Phản xạ chọn very trước tính từ mà không nhìn chữ more phía sau.',
        timeTargetSeconds: 8,
      },
      {
        id: 'cp-g12-04',
        order: 4,
        passage: 'NOTICE TO TENANTS: Water service on floors 8 through 14 will be shut off from 9:00 P.M. tonight until 5:00 A.M. tomorrow while crews replace a pressure valve. [ _____ ] Restrooms on the ground-floor lobby will remain operational throughout the night.',
        prompt: 'Choose the sentence that best fits the blank in under 20 seconds.',
        options: [
          { key: 'A', text: 'The building has fourteen passenger elevators in total.' },
          { key: 'B', text: 'Water service will remain uninterrupted on all fourteen floors tonight.' },
          { key: 'C', text: 'Lobby restrooms will also be closed until tomorrow afternoon.' },
          { key: 'D', text: 'We apologize for any inconvenience this scheduled maintenance may cause.' },
        ],
        correctAnswer: 'D',
        explanationVi: 'Câu trước thông báo cắt nước ban đêm để thay van ("this scheduled maintenance"), câu sau chỉ dẫn khu vệ sinh thay thế ở tầng trệt -> câu chuyển tiếp chuẩn văn phong thông báo tòa nhà là lời xin lỗi vì sự bất tiện (D). B và C mâu thuẫn trực tiếp với bài.',
        trapSignal: 'Bẫy lặp số fourteen ở (A) và (B).',
        timeTargetSeconds: 18,
      },
    ],
    bridgeToPractice: {
      targetPart: 6,
      partName: 'Part 6: Text Completion',
      recommendedQuestionCount: 16,
      filterMode: 'unseen',
      practiceUrl: '/toeic/exam/bank?part=6&limit=16&mode=practice&filterMode=unseen',
      ctaText: 'Thực hành ngay 16 câu Part 6 Tốc Chiến',
    },
  },
];
