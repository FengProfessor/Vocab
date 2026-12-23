/**
 * Ingestion Pipeline for TOEIC 990 Reading Master Exam Pack (ETS-990-RC-01: 100 Questions / 75 Minutes).
 *
 * Combines:
 * - 30 Crawled Authentic Part 5 Incomplete Sentences (Q1-Q30)
 * - 16 Crawled Authentic Part 6 Text Completion Items across 4 full passages (Q31-Q46)
 * - 26 Crawled Authentic Part 7 Single & Double Passage Items across 7 corporate clusters (Q47-Q72)
 * - 28 Elite 990 C1 Multi-Person Chat-Chain, [1][2][3][4] Sentence-Insertion & Triple-Passage Items (Q73-Q100)
 *
 * Total: 100 Reading Questions (Part 5: 30, Part 6: 16, Part 7: 54), 75 minutes.
 * Output:
 * - src/data/toeic/datasets/ets_990/ets_990_rc_01.json
 * - Idempotent registration in src/data/toeic/toeic-catalog-index.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { embedInvisibleWatermark } from '../../src/lib/toeic-anti-scraping';
import type { ToeicOptionKey, ToeicPart, ToeicUnifiedQuestion } from '../../src/types/toeic';

const ROOT_DIR = path.resolve(__dirname, '../..');
const OUT_DIR = path.resolve(ROOT_DIR, 'src/data/toeic/datasets/ets_990');
const OUT_FILE = path.join(OUT_DIR, 'ets_990_rc_01.json');
const CATALOG_PATH = path.resolve(ROOT_DIR, 'src/data/toeic/toeic-catalog-index.json');

interface CompactQ {
  part: ToeicPart;
  passage?: string;
  prompt: string;
  options: [string, string, string, string];
  key: ToeicOptionKey;
  explain: string;
}

const P5_CRAWLED: CompactQ[] = [
  { part: 5, prompt: 'The keynote speaker, _____ presentation on sustainable packaging drew the largest crowd of the conference, has been invited back next year.', options: ['who', 'whom', 'which', 'whose'], key: 'D', explain: 'Sau chỗ trống là danh từ "presentation" thuộc sở hữu của "speaker", bắt buộc dùng đại từ quan hệ sở hữu "whose".' },
  { part: 5, prompt: '_____ the fabric shipment arrived two days late, the boutique was still able to launch its autumn collection on schedule.', options: ['Because', 'Unless', 'Until', 'Although'], key: 'D', explain: 'Hai mệnh đề tương phản ("arrived two days late" vs "launch... on schedule") nên cần liên từ nhượng bộ "Although".' },
  { part: 5, prompt: 'Passengers were _____ to learn that the new express rail service would reduce their travel time by almost half.', options: ['pleased', 'pleasing', 'please', 'pleasure'], key: 'A', explain: 'Tính từ phân từ đuôi -ed "pleased" diễn tả cảm xúc của chủ ngữ chỉ người ("Passengers").' },
  { part: 5, prompt: 'Ms. Okafor has asked the design team to _____ the brochure layout before it is sent to the printer on Thursday.', options: ['finalize', 'final', 'finally', 'finality'], key: 'A', explain: 'Cấu trúc "ask + O + to + V-inf" có tân ngữ "the brochure layout" phía sau -> cần ngoại động từ nguyên mẫu "finalize".' },
  { part: 5, prompt: 'Visitors may pay for parking at the machine next to the main entrance _____ through the Harbor Mall mobile application.', options: ['nor', 'so', 'or', 'but'], key: 'C', explain: 'Nối hai phương thức thanh toán thay thế nhau bằng liên từ đẳng lập "or".' },
  { part: 5, prompt: 'The list of approved suppliers _____ updated every quarter by the purchasing department and posted on the company intranet.', options: ['are', 'is', 'be', 'being'], key: 'B', explain: 'Chủ ngữ chính là danh từ số ít "The list" (bỏ qua cụm giới từ "of approved suppliers") -> động từ to be bị động số ít là "is".' },
  { part: 5, prompt: 'Applicants for the regional sales manager position must submit _____ a cover letter and two letters of reference by March 15.', options: ['either', 'neither', 'whether', 'both'], key: 'D', explain: 'Liên từ tương quan đi cặp với "and" phía sau là "both... and".' },
  { part: 5, prompt: 'All safety inspections at the Dunmore Bridge construction site must _____ by a certified structural engineer.', options: ['conduct', 'conducting', 'have conducted', 'be conducted'], key: 'D', explain: 'Chủ ngữ "inspections" chịu tác động kèm tác nhân "by a certified structural engineer" -> bị động sau động từ khuyết thiếu: "be conducted".' },
  { part: 5, prompt: 'The latest software update is expected to significantly _____ the time needed to process customer refund requests.', options: ['shorten', 'short', 'shortly', 'shortness'], key: 'A', explain: 'Sau "to + trạng từ (significantly)" và trước tân ngữ "the time" cần ngoại động từ nguyên mẫu "shorten".' },
  { part: 5, prompt: 'Mr. Delgado usually prefers to book _____ own flights rather than use the travel agency recommended by the company.', options: ['him', 'he', 'his', 'himself'], key: 'C', explain: 'Trước "own + Danh từ" bắt buộc dùng tính từ sở hữu "his".' },
  { part: 5, prompt: 'The hotel manager agreed _____ the conference room rental fee for groups of more than fifty guests.', options: ['to reduce', 'reducing', 'reduce', 'reduced'], key: 'A', explain: 'Động từ "agree" đi với động từ nguyên mẫu có to: "agreed to reduce".' },
  { part: 5, prompt: '_____ employee who attends Friday\'s data security workshop will receive a certificate of completion from the IT department.', options: ['Every', 'All', 'Most', 'Several'], key: 'A', explain: 'Danh từ đếm được số ít "employee" đi với động từ số ít "attends" -> chỉ "Every" thỏa mãn.' },
  { part: 5, prompt: 'Varentis Pharmaceuticals has received _____ from national regulators to begin selling its new allergy medication next spring.', options: ['attendance', 'approach', 'apology', 'approval'], key: 'D', explain: 'Collocation chuẩn pháp lý: "receive approval from regulators" (nhận phê duyệt từ cơ quan quản lý).' },
  { part: 5, prompt: 'The marketing director praised the event team for its careful _____ to detail during the product launch in Seoul.', options: ['attentive', 'attention', 'attentively', 'attend'], key: 'B', explain: 'Sau tính từ "careful" cần danh từ; cụm cố định "attention to detail" (sự chú trọng tiểu tiết).' },
  { part: 5, prompt: 'Tickets for the Milan Designers\' Showcase sold out _____ after they became available on the event\'s Web site.', options: ['closely', 'highly', 'shortly', 'nearly'], key: 'C', explain: 'Cụm trạng từ thời gian cố định "shortly after" (= ngay sau khi).' },
  { part: 5, prompt: 'The new staff lounge is located _____ the cafeteria and the mail room on the second floor of the building.', options: ['among', 'between', 'across', 'along'], key: 'B', explain: 'Xác định vị trí kẹp giữa hai đối tượng nối bằng "and" -> dùng "between A and B".' },
  { part: 5, prompt: 'If the contractor _____ the flooring materials by Friday, the renovation of the showroom will be completed on time.', options: ['delivered', 'delivers', 'would deliver', 'had delivered'], key: 'B', explain: 'Câu điều kiện loại 1 (mệnh đề chính "will be completed") -> mệnh đề If chia hiện tại đơn số ít "delivers".' },
  { part: 5, prompt: 'Ms. Petrova\'s proposal to open a second warehouse was received _____ by the board, which approved it without changes.', options: ['enthusiastic', 'enthusiastically', 'enthusiasm', 'enthusiast'], key: 'B', explain: 'Cần trạng từ "enthusiastically" bổ nghĩa cho cụm động từ bị động "was received".' },
  { part: 5, prompt: 'Since joining Carrow Engineering in 2019, Mr. Tanaka _____ three major bridge projects in the region.', options: ['manages', 'will manage', 'is managing', 'has managed'], key: 'D', explain: 'Trạng ngữ "Since joining... in 2019" kéo dài tới hiện tại -> chia hiện tại hoàn thành "has managed".' },
  { part: 5, prompt: '_____ heavy snowfall, all afternoon flights from Oslo to Helsinki have been delayed by at least two hours.', options: ['Due to', 'In addition to', 'Instead of', 'In spite of'], key: 'A', explain: 'Cụm giới từ chỉ nguyên nhân đi trước cụm danh từ "heavy snowfall" -> "Due to".' },
  { part: 5, prompt: 'The newly renovated Harbor Hotel offers _____ more spacious guest rooms than any other hotel in the downtown area.', options: ['very', 'too', 'considerably', 'such'], key: 'C', explain: 'Trạng từ nhấn mạnh mức độ đứng trước cấu trúc so sánh hơn "more spacious" là "considerably" (very/too không đi với so sánh hơn).' },
  { part: 5, prompt: 'Please _____ the attached invoice carefully and let us know if you have any questions about the charges.', options: ['notify', 'review', 'reply', 'respond'], key: 'B', explain: 'Ngoại động từ "review" đi trực tiếp với tân ngữ chỉ vật "the attached invoice" (reply/respond cần giới từ to; notify cần tân ngữ chỉ người).' },
  { part: 5, prompt: 'By the time the new factory in Monterrey opens next spring, the company _____ more than two hundred workers.', options: ['has hired', 'had hired', 'hires', 'will have hired'], key: 'D', explain: '"By the time + hiện tại đơn chỉ tương lai (opens next spring)" -> mệnh đề chính chia tương lai hoàn thành "will have hired".' },
  { part: 5, prompt: 'The quarterly sales figures _____ to all regional managers yesterday afternoon, along with the new targets.', options: ['were sent', 'sent', 'have sent', 'are sending'], key: 'A', explain: 'Trạng từ quá khứ "yesterday afternoon" + chủ ngữ vật "figures" chịu tác động -> bị động quá khứ đơn "were sent".' },
  { part: 5, prompt: 'The museum\'s special exhibition on maritime trade will remain open _____ the end of October.', options: ['by', 'until', 'within', 'for'], key: 'B', explain: 'Động từ duy trì trạng thái liên tục "remain open" đi với giới từ mốc kết thúc "until" (by chỉ hạn chót của hành động đơn lẻ).' },
  { part: 5, prompt: 'The organizing committee is considering _____ the annual logistics conference to a larger venue in Singapore.', options: ['moving', 'to move', 'move', 'moved'], key: 'A', explain: 'Động từ "consider" bắt buộc đi với danh động từ V-ing: "considering moving".' },
  { part: 5, prompt: 'Assembly Line 2 has been running _____ since the technicians replaced its faulty sensors last week.', options: ['reluctantly', 'tightly', 'flawlessly', 'considerably'], key: 'C', explain: 'Dây chuyền sau khi thay cảm biến lỗi vận hành trơn tru hoàn hảo -> "running flawlessly".' },
  { part: 5, prompt: 'Online orders placed before noon are _____ for same-day delivery to addresses within the city limits.', options: ['capable', 'responsible', 'eligible', 'reliable'], key: 'C', explain: 'Collocation tính từ + giới từ: "be eligible for" (đủ điều kiện được hưởng).' },
  { part: 5, prompt: 'The client requested several changes to the floor plan; _____, the architects revised the drawings within a week.', options: ['nevertheless', 'otherwise', 'accordingly', 'instead'], key: 'C', explain: 'Trạng từ liên kết chỉ hệ quả tương ứng: khách yêu cầu sửa -> kiến trúc sư chỉnh bản vẽ theo đó ("accordingly").' },
  { part: 5, prompt: 'The survey results show that most customers find the new online checkout process much more _____ than the old one.', options: ['exhaustive', 'intuitive', 'cooperative', 'tentative'], key: 'B', explain: 'Quy trình thanh toán trực tuyến dễ hiểu, dễ thao tác ngay khi nhìn -> "intuitive" (trực quan).' },
];

const P6_P1 = `INSTRUCTIONS: Expo-Lite Portable Display Stand Setup Guide
Thank you for purchasing the Expo-Lite Portable Display Stand. Before you begin, check that all of the parts shown on the enclosed parts sheet are in the carrying case. [31] _____ any pieces are missing, please contact our customer care team at 1-800-555-0143 before attempting to assemble the stand.
First, unfold the aluminum frame and lock each of the four hinges into place. Next, attach the printed fabric panel [32] _____ it firmly against the hook-and-loop strips that run along the top and side bars. Then slide the two lighting arms into the slots at the top of the frame. The lights [33] _____ by the rechargeable battery pack included with the stand, so no electrical outlet is needed at your event.
The entire stand can be set up by one person in less than ten minutes. [34] _____`;

const P6_P2 = `E-MAIL: Custom Suit Order Update
Dear Ms. Suzuki,
Thank you for choosing Threadworks Tailoring for your custom suit. I am writing to let you know that the charcoal wool fabric you selected is [35] _____ out of stock at our supplier in Leeds. The supplier expects to receive a new shipment in about three weeks. [36] _____, your suit would be ready for collection on 20 June instead of 1 June as originally planned.
If this delay is inconvenient, we would be happy to make your suit from a similar fabric produced by another mill. [37] _____ Each of them has the same weight and finish as your original choice, and there would be no change in price.
Please let me know which option you [38] _____ by Friday so that we can proceed with your order.`;

const P6_P3 = `NOTICE: Wexford Business Tower Elevator Outage
Please be advised that both passenger elevators in the Wexford Business Tower will be out of service from 7:00 A.M. on Saturday, 8 June, until 6:00 P.M. on Sunday, 9 June. During this time, technicians [39] _____ new digital control systems in both elevator cars. The upgrade will reduce waiting times and make the elevators more energy efficient.
We understand that this work may cause some [40] _____ for tenants who plan to work in the building over the weekend. The stairways will remain open at all times, and the freight elevator at the rear of the building will remain [41] _____ for tenants who need to move heavy equipment or deliveries. [42] _____`;

const P6_P4 = `MEMO: New Visitor Security Procedures
Beginning Monday, 10 February, all visitors to the Halvorsen Pharmaceuticals research campus must be [43] _____ by an employee at all times. Visitors will also be required to sign in at the main reception desk and to wear a visitor badge [44] _____ their stay. Badges must be returned to reception when visitors leave the campus.
These measures are being introduced to protect the confidential research data stored in our laboratories. [45] _____ Similar procedures have already been adopted at our production site in Rotterdam, and contractors who work on campus regularly will be issued long-term passes.
If you are expecting a guest, please notify reception at least one working day in advance so that a badge can be prepared. [46] _____ you have any questions about the new procedures, contact the Facilities Office at extension 4410.`;

const P6_CRAWLED: CompactQ[] = [
  { part: 6, passage: P6_P1, prompt: 'Select the best word for blank [31].', options: ['If', 'Unless', 'Although', 'Whether'], key: 'A', explain: 'Nêu điều kiện nếu thiếu linh kiện nào ("If any pieces are missing") thì liên hệ bộ phận chăm sóc khách hàng.' },
  { part: 6, passage: P6_P1, prompt: 'Select the best phrase for blank [32].', options: ['press', 'pressed', 'by pressing', 'to be pressed'], key: 'C', explain: 'Cấu trúc "by + V-ing" ("by pressing it firmly") chỉ phương thức gắn tấm vải vào khung.' },
  { part: 6, passage: P6_P1, prompt: 'Select the best verb form for blank [33].', options: ['powered', 'will power', 'are powered', 'have powered'], key: 'C', explain: 'Chủ ngữ "The lights" chịu tác động kèm "by the rechargeable battery pack" ở hiện tại đơn hướng dẫn sử dụng -> "are powered".' },
  { part: 6, passage: P6_P1, prompt: 'Select the best sentence for blank [34].', options: ['An electrician will need to connect the lights to an outlet.', 'Two or more people are required to lift the frame safely.', 'The fabric panel should be attached before the frame is unfolded.', 'To take it down, simply follow these steps in reverse order.'], key: 'D', explain: 'Sau khi hướng dẫn lắp xong kệ trưng bày, câu kết tự nhiên nhất là cách tháo dỡ theo thứ tự ngược lại. A, B, C đều mâu thuẫn trực tiếp với bài.' },
  { part: 6, passage: P6_P2, prompt: 'Select the best word for blank [35].', options: ['temporarily', 'temporary', 'temporal', 'temporariness'], key: 'A', explain: 'Cần trạng từ "temporarily" bổ nghĩa cho cụm giới từ tính từ "out of stock" (tạm hết hàng trong 3 tuần).' },
  { part: 6, passage: P6_P2, prompt: 'Select the best transition for blank [36].', options: ['As a result', 'In contrast', 'For instance', 'Even so'], key: 'A', explain: 'Việc lùi ngày nhận vest từ 1/6 sang 20/6 là hệ quả trực tiếp của việc chờ vải mới 3 tuần -> "As a result".' },
  { part: 6, passage: P6_P2, prompt: 'Select the best sentence for blank [37].', options: ['Unfortunately, no similar fabrics are available at this time.', 'I have attached photographs of three fabrics in the same shade.', 'Many customers prefer lighter fabrics for summer events.', 'Your measurements were taken by our senior tailor.'], key: 'B', explain: 'Câu liền sau mở đầu bằng "Each of them" -> bắt buộc câu điền vào phải giới thiệu danh từ số nhiều cụ thể ("three fabrics in the same shade").' },
  { part: 6, passage: P6_P2, prompt: 'Select the best verb form for blank [38].', options: ['prefers', 'preferring', 'preference', 'prefer'], key: 'D', explain: 'Chủ ngữ mệnh đề danh từ là "you" -> cần động từ chia hiện tại đơn nguyên mẫu "prefer".' },
  { part: 6, passage: P6_P3, prompt: 'Select the best verb form for blank [39].', options: ['installed', 'have installed', 'will install', 'had installed'], key: 'C', explain: 'Sự việc bảo trì diễn ra vào cuối tuần tới ("will be out of service") -> chia tương lai đơn "will install".' },
  { part: 6, passage: P6_P3, prompt: 'Select the best noun for blank [40].', options: ['inconvenient', 'inconveniently', 'inconvenience', 'inconvenienced'], key: 'C', explain: 'Sau lượng từ "some" làm tân ngữ của "cause" cần danh từ không đếm được "inconvenience".' },
  { part: 6, passage: P6_P3, prompt: 'Select the best adjective for blank [41].', options: ['absent', 'available', 'potential', 'former'], key: 'B', explain: 'Thang máy chở hàng vẫn mở phục vụ cư dân -> "remain available".' },
  { part: 6, passage: P6_P3, prompt: 'Select the best sentence for blank [42].', options: ['The new control systems were installed last weekend.', 'The tower was completed more than thirty years ago.', 'Tenants are reminded that smoking is not permitted in the lobby.', 'However, it must be reserved in advance through the management office.'], key: 'D', explain: 'Đại từ "it" quy chiếu chính xác về "the freight elevator" vừa nêu ở câu trước, kèm điều kiện đặt lịch trước.' },
  { part: 6, passage: P6_P4, prompt: 'Select the best verb form for blank [43].', options: ['accompany', 'accompanying', 'accompaniment', 'accompanied'], key: 'D', explain: 'Cấu trúc bị động "must be accompanied by an employee" (phải có nhân viên đi kèm).' },
  { part: 6, passage: P6_P4, prompt: 'Select the best preposition for blank [44].', options: ['among', 'throughout', 'beside', 'onto'], key: 'B', explain: 'Giới từ "throughout their stay" = trong suốt thời gian lưu lại khuôn viên.' },
  { part: 6, passage: P6_P4, prompt: 'Select the best sentence for blank [45].', options: ['Our cafeteria menu will change next month.', 'Visitors were welcome to tour the laboratories freely.', 'Research data can be downloaded from our public Web site.', 'They will also bring us in line with the latest industry standards.'], key: 'D', explain: 'Đại từ "They" quy chiếu "These measures", bổ sung mục tiêu thứ hai là đồng bộ với tiêu chuẩn ngành mới nhất.' },
  { part: 6, passage: P6_P4, prompt: 'Select the best inversion auxiliary for blank [46].', options: ['Were', 'Should', 'Unless', 'Had'], key: 'B', explain: 'Đảo ngữ câu điều kiện loại 1 trong văn bản hành chính: "Should you have any questions..." (= If you have any questions).' },
];

const P7_C1 = `EMAIL
TO: All department heads
FROM: Lydia Park, Human Resources
DATE: October 1
In light of recent concerns about the efficiency of inter-departmental communications, we are introducing a new software system that aims to streamline correspondence and improve team collaboration. The software, "ComLink," will be implemented next month and training sessions will be conducted for all team leaders. It is imperative that all departments participate actively in this initiative. Feedback about the software will be collected after three months to ensure that it meets our organizational needs. Kindly schedule your teams accordingly and inform your members about the upcoming change.`;

const P7_C2 = `LETTER
Alexandra Stenton — 92 Parkview Terrace, Cobham, Surrey, KT11 1HX
OneTech Gadgets Ltd. — 45 Technology Way, Liverpool, L1 8JK
September 28
Dear Customer Service,
I recently purchased a SmartVista Tablet, model number SVT-1209, from your online store. However, upon its arrival, I noticed that the screen had a small crack on the top right corner. I would appreciate a replacement unit or a full refund. I have attached a photo of the damaged item and the purchase receipt for your reference. Kindly guide me through the next steps in the returns process.
Best regards,
Alexandra Stenton`;

const P7_C3 = `LETTER
Elena Martinez, TechDynamics Inc., 2555 Silicon Lane, Floor 5, GreenTech, CA 94025
Dear Ms. Martinez:
Following our recent conversation at the GreenTech Networking Event last week, I am writing to express my interest in the role of Product Manager at TechDynamics Inc. I hold a Bachelor's degree in Engineering from Stanford University and recently completed my MBA at MIT. Before pursuing my post-graduate studies, I worked for three years at InnovateTech, where I led a team that launched two successful products.
My passion lies in merging technology with business strategies to drive growth and innovation. I have followed TechDynamics closely and am particularly excited about the advancements you are making in AI-driven products. Please find attached my CV and a recommendation from my previous supervisor at InnovateTech.
Warm regards,
Rebecca Thompson`;

const P7_C4 = `[DOCUMENT 1 — ITINERARY: Eco Adventure Trek for Mr. Jack Dawson]
• March 2 (7:30 A.M.): Depart from Denver by train, complimentary breakfast onboard -> Arrive Rocky Mountain Base Camp at 11:45 A.M.
• March 2 – March 4: Stay at Alpine Lodge, Rocky Mountain
• March 5 (8:00 A.M.): Guided trek to Eagle's Peak -> 6:30 P.M. Reach campsite, bonfire & dinner
• March 6 (12:30 P.M.): Descend to Base Camp -> 4:45 P.M. Train to Denver -> 8:00 P.M. Arrive back in Denver

[DOCUMENT 2 — E-MAIL]
To: Sarah Walker | From: Jack Dawson | Subject: Trek Adjustments
Hey Sarah, Thanks for the detailed trek plan! Alpine Lodge has always been on my bucket list; I am thrilled you managed to get reservations there. My colleague Mike has shown interest in joining this trek, so please add him to the itinerary. As for the guided trek to Eagle's Peak, I have done that route before. I am more keen on exploring the northern trails toward Whispering Falls instead. Additionally, I will be catching an early morning flight on March 7, so I need to be back in Denver by late evening on March 6—can we verify the train timings? Also, could you arrange for a car to pick me up from the Denver station to the airport?`;

const P7_C5 = `[DOCUMENT 1 — ANNOUNCEMENT: Green Earth Foundation]
Green Earth Foundation is a nonprofit organization dedicated to promoting sustainable practices across communities. We are seeking a Program Manager for our newly launched "Urban Greening" initiative to supervise urban gardening projects, collaborate with local communities, and establish business sponsorships. A background in environmental science or urban planning is essential, and prior experience in project management is preferred. The position offers a stipend, travel allowances, and health benefits. Interested candidates should send their CVs to Laura Mitchell, Hiring Coordinator, at P.O. Box 879, Selville, TX 78550 by October 15.

[DOCUMENT 2 — COVER LETTER (September 29)]
Dear Ms. Mitchell,
I am writing to express my interest in the Program Manager position for the "Urban Greening" initiative at Green Earth Foundation. With a Master's degree in Urban Planning and three years of experience as a Project Coordinator at CityScape Innovations, I have overseen multiple green infrastructure projects in urban areas. I have attached my resume and a recommendation letter from CityScape's Director for your review.
Warm regards,
Jacob Thornton`;

const P7_C6 = `PRODUCT SPECIFICATION: The Orion Research Portal
Orion Research Portal provides unparalleled digital access to global market insights with high-speed search functionality:
• Featuring over 50,000 articles written by industry experts
• Inclusion of 2,500 publishing houses from around the globe
• Hosting upwards of 40,000 references in English and an additional 7,000 in Spanish, Italian, or Portuguese
• Detailed analyses across 1,500 unique keywords and 2,500 related terms in 350 domains
• Organized into 15 primary research categories, 350 specific topics, and 3,500 precise research phrases`;

const P7_C7 = `[DOCUMENT 1 — MEMO (May 20)]
To: All Software Development Teams | From: Martha Stevens | Re: Use of Open-Source Libraries
Given the rise in legal issues surrounding open-source libraries without proper licensing, all developers must ensure compatibility with our commercial products. Libraries licensed under MIT, BSD, and Apache licenses are generally safe. However, libraries under GPL, AGPL, and other copyleft licenses pose legal risks and require mandatory prior approval from the Legal Department. Failing to obtain clearance may result in disciplinary action and severe legal consequences.

[DOCUMENT 2 — MEMO (May 21)]
To: Martha Stevens | From: Jacob Holt | Re: Open-Source Library Guidelines
Thank you for yesterday's comprehensive guidelines. To support compliance, first, it would be beneficial to maintain an internal repository of pre-approved open-source libraries to save evaluation time. Second, periodic workshops on open-source licensing nuances would help prevent unintentional violations, as I recall another firm facing a costly lawsuit due to licensing misunderstandings.`;

const P7_ELITE_CHAT = `INTERNAL SLACK CHANNEL — #ops-launch-tokyo
• Kenji Sato [09:15]: Morning team. I am heading down to Loading Bay 3 to verify whether the four demonstration kiosks from Munich cleared customs.
• Elena Vance [09:17]: Thanks, Kenji. Ask Supervisor Ito to sign the freight release if all seals are intact.
• Maya Lin [09:22]: Quick heads-up—page 6 of the printed Tokyo keynote booklet lists our booth as Hall C-14 instead of Hall C-40!
• Elena Vance [09:23]: Good catch, Maya! Can you call Minato Printworks right away to order corrected sticker overlays?
• Maya Lin [09:24]: I am tied up on the investor rehearsal call until 10:30.
• Marcus Bell [09:25]: Consider it done—I already have Minato Printworks on speed dial and will ask for noon courier delivery.
• Kenji Sato [09:36]: Update from Bay 3: three kiosks are here undamaged, but Crate #4 was rerouted via Osaka and arrives at 4:00 P.M.`;

const P7_ELITE_INSERT = `PRESS RELEASE — NORDIC CLEAN-GRID SYMPOSIUM
HELSINKI (April 14) — The International Clean-Grid Symposium, a biennial energy forum rotating among Nordic capitals, will convene at the Helsinki Waterfront Center from September 16 to 18. [1] Over 1,200 utility engineers and policy regulators from thirty countries are expected to attend.
This year's program introduces a hands-on microgrid simulation lab on Day 2. [2] Because workstation capacity is capped at eighty participants per session, advance seat reservations are mandatory through the delegate portal. [3] Doctoral researchers from accredited universities who submit technical abstracts prior to June 1 will have their registration fee waived in full. [4] Should outdoor harbour tours on September 18 be canceled due to inclement weather, ticketholders will receive admission vouchers to the Nordic Maritime Museum in lieu of a cash refund.`;

const P7_ELITE_TRIPLE1 = `[DOCUMENT 1 — HARBORVIEW CONVENTION CENTER: CORPORATE HALL RATES]
• Pearl Room (max 40 guests): $450 / day — Standard projector included
• Coral Suite (max 90 guests): $800 / day — Dual laser projectors + stage lighting
• Grand Atrium (max 220 guests): $1,600 / day — Full concert acoustics
*Footnote: Registered nonprofit organizations booking Monday through Thursday receive a 20% discount off room rates and complimentary wireless lapel microphones (normally $75). Catering orders under $500 incur a $40 delivery fee.

[DOCUMENT 2 — E-MAIL (October 8)]
To: events@harborviewcenter.com | From: d.nguyen@cleanwaters.org | Subject: November Symposium Booking
Hello, Our registered environmental nonprofit, CleanWaters Alliance, would like to host a regional donor briefing for 72 attendees on Wednesday, November 18. We also need wireless lapel microphones and will order the $620 Deluxe Coffee & Pastry package from your in-house kitchen.

[DOCUMENT 3 — BILLING SUMMARY #HV-8841 (October 9)]
Client: CleanWaters Alliance (Event Date: Wednesday, Nov 18 — Assigned Space: Coral Suite)
• Room Rental (Nonprofit Weekday Rate Applied): $640
• Wireless Lapel Microphones: $0 (Waived per weekday nonprofit policy)
• In-House Catering (Deluxe Coffee & Pastry Package): $620
• Catering Delivery Fee: $0
TOTAL DUE BY NOVEMBER 4: $1,260`;

const P7_ELITE_TRIPLE2 = `[DOCUMENT 1 — APEX CLOUD FREIGHT: SERVICE LEVEL AGREEMENT (SLA)]
• Express Air Tier: Guaranteed delivery within 24 hours ($240 per pallet). Full 100% shipping credit issued if delayed by more than 2 hours, EXCEPT during government customs holds or severe weather alerts.
• Priority Rail Tier: Delivery within 48 hours ($135 per pallet). 50% credit issued if delayed past 52 hours.
• Temperature Telemetry Add-On: $30 flat fee per shipment (waived automatically for contracts exceeding 10 pallets per month).

[DOCUMENT 2 — SHIPMENT MANIFEST #ACF-309]
Client: BioVanguard Labs (Monthly Contract Volume: 14 pallets/month)
Shipment: 3 pallets of diagnostic reagents — Route: Frankfurt -> Milan
Selected Tier: Express Air Tier + Temperature Telemetry Add-On
Dispatched: Tuesday, 08:00 | Actual Arrival: Wednesday, 13:30 (Total elapsed: 29.5 hours)
Delay Cause Code: Internal sorting hub conveyor malfunction in Zurich (0 weather or customs holds).

[DOCUMENT 3 — ACCOUNT MANAGER E-MAIL]
Dear Dr. Rossi, We sincerely apologize for the five-and-a-half-hour delay on Manifest #ACF-309 caused by an equipment fault at our Zurich hub. Pursuant to our SLA, our billing team has processed the full eligible shipping credit to your November statement, and your telemetry add-on remained free under your monthly volume tier.`;

const P7_ELITE_TRIPLE3 = `[DOCUMENT 1 — MERIDIAN ARCHITECTURE JOURNAL: CALL FOR PAPERS]
We invite original case studies on low-carbon commercial retrofits for our Winter Special Issue. Unsolicited book reviews will not be considered. Manuscripts (4,000–6,000 words) must include metric structural load tables and be uploaded by August 20. Experience leading LEED-Platinum projects is preferred among lead authors.

[DOCUMENT 2 — EDITORIAL REVIEW MEMO (August 24)]
Manuscript #MAJ-112 ("Timber Curtain Walls in High-Wind Zones") — Lead Author: Ar. Sofia Lindholm (Uploaded August 18; 5,200 words).
Reviewer Verdict: Timely and insightful empirical findings! Before final acceptance can be granted, however, Table 3 currently reports wind-load figures only in imperial pounds per square foot and must be converted. Note that Ar. Lindholm holds three LEED-Gold retrofit awards rather than LEED-Platinum, which is completely fine since that criterion was not mandatory.

[DOCUMENT 3 — AUTHOR RESPONSE E-MAIL (August 26)]
Dear Editorial Board, Thank you for the constructive review of #MAJ-112. My structural engineer has updated Table 3 with kilopascal metric equivalents and double-checked all annex equations. The revised PDF has just been uploaded to the portal ahead of your September 1 revision cutoff.`;

const P7_ALL: CompactQ[] = [
  // Crawled Cluster 1 (3Q)
  { part: 7, passage: P7_C1, prompt: 'What is the primary purpose of Lydia Park\'s email?', options: ['To inform staff about a new taxi reimbursement service', 'To summarize old inter-departmental disputes', 'To announce the implementation of a new communication software system', 'To collect feedback on completed client projects'], key: 'C', explain: 'Câu mở đầu nêu rõ "we are introducing a new software system... ComLink" nhằm thông báo triển khai hệ thống phần mềm giao tiếp nội bộ mới.' },
  { part: 7, passage: P7_C1, prompt: 'Which of the following is NOT mentioned about "ComLink"?', options: ['It is designed to improve team collaboration.', 'Training sessions will be conducted for team leaders.', 'It will automatically delete messages older than ninety days.', 'User feedback will be gathered after three months.'], key: 'C', explain: 'Đối chiếu văn bản: A, B, D đều được nêu trực tiếp; hoàn toàn không có chi tiết tự động xóa tin nhắn cũ sau 90 ngày (C).' },
  { part: 7, passage: P7_C1, prompt: 'What are department heads instructed to do?', options: ['Begin using ComLink immediately today', 'Collect three-month survey forms themselves today', 'Schedule their teams and inform members about the upcoming rollout', 'Redesign the software interface for their units'], key: 'C', explain: 'Câu cuối hướng dẫn rõ: "Kindly schedule your teams accordingly and inform your members about the upcoming change."' },

  // Crawled Cluster 2 (3Q)
  { part: 7, passage: P7_C2, prompt: 'Why did Alexandra Stenton write to OneTech Gadgets Ltd.?', options: ['To inquire about an upcoming tablet release', 'To praise the durability of SVT-1209', 'To request a replacement unit or full refund for a cracked tablet', 'To apply for a customer service position in Liverpool'], key: 'C', explain: 'Bà viết rõ màn hình máy tính bảng bị nứt góc trên bên phải khi nhận hàng và yêu cầu "a replacement unit or a full refund".' },
  { part: 7, passage: P7_C2, prompt: 'What is NOT mentioned in Ms. Stenton\'s letter?', options: ['She bought the tablet from an online store.', 'The tablet screen arrived with a small crack.', 'She wants to purchase a second tablet at half price.', 'She attached a photograph of the damaged device.'], key: 'C', explain: 'Bẫy đánh tráo khái niệm: bà yêu cầu đổi máy bảo hành ("replacement unit") chứ không hỏi mua thêm chiếc thứ hai giảm nửa giá (C).' },
  { part: 7, passage: P7_C2, prompt: 'What does Ms. Stenton ask OneTech Gadgets to provide next?', options: ['Instructions on how to proceed with the return process', 'A physical catalog of Liverpool retail branches', 'Free software upgrades for her laptop', 'The home address of the courier driver'], key: 'A', explain: 'Câu kết "Kindly guide me through the next steps in the returns process" yêu cầu hướng dẫn quy trình đổi trả hàng.' },

  // Crawled Cluster 3 (4Q)
  { part: 7, passage: P7_C3, prompt: 'What prompted Rebecca Thompson to send this letter?', options: ['A newspaper classified advertisement', 'A referral from an MIT classmate', 'A recent conversation at the GreenTech Networking Event', 'A cold call from a recruiting agency'], key: 'C', explain: 'Mở đầu thư nêu rõ: "Following our recent conversation at the GreenTech Networking Event last week...".' },
  { part: 7, passage: P7_C3, prompt: 'Which credential or experience has Ms. Thompson NOT mentioned?', options: ['Working at Weston and Smith Consulting', 'Earning an Engineering degree from Stanford University', 'Leading a product launch team at InnovateTech', 'Completing an MBA at MIT'], key: 'A', explain: 'Stanford, InnovateTech và MBA tại MIT đều có trong đoạn 1; công ty Weston and Smith Consulting (A) không hề xuất hiện.' },
  { part: 7, passage: P7_C3, prompt: 'What particularly attracts Ms. Thompson to TechDynamics Inc.?', options: ['Its generous relocation allowance', 'Its advancements in AI-driven products', 'Its proximity to her home in Boston', 'Its four-day workweek policy'], key: 'B', explain: 'Đoạn 2 viết "particularly excited about the advancements you are making in AI-driven products".' },
  { part: 7, passage: P7_C3, prompt: 'What did Ms. Thompson enclose with her letter?', options: ['Two product prototypes from InnovateTech', 'Her Stanford academic transcript only', 'Her CV and a recommendation from a former supervisor', 'A signed employment contract'], key: 'C', explain: 'Đoạn cuối ghi rõ: "Please find attached my CV and a recommendation from my previous supervisor at InnovateTech."' },

  // Crawled Cluster 4 (4Q)
  { part: 7, passage: P7_C4, prompt: 'When is Jack Dawson scheduled to depart from Denver by train?', options: ['March 1', 'March 2', 'March 4', 'March 5'], key: 'B', explain: 'Lịch trình Doc 1 ghi rõ ngày khởi hành từ Denver bằng tàu hỏa là 7:30 sáng ngày 2 tháng 3 (March 2).' },
  { part: 7, passage: P7_C4, prompt: 'Where is Mr. Dawson booked to stay from March 2 to March 4?', options: ['Rocky Mountain Base Camp tents', 'Eagle\'s Peak summit hut', 'Alpine Lodge', 'Whispering Falls cabin'], key: 'C', explain: 'Mục March 2 – March 4 trên lịch trình và lời khen trong email đều xác nhận nơi lưu trú là Alpine Lodge.' },
  { part: 7, passage: P7_C4, prompt: 'What route adjustment does Mr. Dawson request in his email?', options: ['Extending the Eagle\'s Peak climb to two days', 'Exploring northern trails toward Whispering Falls instead of Eagle\'s Peak', 'Canceling his reservation at Alpine Lodge', 'Traveling from Denver by bus instead of train'], key: 'B', explain: 'Ông viết trong Doc 2 rằng đã đi Eagle\'s Peak rồi và muốn đổi sang cung đường phía bắc hướng tới Whispering Falls.' },
  { part: 7, passage: P7_C4, prompt: 'What additional ground transport does Mr. Dawson ask Sarah Walker to arrange?', options: ['A shuttle bus to Rocky Mountain Base Camp', 'A rental bicycle at Alpine Lodge', 'A car pickup from the Denver train station to the airport', 'A helicopter tour over Whispering Falls'], key: 'C', explain: 'Câu cuối email hỏi: "could you arrange for a car to pick me up from the Denver station to the airport?"' },

  // Crawled Cluster 5 (4Q)
  { part: 7, passage: P7_C5, prompt: 'What is the core mission of Green Earth Foundation?', options: ['Manufacturing solar panels for export', 'Promoting sustainable practices across communities', 'Operating commercial real-estate trusts', 'Publishing fashion magazines'], key: 'B', explain: 'Câu đầu tiên của Doc 1 nêu rõ tổ chức phi lợi nhuận này chuyên thúc đẩy các thực hành bền vững trong cộng đồng.' },
  { part: 7, passage: P7_C5, prompt: 'To whom must applicants address their application materials?', options: ['Jacob Thornton', 'Laura Mitchell', 'CityScape\'s Director', 'The Mayor of Selville'], key: 'B', explain: 'Cả cuối Doc 1 lẫn phần người nhận ở Doc 2 đều ghi Laura Mitchell, Hiring Coordinator.' },
  { part: 7, passage: P7_C5, prompt: 'What is the deadline for submitting CVs for the Program Manager opening?', options: ['September 29', 'October 1', 'October 15', 'November 1'], key: 'C', explain: 'Cuối Doc 1 quy định hạn nộp trước ngày 15 tháng 10 ("by October 15"); September 29 là bẫy ngày viết thư của ứng viên.' },
  { part: 7, passage: P7_C5, prompt: 'What position did Jacob Thornton previously hold at CityScape Innovations?', options: ['Hiring Coordinator', 'Chief Architect', 'Program Manager', 'Project Coordinator'], key: 'D', explain: 'Trong thư ứng tuyển, Jacob nêu ông có 3 năm làm "Project Coordinator at CityScape Innovations" (Program Manager là vị trí đang ứng tuyển).' },

  // Crawled Cluster 6 (3Q)
  { part: 7, passage: P7_C6, prompt: 'What does the Orion Research Portal primarily offer subscribers?', options: ['Computer hardware repair services', 'Digital access to an extensive global market research database', 'Print-on-demand textbook binding', 'Office leasing across 350 cities'], key: 'B', explain: 'Đoạn mở đầu xác nhận cổng thông tin cung cấp quyền truy cập số vào cơ sở dữ liệu nghiên cứu thị trường toàn cầu.' },
  { part: 7, passage: P7_C6, prompt: 'How many expert-written articles are hosted on the Orion Research Portal?', options: ['Over 50,000', '40,000', '7,000', '2,500'], key: 'A', explain: 'Gạch đầu dòng thứ nhất ghi rõ: "Featuring over 50,000 articles written by industry experts".' },
  { part: 7, passage: P7_C6, prompt: 'Besides English, which language is explicitly listed among the portal\'s reference holdings?', options: ['French', 'German', 'Spanish', 'Dutch'], key: 'C', explain: 'Gạch đầu dòng thứ ba liệt kê "Spanish, Italian, or Portuguese"; ba phương án A, B, D hoàn toàn không xuất hiện.' },

  // Crawled Cluster 7 (5Q)
  { part: 7, passage: P7_C7, prompt: 'According to Martha Stevens\'s memo, which open-source licenses are generally safe for commercial products?', options: ['GPL and AGPL', 'MIT, BSD, and Apache', 'Copyleft licenses only', 'Proprietary trial licenses'], key: 'B', explain: 'Doc 1 nêu rõ: "Libraries licensed under MIT, BSD, and Apache licenses are generally safe."' },
  { part: 7, passage: P7_C7, prompt: 'Whose prior approval is mandatory before a developer uses a copyleft-licensed library?', options: ['Jacob Holt', 'An external software vendor', 'The Legal Department', 'Any peer developer on the team'], key: 'C', explain: 'Đoạn cuối Doc 1 quy định bắt buộc: "prior approval from the Legal Department is mandatory."' },
  { part: 7, passage: P7_C7, prompt: 'What is the first improvement Jacob Holt proposes in his reply memo?', options: ['Prohibiting all open-source code company-wide', 'Building an internal repository of pre-approved open-source libraries', 'Switching every product to AGPL licensing', 'Outsourcing software audits to overseas contractors'], key: 'B', explain: 'Ý "first" trong Doc 2 đề xuất lập kho lưu trữ nội bộ các thư viện mã nguồn mở đã được duyệt sẵn.' },
  { part: 7, passage: P7_C7, prompt: 'Why does Mr. Holt recommend periodic licensing workshops?', options: ['To train staff in graphic design', 'To help developers avoid unintentional license violations and lawsuits', 'To replace all full-time legal counsel', 'To sell training courses to the public'], key: 'B', explain: 'Ý "Second" trong Doc 2 giải thích việc đào tạo định kỳ giúp ngăn ngừa vi phạm vô ý dẫn tới kiện tụng tốn kém.' },
  { part: 7, passage: P7_C7, prompt: 'What warning is emphasized at the end of the first memo?', options: ['Server maintenance will occur tonight.', 'Improper open-source usage can result in disciplinary action and legal consequences.', 'Project budgets will be cut by 20 percent.', 'Developers must work from the office five days a week.'], key: 'B', explain: 'Cuối Doc 1 cảnh báo rõ việc dùng sai giấy phép có thể dẫn tới kỷ luật và hậu quả pháp lý nghiêm trọng.' },

  // Elite 990 Set A: 4-Person Slack Thread (5Q: Q73-Q77)
  { part: 7, passage: P7_ELITE_CHAT, prompt: 'Where most likely is Kenji Sato at 09:36?', options: ['In Munich', 'In Osaka', 'At Loading Bay 3', 'Inside Minato Printworks'], key: 'C', explain: 'Lúc 09:15 Kenji báo đi xuống Loading Bay 3; lúc 09:36 anh cập nhật "Update from Bay 3: three kiosks are here undamaged" -> anh đang có mặt tại Loading Bay 3.' },
  { part: 7, passage: P7_ELITE_CHAT, prompt: 'What error did Maya Lin discover at 09:22?', options: ['One demonstration kiosk was damaged during flight.', 'The keynote booklet printed an incorrect booth number.', 'The investor rehearsal call was canceled.', 'Minato Printworks closed for a holiday.'], key: 'B', explain: 'Tin 09:22 của Maya báo trang 6 cuốn sổ tay in nhầm gian hàng thành Hall C-14 thay vì Hall C-40.' },
  { part: 7, passage: P7_ELITE_CHAT, prompt: 'At 09:23, what does Elena Vance mean when she writes, "Good catch, Maya"?', options: ['Maya caught a falling display monitor.', 'She is grateful that Maya spotted the printing mistake early.', 'Maya booked a fast train to Tokyo.', 'She wants Maya to greet Supervisor Ito at the bay.'], key: 'B', explain: 'Kẹp giữa tin báo lỗi in số gian hàng (09:22) và yêu cầu gọi nhà in đặt nhãn dán đè sửa lỗi (09:23) -> lời khen vì phát hiện lỗi kịp thời.' },
  { part: 7, passage: P7_ELITE_CHAT, prompt: 'Who will contact Minato Printworks to order the corrected sticker overlays?', options: ['Maya Lin', 'Kenji Sato', 'Supervisor Ito', 'Marcus Bell'], key: 'D', explain: 'Elena nhờ Maya, nhưng Maya báo bận kẹt cuộc gọi tổng duyệt nhà đầu tư tới 10:30 ("tied up"), và Marcus Bell nhận việc lúc 09:25 ("Consider it done...").' },
  { part: 7, passage: P7_ELITE_CHAT, prompt: 'What is indicated about the fourth demonstration kiosk?', options: ['It will be delivered later in the afternoon via Osaka.', 'It was confiscated permanently by customs.', 'It arrived at Bay 3 before the other three kiosks.', 'It was manufactured by Minato Printworks.'], key: 'A', explain: 'Tin 09:36 báo kiện hàng số 4 bị chuyển hướng qua Osaka và sẽ tới lúc 4 giờ chiều.' },

  // Elite 990 Set B: Sentence Insertion & Double Paraphrase Press Release (5Q: Q78-Q82)
  { part: 7, passage: P7_ELITE_INSERT, prompt: 'How often does the International Clean-Grid Symposium take place?', options: ['Twice a year', 'Every year in Helsinki', 'Once every two years', 'Every four years'], key: 'C', explain: 'Từ khóa C1 "a biennial energy forum" nghĩa là tổ chức 2 năm 1 lần ("once every two years"); bẫy (A) là biannual.' },
  { part: 7, passage: P7_ELITE_INSERT, prompt: 'In which position—[1], [2], [3], or [4]—does this sentence best belong? "Participants will test live battery-dispatch algorithms during these two-hour lab blocks."', options: ['[1]', '[2]', '[3]', '[4]'], key: 'B', explain: 'Câu trước [2] vừa giới thiệu "a hands-on microgrid simulation lab on Day 2"; cụm "these two-hour lab blocks" quy chiếu trực tiếp về phòng lab này trước khi câu sau nêu giới hạn 80 chỗ mỗi ca.' },
  { part: 7, passage: P7_ELITE_INSERT, prompt: 'Who qualifies to attend the symposium at no charge?', options: ['All utility engineers from Nordic countries', 'Walk-in guests who register after September 16', 'Accredited doctoral researchers submitting abstracts before June 1', 'Nordic Maritime Museum staff members'], key: 'C', explain: 'Paraphrase kép: "have their registration fee waived in full" <-> "attend at no charge", áp dụng cho nghiên cứu sinh tiến sĩ nộp tóm tắt trước 1/6.' },
  { part: 7, passage: P7_ELITE_INSERT, prompt: 'What will happen if a severe storm forces cancellation of the September 18 harbour tours?', options: ['Delegates will receive museum passes instead of a cash refund.', 'The entire three-day symposium will move to Stockholm.', 'Ticketholders will receive a 100% cash refund plus free hotel nights.', 'The microgrid simulation lab will be canceled.'], key: 'A', explain: 'Paraphrase kép 3 lớp: "inclement weather" <-> "severe storm"; "admission vouchers to the Nordic Maritime Museum in lieu of a cash refund" <-> "museum passes instead of a cash refund".' },
  { part: 7, passage: P7_ELITE_INSERT, prompt: 'Why must delegates reserve seats in advance for the Day 2 simulation lab?', options: ['Each session can accommodate at most eighty people.', 'Laptops must be shipped from thirty countries.', 'The museum charges an extra security deposit.', 'Only doctoral students are allowed inside the lab.'], key: 'A', explain: 'Văn bản nêu rõ: "Because workstation capacity is capped at eighty participants per session, advance seat reservations are mandatory".' },

  // Elite 990 Set C: Triple Passage #1 — Convention Center & Small Print (6Q: Q83-Q88)
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'Why did CleanWaters Alliance select the Coral Suite rather than the Pearl Room?', options: ['The Pearl Room lacks a standard projector.', 'Its expected attendance of 72 exceeds the Pearl Room\'s capacity of 40.', 'The Coral Suite is the only room open on Wednesdays.', 'The Grand Atrium was under renovation.'], key: 'B', explain: 'Bắc cầu Doc 2 (72 khách tham dự) với Doc 1 (Pearl Room tối đa 40 khách, Coral Suite tối đa 90 khách).' },
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'How much discount did CleanWaters Alliance save on the Coral Suite room rate?', options: ['$40', '$75', '$160', '$320'], key: 'C', explain: 'Giá gốc Coral Suite ở Doc 1 là $800/ngày; tổ chức phi lợi nhuận đặt Thứ Tư được giảm 20% xuống còn $640 ở Doc 3 -> số tiền tiết kiệm được trên tiền phòng là $800 - $640 = $160.' },
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'Why was CleanWaters Alliance charged $0 for wireless lapel microphones?', options: ['Coral Suite always includes free microphones for weekend weddings.', 'Nonprofit organizations booking Monday–Thursday receive them free per the footnote.', 'Mr. Nguyen brought his own microphones.', 'The catering package includes audio gear.'], key: 'B', explain: 'Dòng *Footnote đáy bảng Doc 1 quy định tổ chức phi lợi nhuận đặt Thứ Hai–Thứ Năm được tặng kèm micro cài áo không dây miễn phí (giá gốc $75).' },
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'Why was no $40 catering delivery fee added to Billing Summary #HV-8841?', options: ['In-house catering delivery is free on Wednesdays for all orders.', 'The $620 catering order exceeded the $500 minimum threshold.', 'CleanWaters Alliance picked up the pastries themselves.', 'The fee was postponed until November 18.'], key: 'B', explain: 'Footnote Doc 1 ghi rõ chỉ các đơn tiệc DƯỚI $500 mới chịu phí giao $40; đơn tiệc của khách là $620 (> $500) nên phí bằng $0.' },
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'What visual feature is included with the Coral Suite according to Document 1?', options: ['Full concert acoustics', 'Dual laser projectors and stage lighting', 'Complimentary airport limousine transfers', 'Outdoor tent seating'], key: 'B', explain: 'Dòng Coral Suite ở Doc 1 ghi rõ: "Dual laser projectors + stage lighting".' },
  { part: 7, passage: P7_ELITE_TRIPLE1, prompt: 'By what date must CleanWaters Alliance settle the $1,260 invoice?', options: ['October 8', 'October 9', 'November 4', 'November 18'], key: 'C', explain: 'Dòng cuối Doc 3 ghi rõ hạn thanh toán: "TOTAL DUE BY NOVEMBER 4: $1,260" (November 18 là bẫy ngày diễn ra sự kiện).' },

  // Elite 990 Set D: Triple Passage #2 — SLA Freight Credit Triangulation (6Q: Q89-Q94)
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'How many total pallets of diagnostic reagents were shipped under Manifest #ACF-309?', options: ['2 pallets', '3 pallets', '10 pallets', '14 pallets'], key: 'B', explain: 'Doc 2 ghi rõ lô hàng gồm "3 pallets of diagnostic reagents" (14 pallets là tổng sản lượng hợp đồng hằng tháng).' },
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'Why did Manifest #ACF-309 qualify for a 100% Express Air shipping credit?', options: ['It arrived 5.5 hours past the 24-hour guarantee due to an internal hub fault, not weather or customs.', 'It was shipped via Priority Rail and arrived after 52 hours.', 'Customs officials in Milan detained the cargo.', 'A snowstorm closed Frankfurt Airport.'], key: 'A', explain: 'Bắc cầu 3 văn bản: Gói Express Air cam kết 24h nhưng thực đi mất 29.5h (trễ 5.5h > ngưỡng 2h), nguyên nhân do lỗi băng chuyền nội bộ tại Zurich (không rơi vào ngoại lệ hải quan hay thời tiết).' },
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'How much shipping credit was issued to BioVanguard Labs for Manifest #ACF-309?', options: ['$135', '$240', '$405', '$720'], key: 'D', explain: 'Tính toán bắc cầu: Gói Express Air có giá $240 mỗi pallet (Doc 1) × 3 pallets trong lô #ACF-309 (Doc 2) × hoàn 100% (Doc 1 & 3) = $720.' },
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'Why was BioVanguard Labs not billed the $30 Temperature Telemetry Add-On fee?', options: ['The telemetry sensors malfunctioned during transit.', 'Its monthly contract volume of 14 pallets exceeds the 10-pallet waiver threshold.', 'Telemetry is free for all single-pallet trial orders.', 'Dr. Rossi declined temperature monitoring.'], key: 'B', explain: 'Doc 1 quy định phí $30 được miễn tự động cho hợp đồng trên 10 pallet/tháng; Doc 2 ghi sản lượng hợp đồng của BioVanguard là 14 pallets/tháng.' },
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'Where did the sorting equipment malfunction take place?', options: ['In Frankfurt', 'In Milan', 'In Zurich', 'In Munich'], key: 'C', explain: 'Cả Doc 2 và Doc 3 đều xác nhận sự cố băng chuyền xảy ra tại trạm trung chuyển Zurich.' },
  { part: 7, passage: P7_ELITE_TRIPLE2, prompt: 'In Document 3, the phrase "Pursuant to" is closest in meaning to', options: ['In accordance with', 'In opposition to', 'Prior to', 'Regardless of'], key: 'A', explain: 'Giới từ pháp lý C1 "Pursuant to our SLA" đồng nghĩa hoàn toàn với "In accordance with" (chiếu theo, đúng theo thỏa thuận SLA).' },

  // Elite 990 Set E: Triple Passage #3 — Academic Journal Review & Preferred vs Mandatory (6Q: Q95-Q100)
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'What type of submission does Meridian Architecture Journal explicitly refuse to review?', options: ['Case studies on commercial retrofits', 'Articles between 4,000 and 6,000 words', 'Unsolicited book reviews', 'Papers co-authored by structural engineers'], key: 'C', explain: 'Doc 1 nêu trực tiếp: "Unsolicited book reviews will not be considered" (bài điểm sách tự gửi không được mời sẽ không được xét duyệt).' },
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'Why did the editorial board withhold immediate final acceptance of Manuscript #MAJ-112 on August 24?', options: ['It was uploaded after the August 20 deadline.', 'It exceeded the 6,000-word maximum length.', 'Table 3 lacked metric unit conversions for wind-load figures.', 'Ar. Lindholm lacked LEED-Platinum certification.'], key: 'C', explain: 'Doc 2 nêu bài nộp ngày 18/8 (đúng hạn), dài 5,200 từ (đúng chuẩn), nhưng Bảng 3 mới chỉ ghi đơn vị hệ Anh mà thiếu đơn vị hệ mét bắt buộc ở Doc 1.' },
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'Why was Ar. Lindholm\'s lack of LEED-Platinum project awards NOT a problem?', options: ['LEED-Platinum experience was only preferred, not mandatory.', 'She promised to earn LEED-Platinum certification by September 1.', 'The journal abolished all environmental criteria.', 'Her co-author sits on the editorial board.'], key: 'A', explain: 'Bắc cầu Doc 1 ("LEED-Platinum projects is preferred") và Doc 2 ("completely fine since that criterion was not mandatory"): phân biệt chuẩn Preferred vs Mandatory.' },
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'What change did Ar. Lindholm\'s structural engineer make before August 26?', options: ['Shortened the paper to 3,500 words', 'Added kilopascal metric equivalents to Table 3', 'Translated the entire article into Swedish', 'Replaced all timber curtain wall photographs'], key: 'B', explain: 'Doc 3 xác nhận kỹ sư kết cấu đã cập nhật Bảng 3 với các giá trị tương đương theo đơn vị kilopascal hệ mét.' },
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'What deadline was given to Ar. Lindholm for uploading her revised manuscript?', options: ['August 18', 'August 20', 'August 24', 'September 1'], key: 'D', explain: 'Câu cuối Doc 3 nêu rõ bản sửa đã được tải lên trước hạn chót chỉnh sửa ngày 1 tháng 9 ("your September 1 revision cutoff"). August 20 là hạn nộp bản thảo lần đầu.' },
  { part: 7, passage: P7_ELITE_TRIPLE3, prompt: 'In Document 2, the word "timely" is closest in meaning to', options: ['punctual every morning', 'well-suited to current industry needs', 'extremely brief', 'temporary'], key: 'B', explain: 'Tính từ "timely" trong nhận xét học thuật ("Timely and insightful empirical findings") nghĩa là hợp thời, đáp ứng đúng vấn đề nóng của ngành hiện tại.' },
];

function buildQuestions(): ToeicUnifiedQuestion[] {
  const allCompact: CompactQ[] = [...P5_CRAWLED, ...P6_CRAWLED, ...P7_ALL];
  if (allCompact.length !== 100) {
    throw new Error(`Expected exactly 100 RC questions, got ${allCompact.length}`);
  }

  const keys: ToeicOptionKey[] = ['A', 'B', 'C', 'D'];
  return allCompact.map((item, idx) => {
    const qNum = 101 + idx; // Standard ETS Reading numbering Q101-Q200 (also renumbered cleanly in part practice)
    const pad = String(qNum).padStart(3, '0');
    const watermarkPayload = `LINGOPRO_ETS990_01_Q${pad}`;
    return {
      id: `ets-990-01-q${pad}`,
      testId: 'ets-990-01',
      questionNumber: qNum,
      part: item.part,
      section: 'reading',
      prompt: item.prompt,
      passage: item.passage,
      options: item.options.map((text, oIdx) => ({
        key: keys[oIdx],
        text,
      })),
      correctAnswer: item.key,
      explanationVi: embedInvisibleWatermark(item.explain, watermarkPayload),
    };
  });
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const questions = buildQuestions();

  const dataset = {
    testId: 'ets-990-01',
    displayId: 'ETS-990-01',
    title: 'Đề Thực Chiến Reading 990 Master — Vol. 01 (100 Câu RC Tuyển Chọn)',
    series: 'Series Chiến Đấu TOEIC 990 Master (Crawled & C1 Triangulation)',
    testNumber: 1,
    questionCount: 100,
    durationMinutes: 75,
    listeningDurationMinutes: 0,
    readingDurationMinutes: 75,
    source: 'ets2026',
    badge: '990 MASTER · 100Q RC',
    questions,
  };

  fs.writeFileSync(OUT_FILE, JSON.stringify(dataset, null, 2) + '\n', 'utf8');

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const existingIdx = catalog.fullTests.findIndex((t: { id: string }) => t.id === 'ets-990-01');
  const catalogEntry = {
    id: 'ets-990-01',
    displayId: 'ETS-990-01',
    title: 'Đề Thực Chiến Reading 990 Master — Vol. 01 (Part 5–7 C1)',
    questionCount: 100,
    durationMinutes: 75,
    source: 'ets2026',
    badge: '990 MASTER',
  };

  if (existingIdx >= 0) {
    catalog.fullTests[existingIdx] = catalogEntry;
  } else {
    catalog.fullTests.unshift(catalogEntry);
    catalog.totalFullTests = catalog.fullTests.length;
    catalog.totalQuestions = (catalog.totalQuestions || 23175) + 100;
  }

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log(`[ETS-990] Generated ${OUT_FILE} (${questions.length} Qs) & registered in catalog (totalFullTests=${catalog.totalFullTests}, totalQuestions=${catalog.totalQuestions})`);
}

main();
