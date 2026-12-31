'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Grid,
  Mic,
  PenTool,
  Play,
  Square,
  Timer,
  Volume2,
} from 'lucide-react';
import {
  playToeicSentenceAudio,
  stopToeicAudio,
} from '@/lib/use-toeic-encyclopedia';

const STUDIO_CURRICULUM = {
  "daily30": [
    {
      "day": 1,
      "label": "Ngày 01",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "I START my MORNING / with a CLEAR PRIORITY LIST ↗ / before CHECKING EMAILS. ↘",
      "shadowSpeak": "I START my MORNING with a CLEAR PRIORITY LIST before CHECKING EMAILS.",
      "chunks": [
        "set clear priorities",
        "tackle urgent tasks",
        "stay on track"
      ],
      "topic": "Thói quen đầu ngày giúp bạn làm việc hiệu quả nhất",
      "frame": "My go-to morning habit is... / It helps me... / As a result..."
    },
    {
      "day": 2,
      "label": "Ngày 02",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "To be HONEST, ↗ / WORKING from HOME / SAVES me OVER an HOUR / in TRAFFIC DAILY. ↘",
      "shadowSpeak": "To be HONEST, WORKING from HOME SAVES me OVER an HOUR in TRAFFIC DAILY.",
      "chunks": [
        "cut commute time",
        "boost deep focus",
        "maintain work-life balance"
      ],
      "topic": "Bạn làm việc hiệu quả hơn ở nhà hay tại văn phòng?",
      "frame": "Personally, I'm far more productive... / First... / Plus..."
    },
    {
      "day": 3,
      "label": "Ngày 03",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "In the FOREGROUND, ↗ / TWO ANALYSTS / are REVIEWING a SALES CHART / on a LAPTOP. ↘",
      "shadowSpeak": "In the FOREGROUND, TWO ANALYSTS are REVIEWING a SALES CHART on a LAPTOP.",
      "chunks": [
        "lean over a desk",
        "gesture toward a screen",
        "jot down notes"
      ],
      "topic": "Tả nhanh không gian bàn làm việc hoặc góc họp của bạn trong 30s",
      "frame": "Right in front of me... / Beside it... / Overall..."
    },
    {
      "day": 4,
      "label": "Ngày 04",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "THANKS for JOINING on TIME; ↗ / let's WALK through / our THREE AGENDA ITEMS. ↘",
      "shadowSpeak": "THANKS for JOINING on TIME; let's WALK through our THREE AGENDA ITEMS.",
      "chunks": [
        "walk through the agenda",
        "stay within budget",
        "wrap up on time"
      ],
      "topic": "Mở đầu một cuộc họp nhóm 10 phút đầu tuần",
      "frame": "Good morning everyone, today we'll cover... / First... / Finally..."
    },
    {
      "day": 5,
      "label": "Ngày 05",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "I CHECK my INBOX / THREE TIMES a DAY ↗ / to AVOID CONSTANT DISTRACTIONS. ↘",
      "shadowSpeak": "I CHECK my INBOX THREE TIMES a DAY to AVOID CONSTANT DISTRACTIONS.",
      "chunks": [
        "mute notifications",
        "respond promptly",
        "batch routine tasks"
      ],
      "topic": "Cách bạn xử lý tin nhắn và email để không bị xao nhãng",
      "frame": "To protect my focus, I usually... / Whenever..."
    },
    {
      "day": 6,
      "label": "Ngày 06",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "JUST to CLARIFY, ↗ / our SUBMISSION DEADLINE / has been MOVED / to NEXT FRIDAY. ↘",
      "shadowSpeak": "JUST to CLARIFY, our SUBMISSION DEADLINE has been MOVED to NEXT FRIDAY.",
      "chunks": [
        "extend the deadline",
        "keep everyone posted",
        "adjust the timeline"
      ],
      "topic": "Thông báo cho đồng nghiệp về việc dời hạn nộp báo cáo",
      "frame": "Quick update for the team: we've moved... / Due to..."
    },
    {
      "day": 7,
      "label": "Ngày 07",
      "week": 1,
      "chId": "ch44",
      "shadowDisplay": "OVERALL, ↗ / the UPDATED ONBOARDING GUIDE / helps NEW HIRES / get UP to SPEED FAST. ↘",
      "shadowSpeak": "OVERALL, the UPDATED ONBOARDING GUIDE helps NEW HIRES get UP to SPEED FAST.",
      "chunks": [
        "get up to speed",
        "hands-on mentoring",
        "ask follow-up questions"
      ],
      "topic": "Cách tốt nhất để giúp nhân viên mới hòa nhập nhanh",
      "frame": "From my experience, the best way is... / For instance..."
    },
    {
      "day": 8,
      "label": "Ngày 08",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "WHEN a CLIENT CALLS, ↗ / I ALWAYS CONFIRM / the EXACT ORDER NUMBER FIRST. ↘",
      "shadowSpeak": "WHEN a CLIENT CALLS, I ALWAYS CONFIRM the EXACT ORDER NUMBER FIRST.",
      "chunks": [
        "verify key details",
        "listen actively",
        "follow up in writing"
      ],
      "topic": "Quy trình 3 bước của bạn khi tiếp nhận yêu cầu từ khách hàng",
      "frame": "First, I make sure to... / Next... / Before finishing..."
    },
    {
      "day": 9,
      "label": "Ngày 09",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "STANDING near the SCREEN, ↗ / the SPEAKER / is EXPLAINING QUARTERLY RESULTS / to the TEAM. ↘",
      "shadowSpeak": "STANDING near the SCREEN, the SPEAKER is EXPLAINING QUARTERLY RESULTS to the TEAM.",
      "chunks": [
        "deliver a presentation",
        "pay close attention",
        "exchange feedback"
      ],
      "topic": "Tả một buổi đào tạo hoặc thuyết trình mà bạn từng tham dự",
      "frame": "The session took place in... / The speaker... / Everyone..."
    },
    {
      "day": 10,
      "label": "Ngày 10",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "To SAVE EVERYONE TIME, ↗ / let's SKIP the LONG RECAP / and FOCUS on BLOCKERS. ↘",
      "shadowSpeak": "To SAVE EVERYONE TIME, let's SKIP the LONG RECAP and FOCUS on BLOCKERS.",
      "chunks": [
        "flag a bottleneck",
        "reassign workload",
        "hit the weekly target"
      ],
      "topic": "Báo cáo nhanh trong buổi họp stand-up sáng nay",
      "frame": "Yesterday I wrapped up... / Today I'm focusing on..."
    },
    {
      "day": 11,
      "label": "Ngày 11",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "A TWENTY-MINUTE WALK / after LUNCH ↗ / HELPS me RECHARGE / for the AFTERNOON. ↘",
      "shadowSpeak": "A TWENTY-MINUTE WALK after LUNCH HELPS me RECHARGE for the AFTERNOON.",
      "chunks": [
        "take a short breather",
        "clear my head",
        "avoid afternoon slump"
      ],
      "topic": "Bạn thường làm gì vào giờ nghỉ trưa để lấy lại năng lượng?",
      "frame": "During my lunch break, I usually... / That way..."
    },
    {
      "day": 12,
      "label": "Ngày 12",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "ACCORDING to the NOTICE, ↗ / the WORKSHOP STARTS at NINE / in CONFERENCE HALL B. ↘",
      "shadowSpeak": "ACCORDING to the NOTICE, the WORKSHOP STARTS at NINE in CONFERENCE HALL B.",
      "chunks": [
        "kick off at nine",
        "register in advance",
        "complimentary refreshments"
      ],
      "topic": "Hướng dẫn đồng nghiệp lịch trình một buổi hội thảo sắp tới",
      "frame": "According to the schedule, it runs from... / Don't forget..."
    },
    {
      "day": 13,
      "label": "Ngày 13",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "ALTHOUGH the PLATFORM is NEW, ↗ / its CLEAN INTERFACE / is EASY to NAVIGATE. ↘",
      "shadowSpeak": "ALTHOUGH the PLATFORM is NEW, its CLEAN INTERFACE is EASY to NAVIGATE.",
      "chunks": [
        "user-friendly interface",
        "automate manual steps",
        "save hours weekly"
      ],
      "topic": "Kể về một phần mềm hoặc ứng dụng hỗ trợ đắc lực nhất cho bạn",
      "frame": "The tool I rely on every day is... / Mainly because..."
    },
    {
      "day": 14,
      "label": "Ngày 14",
      "week": 2,
      "chId": "ch44",
      "shadowDisplay": "If you ASK ME, ↗ / SHARED DOCUMENTATION / PREVENTS MOST TEAM MISTAKES. ↘",
      "shadowSpeak": "If you ASK ME, SHARED DOCUMENTATION PREVENTS MOST TEAM MISTAKES.",
      "chunks": [
        "single source of truth",
        "prevent miscommunication",
        "update in real time"
      ],
      "topic": "Vì sao tài liệu hướng dẫn rõ ràng lại quan trọng khi làm việc nhóm?",
      "frame": "I firmly believe clear notes matter because..."
    },
    {
      "day": 15,
      "label": "Ngày 15",
      "week": 3,
      "chId": "ch44",
      "shadowDisplay": "By FRIDAY AFTERNOON, ↗ / we AIM to FINALIZE / and SIGN OFF on the PROPOSAL. ↘",
      "shadowSpeak": "By FRIDAY AFTERNOON, we AIM to FINALIZE and SIGN OFF on the PROPOSAL.",
      "chunks": [
        "finalize the draft",
        "gather stakeholder input",
        "sign off on"
      ],
      "topic": "Tổng kết kết quả 2 tuần qua và mục tiêu trọng tâm tuần tới",
      "frame": "Over the past two weeks... / Moving into next week..."
    },
    {
      "day": 16,
      "label": "Ngày 16",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "As of THIS MORNING, ↗ / the PAYMENT MODULE / is NINETY PERCENT COMPLETE. ↘",
      "shadowSpeak": "As of THIS MORNING, the PAYMENT MODULE is NINETY PERCENT COMPLETE.",
      "chunks": [
        "hit a key milestone",
        "stay on schedule",
        "close out remaining tasks"
      ],
      "topic": "Báo cáo tiến độ dự án 3 ý cho quản lý",
      "frame": "As of today, we've completed... / Next up is... / One minor risk is..."
    },
    {
      "day": 17,
      "label": "Ngày 17",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "JUST to CORRECT / an EARLIER NOTE, ↗ / the TRAINING RUNS in ROOM 308, / NOT 105. ↘",
      "shadowSpeak": "JUST to CORRECT an EARLIER NOTE, the TRAINING RUNS in ROOM 308, NOT 105.",
      "chunks": [
        "issue a quick correction",
        "reflect updated figures",
        "avoid any confusion"
      ],
      "topic": "Đính chính một thông tin lịch trình hoặc số liệu bị gửi nhầm",
      "frame": "Actually, I'd like to clarify... / Instead of..."
    },
    {
      "day": 18,
      "label": "Ngày 18",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "DUE to a FLIGHT DELAY, ↗ / we need to PUSH / our CLIENT REVIEW to FOUR P.M. ↘",
      "shadowSpeak": "DUE to a FLIGHT DELAY, we need to PUSH our CLIENT REVIEW to FOUR P.M.",
      "chunks": [
        "reschedule on short notice",
        "accommodate everyone",
        "send a revised invite"
      ],
      "topic": "Gọi điện xin dời buổi họp khách hàng sang cuối giờ chiều",
      "frame": "Unfortunately, due to... / Would 4 P.M. work for you?"
    },
    {
      "day": 19,
      "label": "Ngày 19",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "I COMPLETELY UNDERSTAND ↗ / why this SHIPPING DELAY / has been FRUSTRATING for your TEAM. ↘",
      "shadowSpeak": "I COMPLETELY UNDERSTAND why this SHIPPING DELAY has been FRUSTRATING for your TEAM.",
      "chunks": [
        "acknowledge the frustration",
        "investigate right away",
        "offer a practical fix"
      ],
      "topic": "Xoa dịu khách hàng khi đơn hàng giao trễ 2 ngày",
      "frame": "Thank you for flagging this... / We've arranged express delivery..."
    },
    {
      "day": 20,
      "label": "Ngày 20",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "We've ISOLATED the SERVER ISSUE ↗ / and EXPECT FULL RECOVERY / within THIRTY MINUTES. ↘",
      "shadowSpeak": "We've ISOLATED the SERVER ISSUE and EXPECT FULL RECOVERY within THIRTY MINUTES.",
      "chunks": [
        "contain the outage",
        "root-cause check",
        "share hourly updates"
      ],
      "topic": "Thông báo ngắn gọn hướng xử lý một sự cố kỹ thuật/vận hành khẩn",
      "frame": "Here's where things stand... / Our team is..."
    },
    {
      "day": 21,
      "label": "Ngày 21",
      "week": 3,
      "chId": "ch45",
      "shadowDisplay": "UPGRADING our SYSTEM NOW ↗ / will CUT MANUAL WORK / by TWENTY PERCENT next QUARTER. ↘",
      "shadowSpeak": "UPGRADING our SYSTEM NOW will CUT MANUAL WORK by TWENTY PERCENT next QUARTER.",
      "chunks": [
        "justify the upfront cost",
        "strong return on investment",
        "save recurring hours"
      ],
      "topic": "Thuyết phục cấp trên phê duyệt mua công cụ/thiết bị mới",
      "frame": "While there's an initial cost, it pays off by..."
    },
    {
      "day": 22,
      "label": "Ngày 22",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "To PREVENT TEAM BURNOUT, ↗ / I RECOMMEND BRINGING on / ONE PART-TIME COORDINATOR. ↘",
      "shadowSpeak": "To PREVENT TEAM BURNOUT, I RECOMMEND BRINGING on ONE PART-TIME COORDINATOR.",
      "chunks": [
        "redistribute the workload",
        "protect output quality",
        "peak-season support"
      ],
      "topic": "Đề xuất bổ sung nhân sự hỗ trợ trong mùa cao điểm dự án",
      "frame": "Over the past month, ticket volume rose... / Therefore..."
    },
    {
      "day": 23,
      "label": "Ngày 23",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "That's a VALID POINT; ↗ / STILL, we should WEIGH / the DATA SECURITY RISKS CAREFULLY. ↘",
      "shadowSpeak": "That's a VALID POINT; STILL, we should WEIGH the DATA SECURITY RISKS CAREFULLY.",
      "chunks": [
        "see where you're coming from",
        "raise a valid concern",
        "weigh the trade-offs"
      ],
      "topic": "Phản biện lịch sự khi đồng nghiệp muốn bỏ qua bước kiểm thử chất lượng",
      "frame": "I see the speed benefit; however, skipping QA risks..."
    },
    {
      "day": 24,
      "label": "Ngày 24",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "We can MEET FRIDAY'S DEADLINE ↗ / IF we NARROW the SCOPE / to the CORE FEATURES. ↘",
      "shadowSpeak": "We can MEET FRIDAY'S DEADLINE IF we NARROW the SCOPE to the CORE FEATURES.",
      "chunks": [
        "narrow the initial scope",
        "phased rollout",
        "protect core quality"
      ],
      "topic": "Đàm phán phạm vi bàn giao khi đối tác ép rút ngắn thời gian",
      "frame": "To hit Friday without sacrificing quality, I propose..."
    },
    {
      "day": 25,
      "label": "Ngày 25",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "A STRUCTURED HYBRID POLICY ↗ / BALANCES DEEP FOCUS / with IN-PERSON TEAMWORK. ↘",
      "shadowSpeak": "A STRUCTURED HYBRID POLICY BALANCES DEEP FOCUS with IN-PERSON TEAMWORK.",
      "chunks": [
        "retain skilled talent",
        "set core anchor days",
        "cross-team synergy"
      ],
      "topic": "Trình bày quan điểm Q11 về mô hình làm việc kết hợp (Hybrid)",
      "frame": "I strongly support hybrid schedules for two reasons..."
    },
    {
      "day": 26,
      "label": "Ngày 26",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "AI TOOLS SPEED up DRAFTING, ↗ / yet HUMANS must STILL VERIFY / EVERY FINAL FIGURE. ↘",
      "shadowSpeak": "AI TOOLS SPEED up DRAFTING, yet HUMANS must STILL VERIFY EVERY FINAL FIGURE.",
      "chunks": [
        "speed up routine drafting",
        "human oversight",
        "strict quality guardrails"
      ],
      "topic": "Nêu quan điểm về việc ứng dụng AI trong công việc văn phòng",
      "frame": "Used responsibly, AI boosts speed; that said, we still need..."
    },
    {
      "day": 27,
      "label": "Ngày 27",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "ACCORDING to the FOOTNOTE, ↗ / AFTERNOON WORKSHOPS / have been RELOCATED to HALL C. ↘",
      "shadowSpeak": "ACCORDING to the FOOTNOTE, AFTERNOON WORKSHOPS have been RELOCATED to HALL C.",
      "chunks": [
        "contrary to the first draft",
        "worth noting that",
        "double-check the venue"
      ],
      "topic": "Tổng hợp 2 buổi học từ bảng lịch trình kèm lưu ý đổi phòng (Q10)",
      "frame": "There are two sessions available... / Please note that..."
    },
    {
      "day": 28,
      "label": "Ngày 28",
      "week": 4,
      "chId": "ch45",
      "shadowDisplay": "In my PREVIOUS PROJECT, ↗ / I STREAMLINED REPORTING / and HALVED TURNAROUND TIME. ↘",
      "shadowSpeak": "In my PREVIOUS PROJECT, I STREAMLINED REPORTING and HALVED TURNAROUND TIME.",
      "chunks": [
        "take full ownership",
        "measurable business impact",
        "align stakeholders"
      ],
      "topic": "Kể lại một lần bạn cải tiến quy trình hoặc giải quyết khó khăn tại chỗ làm",
      "frame": "The main bottleneck was... / I stepped in to... / Ultimately..."
    },
    {
      "day": 29,
      "label": "Ngày 29",
      "week": 5,
      "chId": "ch45",
      "shadowDisplay": "By RUNNING a SMALL PILOT FIRST, ↗ / we TEST REAL DEMAND / before SCALING UP. ↘",
      "shadowSpeak": "By RUNNING a SMALL PILOT FIRST, we TEST REAL DEMAND before SCALING UP.",
      "chunks": [
        "run a two-week pilot",
        "gather user feedback",
        "minimize financial risk"
      ],
      "topic": "Đề xuất hướng đi an toàn khi công ty phân vân giữa hai lựa chọn lớn",
      "frame": "Rather than committing full budget immediately, let's..."
    },
    {
      "day": 30,
      "label": "Ngày 30",
      "week": 5,
      "chId": "ch45",
      "shadowDisplay": "LOOKING BACK over THIRTY DAYS, ↗ / I can ARTICULATE my IDEAS / CLEARLY and on TIME. ↘",
      "shadowSpeak": "LOOKING BACK over THIRTY DAYS, I can ARTICULATE my IDEAS CLEARLY and on TIME.",
      "chunks": [
        "respond under pressure",
        "structure thoughts fast",
        "land a clean close"
      ],
      "topic": "Bài kiểm tra tổng duyệt liên hoàn: 1 tranh 30s + 1 đính chính lịch 30s + 1 quan điểm 60s không nghỉ",
      "frame": "State main point -> Give 1 concrete reason/example -> Close cleanly."
    }
  ],
  "writingTasks": {
    "q1_5": [
      {
        "id": "w1",
        "title": "Q1 · Bàn làm việc góc văn phòng",
        "scene": "Ảnh chụp một nam nhân viên mặc vest đang ngồi tại bàn góc cạnh cửa sổ kính, hai tay gõ máy tính xách tay, bên cạnh có tách cà phê và tập hồ sơ.",
        "words": [
          "man",
          "laptop"
        ],
        "roots": [
          "man|men",
          "laptop"
        ],
        "trapHint": "Tuyệt đối KHÔNG tách thành 2 câu ('A man is sitting. He uses a laptop.' -> bị khóa trần 1/3 điểm) và không bỏ quên mạo từ a/the.",
        "model": "A man in a business suit is typing on a laptop at the corner desk.",
        "imageUrl": "/toeic/encyclopedia/photos/wrt-w1.webp"
      },
      {
        "id": "w2",
        "title": "Q2 · Tư vấn khách hàng tại quầy",
        "scene": "Ảnh chụp nữ chuyên viên tư vấn đang mỉm cười trò chuyện với khách hàng đối diện, tay phải chỉ vào biểu đồ trên màn hình máy tính bảng.",
        "words": [
          "talk",
          "while"
        ],
        "roots": [
          "talk",
          "while"
        ],
        "trapHint": "Liên từ phụ thuộc 'while' phải nối mệnh đề hoặc cụm phân từ V-ing trong CÙNG 1 câu duy nhất, tránh lỗi comma splice.",
        "model": "The consultant is smiling warmly while talking to a client across the counter.",
        "imageUrl": "/toeic/encyclopedia/photos/wrt-w2.webp"
      },
      {
        "id": "w3",
        "title": "Q3 · Kho lưu trữ vật tư",
        "scene": "Ảnh chụp nhiều thùng carton đóng băng keo gọn gàng đặt ngay bên dưới chiếc bàn gỗ dài trong phòng kho văn phòng.",
        "words": [
          "box",
          "beneath"
        ],
        "roots": [
          "box",
          "beneath"
        ],
        "trapHint": "'beneath' là giới từ chỉ vị trí cần danh từ có hạn định từ theo sau (beneath the wooden table); danh từ đếm được 'box' phải có mạo từ hoặc chia số nhiều 'boxes'.",
        "model": "Several cardboard boxes are stacked neatly beneath the long wooden table.",
        "imageUrl": "/toeic/encyclopedia/photos/wrt-w3.webp"
      },
      {
        "id": "w4",
        "title": "Q4 · Trạm chờ xe buýt giờ cao điểm",
        "scene": "Ảnh chụp một hàng hành khách cầm cặp tài liệu đứng chờ dưới mái che trạm xe buýt, mặt đường phía trước vẫn trống chưa có xe tới.",
        "words": [
          "wait",
          "but"
        ],
        "roots": [
          "wait",
          "but"
        ],
        "trapHint": "'but' là liên từ đẳng lập nối 2 mệnh đề độc lập có dấu phẩy phía trước (S1 + V1, but S2 + V2).",
        "model": "Commuters are waiting patiently at the shelter, but the shuttle bus has not arrived yet.",
        "imageUrl": "/toeic/encyclopedia/photos/wrt-w4.webp"
      },
      {
        "id": "w5",
        "title": "Q5 · Kiểm toán báo cáo tài chính",
        "scene": "Ảnh chụp kế toán viên đeo kính đang cúi xem bản báo cáo in trên bàn, tay cầm bút đánh dấu từng dòng số liệu.",
        "words": [
          "review",
          "carefully"
        ],
        "roots": [
          "review",
          "carefully"
        ],
        "trapHint": "Chủ ngữ số ít phải chia động từ tương ứng (is reviewing / reviews) và trạng từ 'carefully' bổ nghĩa cho ngoại động từ 'review'.",
        "model": "The senior accountant is reviewing the printed financial statement carefully at her desk.",
        "imageUrl": "/toeic/encyclopedia/photos/wrt-w5.webp"
      },
      {
        "id": "w6",
        "title": "Q5+ · Di chuyển dọc hành lang",
        "scene": "Ảnh chụp trợ lý hành chính ôm một bìa hồ sơ dày trên tay đang bước nhanh dọc hành lang sáng đèn.",
        "words": [
          "carry",
          "corridor"
        ],
        "roots": [
          "carry|carried|carrying|carries",
          "corridor"
        ],
        "trapHint": "Nếu mở đầu bằng phân từ 'Carrying a thick folder,...', chủ ngữ ngay sau dấu phẩy bắt buộc phải là NGƯỜI cầm hồ sơ (tránh lỗi dangling participle).",
        "model": "Carrying a thick binder of contracts, the administrative assistant is walking down the corridor.",
        "imageUrl": "/toeic/encyclopedia/photos/ch40-q6.webp"
      }
    ],
    "q6_7": [
      {
        "id": "e1",
        "title": "Q6 · Khiếu nại lô hàng văn phòng phẩm thiếu & vỡ (OfficeMart #408)",
        "from": "OfficeMart Automated Delivery Confirmation <orders@officemart.example>",
        "subject": "Delivery Completed — Corporate Order #408",
        "incoming": "Thank you for ordering office supplies from OfficeMart. Our courier marked Order #408 as delivered to your headquarters yesterday morning. If there are any issues with your shipment, please reply within 48 hours so our fulfillment team can assist you.",
        "directives": [
          "[P1 + P2] Nêu rõ 2 vấn đề cụ thể với lô hàng #408 vừa nhận (ví dụ: vỡ hộp mực in & thiếu giấy A4 đã tính tiền).",
          "[R1] Đưa ra 1 yêu cầu giải quyết rõ mốc thời gian trước sự kiện của công ty.",
          "[Tone] Giữ văn phong điều hành lịch sự (hedging), tuyệt đối không dùng câu hỏi trách móc hoặc mệnh lệnh cộc lốc."
        ],
        "requiredMarkers": [
          "problem_two",
          "request",
          "closing"
        ],
        "model": "Dear OfficeMart Customer Service Team,\n\nI am writing regarding our recent office supply order (#408), which was delivered to our Hanoi headquarters yesterday morning. Unfortunately, upon inspecting the shipment, we identified two issues that require your immediate attention.\n\nFirst, five of the laser printer toner cartridges arrived with cracked casings and leaked powder inside their boxes. In addition, the shipment was missing ten reams of A4 copy paper that were already billed on our final invoice.\n\nSince our team needs these supplies for an upcoming client seminar this Friday, we kindly request that you dispatch replacement cartridges along with the missing paper via express courier by Thursday afternoon. I have attached photos of the damaged items and the packing slip for your reference.\n\nThank you for your prompt assistance in resolving this matter.\n\nBest regards,\nMinh Nguyen\nProcurement Manager"
      },
      {
        "id": "e2",
        "title": "Q7 · Ứng viên xin dời lịch phỏng vấn & hỏi thông tin (Horizon Media)",
        "from": "David Carter, HR Director <d.carter@horizonmedia.example>",
        "subject": "Interview Invitation — Senior Marketing Analyst",
        "incoming": "Dear Lan, We were impressed by your application for the Senior Marketing Analyst role at Horizon Media and would like to invite you to an in-person interview next Tuesday at 9:30 A.M. Please confirm your availability or let us know if you have any questions.",
        "directives": [
          "[E1] Cảm ơn lời mời và giải thích lý do công việc chính đáng không thể dự phỏng vấn sáng Thứ Ba.",
          "[S1] Đề xuất 2 khung ngày/giờ thay thế cụ thể trong tuần.",
          "[Q1] Đặt 1 câu hỏi lịch sự về nội dung hoặc tài liệu cần chuẩn bị cho buổi phỏng vấn."
        ],
        "requiredMarkers": [
          "apology_reason",
          "two_slots",
          "question"
        ],
        "model": "Dear Mr. Carter,\n\nThank you very much for inviting me to interview for the Senior Marketing Analyst position at Horizon Media. I am truly excited about the opportunity to join your team.\n\nUnfortunately, I am scheduled to deliver a quarterly client presentation out of town on Tuesday morning, which cannot be reassigned on short notice. Would it be possible to reschedule our interview to either Wednesday afternoon between 2:00 P.M. and 5:00 P.M., or anytime on Thursday morning?\n\nIn the meantime, could you please clarify whether I should prepare a short portfolio presentation for the panel during our session?\n\nPlease accept my sincere apologies for any inconvenience this adjustment may cause, and I look forward to hearing from you soon.\n\nSincerely,\nLan Pham"
      },
      {
        "id": "e3",
        "title": "Q7+ · Ban quản lý tòa nhà phản hồi sự cố điều hòa tầng 6",
        "from": "Mark Henderson, Tenant Operations <m.henderson@apexconsulting.example>",
        "subject": "Weak Air Conditioning in Suite 604 Yesterday",
        "incoming": "Dear Ms. Davis, Yesterday afternoon the air-conditioning system on the sixth floor barely cooled our conference rooms during a three-hour client workshop. Could you let us know what happened and how this is being prevented from recurring?",
        "directives": [
          "[E1] Xin lỗi khách thuê và giải thích nguyên nhân kỹ thuật khiến điều hòa tầng 6 hoạt động yếu hôm qua.",
          "[I1] Nêu rõ 1 biện pháp khắc phục triệt để mà đội kỹ thuật đã hoàn tất.",
          "[R1] Hướng dẫn khách 1 kênh liên hệ trực tiếp nếu cần hỗ trợ tức thì."
        ],
        "requiredMarkers": [
          "apology_reason",
          "fix_action",
          "contact_guide"
        ],
        "model": "Dear Mr. Henderson,\n\nThank you for bringing the air-conditioning issue in Suite 604 to our attention, and please accept our sincere apologies for the discomfort your team and clients experienced yesterday afternoon.\n\nUpon inspection, our engineering team discovered that a pressure sensor in the sixth-floor chiller valve had malfunctioned during peak afternoon temperatures, restricting cool airflow to the east wing.\n\nLast night, our technicians replaced the faulty valve assembly, recalibrated the thermostats across all sixth-floor suites, and scheduled automated daily pressure checks so this problem will not recur. Should you notice any temperature fluctuation in the future, please call our 24/7 Facilities Desk at extension 800 for immediate assistance.\n\nThank you for your patience and continued partnership.\n\nWarm regards,\n Elena Davis\nBuilding Operations Manager"
      }
    ],
    "q8": [
      {
        "id": "essay1",
        "title": "Q8 Đề 1 · Làm việc nhóm (Teamwork) vs Làm việc độc lập (Independent Work)",
        "prompt": "Some people believe that employees perform better when they work in teams rather than working independently. To what extent do you agree or disagree? Give reasons and specific examples to support your opinion.",
        "checklist": [
          "Tối thiểu 300+ từ (vùng tối ưu 320–380 từ) chia làm 4 đoạn rõ rệt.",
          "Mở bài (45–60 từ): Paraphrase đề + Câu luận điểm (Thesis) nêu trực diện quan điểm & 2 trục lý do.",
          "Thân bài 1 (105–125 từ): Lý do 1 + Ví dụ thực tế doanh nghiệp (For instance, during a recent rollout at my company...).",
          "Thân bài 2 (105–125 từ): Lý do 2 + Nhượng bộ ngắn (Admittedly... Nevertheless...) + Ví dụ kiểm chứng.",
          "Kết bài (40–55 từ): Khẳng định lại luận điểm bằng từ vựng họ từ C1 mới (không chép nguyên câu mở bài)."
        ],
        "model": "In today's complex corporate environment, organizations constantly debate whether collaborative teamwork or independent execution yields superior results. While solo work suits certain routine tasks, I firmly believe that employees achieve significantly higher performance when working in structured teams because collaboration accelerates problem-solving and strengthens quality control.\n\nFirst and foremost, pooling diverse expertise enables teams to resolve multifaceted challenges far faster than any individual working in isolation. Modern business projects rarely fall within a single discipline; they require coordination across technical, financial, and customer-facing perspectives. When specialists brainstorm together, they share practical shortcuts and spot hidden bottlenecks early. For instance, during a recent software rollout at my company, our developers collaborated directly with customer support staff from day one. Because support agents highlighted recurring user complaints early in the design phase, the engineering team streamlined the interface immediately, cutting total development time by nearly twenty percent.\n\nFurthermore, team-based workflows establish a built-in peer-review mechanism that mitigates costly mistakes while fostering mutual accountability. Admittedly, critics sometimes argue that group discussions can consume extra time if meetings lack clear agendas. Nevertheless, well-managed teams offset this minor cost by catching blind spots that a tired individual would easily overlook. To illustrate, in our financial consulting department, two analysts always cross-check major client proposals before submission. Last quarter, this collaborative review uncovered a subtle pricing discrepancy in an international tender, saving our firm from a substantial revenue loss and reinforcing our reputation for reliability.\n\nIn light of these factors, structured teamwork clearly outperforms isolated effort in most professional settings. By combining complementary skills and maintaining rigorous peer oversight, collaborative teams consistently deliver faster, more accurate, and more innovative outcomes for their organizations."
      },
      {
        "id": "essay2",
        "title": "Q8 Đề 2 · Tuần làm việc nén 4 ngày (4×10h) vs Truyền thống 5 ngày (5×8h)",
        "prompt": "Many companies are choosing between offering employees a four-day condensed workweek (ten hours per day) or keeping the traditional five-day schedule (eight hours per day). Which schedule do you think is better for businesses and employees? Support your response with reasons and examples.",
        "checklist": [
          "Tối thiểu 300+ từ (vùng tối ưu 320–380 từ) chia làm 4 đoạn rõ rệt.",
          "Chốt dứt khoát 1 phương án tối ưu hơn trong câu Thesis, không đứng nước đôi 50/50.",
          "Phân tích lợi ích kép cho cả nhân sự (retention / deep focus) lẫn doanh nghiệp (overhead / productivity).",
          "Sử dụng ít nhất 4 liên từ C1 (Primarily, Furthermore, Admittedly, Nevertheless, In light of these factors)."
        ],
        "model": "As organizations seek effective ways to modernize workplace policies, the choice between a condensed four-day workweek and a traditional five-day schedule has gained widespread attention. Although ten-hour workdays require disciplined energy management, I am convinced that the four-day condensed schedule is superior because it reduces employee burnout while lowering operational overhead.\n\nPrimarily, granting employees a full three-day weekend significantly enhances work-life balance, which directly bolsters focus and staff retention. Under a conventional five-day routine, urban professionals spend ten separate trips commuting through congested traffic and often use Saturdays merely to recover from exhaustion. An extra weekday off allows staff to handle personal appointments, upskill, and return on Monday fully recharged. For example, when our regional logistics division piloted a four-day schedule last year, sick-leave absences dropped by thirty percent within one quarter, and quarterly delivery accuracy actually rose because dispatchers worked with sharper concentration.\n\nFurthermore, consolidating operations into four active days generates measurable cost savings and uninterrupted deep-work blocks for businesses. Admittedly, some managers worry that client inquiries on Fridays might go unanswered. Nevertheless, companies can easily resolve this by rotating two staggered schedules—Monday through Thursday and Tuesday through Friday—ensuring seamless five-day customer coverage. At my former accounting firm, adopting this staggered four-day model reduced office electricity and cooling expenses by eighteen percent while extending daily client service hours from eight hours to ten hours.\n\nIn conclusion, a well-structured four-day condensed workweek offers a clear strategic advantage over the traditional five-day model. By eliminating unnecessary commuting fatigue and optimizing facility utilization, organizations can cultivate a healthier, more loyal, and far more productive workforce."
      }
    ]
  },
  "l1Traps": [
    {
      "bad": "\\bdiscuss\\s+about\\b",
      "fix": "discuss + tân ngữ trực tiếp (bỏ 'about', ví dụ: discuss the schedule)"
    },
    {
      "bad": "\\breply\\s+(?!to\\b)(?:my|your|the|our|his|her|this)\\b",
      "fix": "reply to + tân ngữ (ví dụ: reply to your email)"
    },
    {
      "bad": "\\bexplain\\s+(?:me|us|him|her|them)\\b",
      "fix": "explain [something] to [somebody] (không dùng 'explain me')"
    },
    {
      "bad": "\\bcontact\\s+with\\b",
      "fix": "contact + tân ngữ trực tiếp (bỏ 'with', hoặc dùng get in touch with)"
    },
    {
      "bad": "\\brequest\\s+for\\s+(?:a|an|the|your|our)\\b",
      "fix": "ngoại động từ 'request + N' không đi với 'for' (hoặc dùng submit a request for)"
    },
    {
      "bad": "\\bthank\\s+for\\b",
      "fix": "Thank you for... / Thanks for... (không viết 'Thank for')"
    },
    {
      "bad": "\\blook(?:ing)?\\s+forward\\s+to\\s+(?:hear|receive|meet|see|work)\\b",
      "fix": "look forward to + V-ing (ví dụ: look forward to hearing from you)"
    },
    {
      "bad": "\\bregret\\s+to\\s+informing\\b",
      "fix": "regret to inform you that... (to + V nguyên thể)"
    },
    {
      "bad": "\\bapologize\\s+(?:you|him|her|them|our\\s+client)\\b",
      "fix": "apologize to [somebody] for [something]"
    },
    {
      "bad": "\\battach\\s+with\\b",
      "fix": "attached please find... / I have attached [X] for your reference"
    },
    {
      "bad": "\\bprovide\\s+(?:me|us|you|customers|clients)\\s+(?!with\\b)[a-z]+\\b",
      "fix": "provide [somebody] with [something] (hoặc provide [something] to [somebody])"
    },
    {
      "bad": "\\binform\\s+to\\s+(?:you|us|them|customers)\\b",
      "fix": "inform [somebody] of/that... (bỏ 'to' sau inform)"
    },
    {
      "bad": "\\bdespite\\s+of\\b",
      "fix": "despite + N/V-ing (bỏ 'of', hoặc dùng in spite of)"
    },
    {
      "bad": "\\bcomplain\\s+(?!about\\b|to\\b|of\\b|that\\b)(?:the|our|my|this)\\b",
      "fix": "complain about [something] (hoặc express concern regarding)"
    },
    {
      "bad": "\\bconfirm\\s+about\\b",
      "fix": "confirm + tân ngữ trực tiếp (bỏ 'about')"
    },
    {
      "bad": "\\bapproach\\s+to\\s+(?:the\\s+client|the\\s+manager|us|you)\\b",
      "fix": "động từ approach + tân ngữ trực tiếp (bỏ 'to')"
    }
  ],
  "pictureSpeakingTasks": [
    {
      "id": "p1",
      "title": "Đề 1 · Họp Chiến Lược & Biểu Đồ Tăng Trưởng",
      "imageUrl": "/toeic/encyclopedia/photos/ch15-q3.webp",
      "zones": [
        {
          "zone": "1. Toàn cảnh (3s)",
          "cue": "This picture was taken in a modern corporate boardroom during a strategy presentation."
        },
        {
          "zone": "2. Tiêu điểm giữa (9s)",
          "cue": "At the center, a presenter in a blazer is standing beside a wall screen and pointing at a rising bar chart."
        },
        {
          "zone": "3. Góc trái / Tiền cảnh (6s)",
          "cue": "In the foreground, several colleagues are seated around a conference table with open laptops and notebooks."
        },
        {
          "zone": "4. Góc phải / Hậu cảnh (7s)",
          "cue": "Behind them, natural daylight is streaming through large glass windows overlooking the city."
        },
        {
          "zone": "5. Chốt không khí (5s)",
          "cue": "Overall, everyone appears deeply focused on reviewing the quarterly performance results."
        }
      ],
      "model": "This picture was taken in a modern corporate boardroom during a strategy briefing. In the center, a presenter in business attire is standing beside a projection screen and pointing at an upward bar chart. Around the conference table in the foreground, her colleagues are listening attentively with laptops and printed handouts open in front of them. In the background, bright daylight shines through floor-to-ceiling windows. Overall, the team looks highly engaged in evaluating positive quarterly growth."
    },
    {
      "id": "p2",
      "title": "Đề 2 · Quầy Nông Sản Siêu Thị (2 Khách Hàng)",
      "imageUrl": "/toeic/encyclopedia/photos/spk-supermarket.webp",
      "zones": [
        {
          "zone": "1. Toàn cảnh (3s)",
          "cue": "This photograph shows the fresh produce section inside a well-lit supermarket."
        },
        {
          "zone": "2. Tiêu điểm giữa (9s)",
          "cue": "In the middle of the frame, two shoppers are standing side by side inspecting fresh fruit on wooden display racks."
        },
        {
          "zone": "3. Góc trái / Tiền cảnh (6s)",
          "cue": "On the left, one customer is holding a shopping basket while reaching for ripe apples."
        },
        {
          "zone": "4. Góc phải / Hậu cảnh (7s)",
          "cue": "Along the right aisle, neatly stacked crates of oranges and leafy vegetables are arranged under clear price signs."
        },
        {
          "zone": "5. Chốt không khí (5s)",
          "cue": "Overall, it seems to be a calm and pleasant grocery shopping moment."
        }
      ],
      "model": "This photograph captures the fresh produce aisle of a bright, tidy supermarket. In the center, a man and a woman are standing next to tiered wooden shelves and examining fresh fruit together. One of the shoppers is holding a basket while selecting apples from the display, while crates of oranges and green vegetables are neatly arranged further down the aisle. Overall, the store looks well stocked and offers a relaxed shopping atmosphere."
    },
    {
      "id": "p3",
      "title": "Đề 3 · Tư Vấn Khách Hàng Tại Quầy Giao Dịch",
      "imageUrl": "/toeic/encyclopedia/photos/wrt-w2.webp",
      "zones": [
        {
          "zone": "1. Toàn cảnh (3s)",
          "cue": "This scene takes place at a customer consultation counter in a contemporary office."
        },
        {
          "zone": "2. Tiêu điểm giữa (9s)",
          "cue": "Across the counter, a female specialist is smiling warmly while explaining data on a tablet screen to a client."
        },
        {
          "zone": "3. Góc trái / Tiền cảnh (6s)",
          "cue": "On the desk surface, a digital tablet and service brochures are positioned within easy view of both people."
        },
        {
          "zone": "4. Góc phải / Hậu cảnh (7s)",
          "cue": "In the background, clean interior lighting and indoor plants create a welcoming reception area."
        },
        {
          "zone": "5. Chốt không khí (5s)",
          "cue": "Overall, the interaction looks professional, courteous, and productive."
        }
      ],
      "model": "This picture was taken at a customer service desk inside a modern office lobby. In the center of the scene, a female consultant is smiling warmly and pointing at a chart on a tablet while speaking with a client across the counter. The client is leaning forward slightly to follow her explanation. Behind them, soft lighting and tidy shelving give the reception space a polished appearance. Overall, it appears to be a helpful one-on-one consultation."
    },
    {
      "id": "p4",
      "title": "Đề 4 · Bến Du Thuyền Bình Minh (Tranh Tĩnh Không Người)",
      "imageUrl": "/toeic/encyclopedia/photos/ch15-q4.webp",
      "zones": [
        {
          "zone": "1. Toàn cảnh (3s)",
          "cue": "This outdoor photograph depicts a quiet harbor marina early in the morning with nobody in sight."
        },
        {
          "zone": "2. Tiêu điểm giữa (9s)",
          "cue": "In the center, several white sailboats and yachts are moored neatly in a row along a wooden pier."
        },
        {
          "zone": "3. Góc trái / Tiền cảnh (6s)",
          "cue": "In the foreground, calm water reflects the hulls and tall masts of the docked vessels."
        },
        {
          "zone": "4. Góc phải / Hậu cảnh (7s)",
          "cue": "Along the distant shoreline in the background, low coastal buildings sit beneath a clear morning sky."
        },
        {
          "zone": "5. Chốt không khí (5s)",
          "cue": "Overall, the harbor looks peaceful and well organized before daily activity begins."
        }
      ],
      "model": "This outdoor photograph shows a tranquil marina along the coast with no people present. Extending across the center, several white boats are tied securely next to a long wooden dock. In the foreground, the calm surface of the water clearly reflects the masts and ropes, while coastal buildings and a gentle horizon can be seen in the distance. Overall, the scene conveys a peaceful morning atmosphere before any passengers arrive."
    }
  ]
} as const;

type StudioModeKey = 'speaking' | 'picture_q3_4' | 'writing';
type WritingTabKey = 'q1_5' | 'q6_7' | 'q8';

interface AuditCheck {
  ok: boolean;
  label: string;
}

interface WritingAuditResult {
  scoreLabel: string;
  wc: number;
  checks: AuditCheck[];
  traps: string[];
}

interface Q8FourBoxParts {
  intro: string;
  body1: string;
  body2: string;
  conclusion: string;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface ToeicDailySpeakingWritingStudioProps {
  completedDays?: number[];
  onToggleDay?: (day: number) => void;
  onJumpToChapter?: (chapterId: string) => void;
}

const Q8_STARTER_CHIPS: Record<keyof Q8FourBoxParts, readonly string[]> = {
  intro: [
    "In today's rapidly evolving corporate landscape, organizations frequently debate whether ",
    'I firmly believe that this approach delivers superior long-term value for two primary reasons.',
  ],
  body1: [
    'First and foremost, implementing this policy significantly enhances operational efficiency. ',
    'For instance, during a recent cross-functional rollout at my company last quarter, ',
  ],
  body2: [
    'Admittedly, some critics contend that the initial transition may require extra coordination. ',
    'Nevertheless, the sustained gains in employee retention and client satisfaction far outweigh these short-term adjustments.',
  ],
  conclusion: [
    'In light of these operational and financial advantages, I am convinced that ',
    'Ultimately, companies that adopt this strategy position themselves for durable growth.',
  ],
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m < 10 ? '0' + m : m}:${r < 10 ? '0' + r : r}`;
}

function countWordsPlain(s: string): number {
  const t = s.trim();
  return t ? t.split(/\s+/).filter(Boolean).length : 0;
}

function buildFadedFrameHint(fullFrame: string, roundSec: 60 | 45 | 30): string {
  if (roundSec === 60) return fullFrame;
  const words = fullFrame.trim().split(/\s+/);
  if (roundSec === 45) {
    return `${words.slice(0, 4).join(' ')} ... [Tự nối ý chính không đọc nguyên câu]`;
  }
  return '[Vòng 30s Phản xạ thi thật — Tự mở lời trong 1,5 giây không nhìn khung chữ]';
}

export function ToeicDailySpeakingWritingStudio({
  completedDays = [],
  onToggleDay,
  onJumpToChapter,
}: ToeicDailySpeakingWritingStudioProps) {
  const [studioMode, setStudioMode] = useState<StudioModeKey>('speaking');

  // Deep-link support: /toeic/learn?view=speaking-writing&swTab=writing|picture
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const swTab = new URLSearchParams(window.location.search).get('swTab');
    if (swTab === 'writing') {
      setStudioMode('writing');
    } else if (swTab === 'picture' || swTab === 'q3_4') {
      setStudioMode('picture_q3_4');
    }
  }, []);

  // 30-Day Daily Speaking + Q3-Q4 Picture Speaking shared WebAudio telemetry
  const [activeDay, setActiveDay] = useState<number>(1);
  const [showAll30Days, setShowAll30Days] = useState<boolean>(false);
  const [streakSaver, setStreakSaver] = useState<boolean>(false);
  const [roundSec, setRoundSec] = useState<60 | 45 | 30>(60);
  const [remSec, setRemSec] = useState<number>(60);
  const [recording, setRecording] = useState<boolean>(false);
  const [rmsPct, setRmsPct] = useState<number>(0);
  const [activeSpeechMs, setActiveSpeechMs] = useState<number>(0);
  const [hesitations, setHesitations] = useState<number>(0);
  const [launchLatencyMs, setLaunchLatencyMs] = useState<number | null>(null);
  const [autoSyllables, setAutoSyllables] = useState<number>(0);
  const [recognizedWords, setRecognizedWords] = useState<number>(0);
  const [peekFrame30s, setPeekFrame30s] = useState<boolean>(false);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [flashCountdown, setFlashCountdown] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>(
    'Chu trình 11 phút/ngày: Nghe mẫu Neural TTS -> Bật 3 cụm C1 trong 5 giây -> Thu âm nén 60s -> 45s -> 30s tự động đo WPM.'
  );

  // Tab 2: Speaking Q3-Q4 30s Real Photo Arena state
  const [picIdx, setPicIdx] = useState<number>(0);
  const [show5ZoneGrid, setShow5ZoneGrid] = useState<boolean>(true);
  const [showPicModel, setShowPicModel] = useState<boolean>(false);
  const [picPrepRem, setPicPrepRem] = useState<number>(0);

  // Tab 3: Writing state (with Q1-Q5 real photos & Q8 4-box builder)
  const [wrtTab, setWrtTab] = useState<WritingTabKey>('q1_5');
  const [wrtIdx, setWrtIdx] = useState<number>(0);
  const [wrtDrafts, setWrtDrafts] = useState<Record<string, string>>({});
  const [wrtRemSec, setWrtRemSec] = useState<number>(96);
  const [wrtRunning, setWrtRunning] = useState<boolean>(false);
  const [showModel, setShowModel] = useState<boolean>(false);
  const [showQ15Hint, setShowQ15Hint] = useState<boolean>(false);
  const [q8GuidedMode, setQ8GuidedMode] = useState<boolean>(true);
  const [q8BoxesByTask, setQ8BoxesByTask] = useState<Record<string, Q8FourBoxParts>>({});
  const [lastAudit, setLastAudit] = useState<WritingAuditResult | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognitionInstance | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wrtTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentMission = useMemo(
    () => STUDIO_CURRICULUM.daily30.find((d) => d.day === activeDay) ?? STUDIO_CURRICULUM.daily30[0],
    [activeDay]
  );

  const currentPicTask = useMemo(
    () =>
      STUDIO_CURRICULUM.pictureSpeakingTasks[picIdx] ??
      STUDIO_CURRICULUM.pictureSpeakingTasks[0],
    [picIdx]
  );

  const stopRecordingSession = useCallback((finalize: boolean) => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (prepTimerRef.current) {
      clearInterval(prepTimerRef.current);
      prepTimerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        /* ignore */
      }
      speechRecRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setRecording(false);
    setRmsPct(0);
    if (finalize) {
      setStatusMsg('Đã hoàn tất lượt ghi âm. Tốc độ WPM đã được tính tự động từ chuỗi đỉnh âm tiết giọng nói của bạn!');
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRecordingSession(false);
      stopToeicAudio();
      if (wrtTimerRef.current) clearInterval(wrtTimerRef.current);
    };
  }, [stopRecordingSession]);

  const playModelAudio = useCallback(
    (text: string, accent: 'en-US' | 'en-GB' = 'en-US', rate = 0.96) => {
      const clean = text.replace(/[/↗↘*`]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return;
      playToeicSentenceAudio(clean, {
        accent: accent === 'en-GB' ? 'UK' : 'US',
        rate,
      });
    },
    []
  );

  const startTimedRecording = useCallback(
    async (targetSeconds: number, startBanner: string) => {
      stopRecordingSession(false);
      stopToeicAudio();
      setPicPrepRem(0);
      setRemSec(targetSeconds);
      setActiveSpeechMs(0);
      setHesitations(0);
      setLaunchLatencyMs(null);
      setAutoSyllables(0);
      setRecognizedWords(0);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined'
      ) {
        setRecording(true);
        setStatusMsg(
          'Đang chạy đồng hồ bấm giờ (Trình duyệt trong ứng dụng không mở API micro — mở bằng Chrome/Safari để thu âm & tự đo WPM).'
        );
        timerRef.current = setInterval(() => {
          setRemSec((prev) => {
            if (prev <= 1) {
              stopRecordingSession(true);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        streamRef.current = stream;

        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        const chunks: BlobPart[] = [];
        rec.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        rec.onstop = () => {
          if (chunks.length > 0) {
            const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            setAudioUrl((old) => {
              if (old) URL.revokeObjectURL(old);
              return URL.createObjectURL(blob);
            });
          }
        };
        rec.start(250);
        recorderRef.current = rec;

        // Optional Web Speech live word tally when browser supports SpeechRecognition
        const winAny = window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognitionInstance;
        };
        const SR = winAny.SpeechRecognition || winAny.webkitSpeechRecognition;
        if (SR) {
          try {
            const sr = new SR();
            sr.lang = 'en-US';
            sr.continuous = true;
            sr.interimResults = true;
            sr.onresult = (ev) => {
              let transcript = '';
              for (let i = 0; i < ev.results.length; i += 1) {
                const item = ev.results[i];
                if (item && item[0]) transcript += ` ${item[0].transcript}`;
              }
              const wc = countWordsPlain(transcript);
              if (wc > 0) setRecognizedWords(wc);
            };
            sr.onerror = () => undefined;
            sr.start();
            speechRecRef.current = sr;
          } catch {
            // Ignore SpeechRecognition restriction; syllable-nucleus detector covers 100% of browsers
          }
        }

        // De Jong & Wempe (2009) smoothed RMS intensity-peak syllable-nucleus detector ($0, 100% offline-safe)
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) {
          const ctx = new AC();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);
          const buf = new Float32Array(analyser.fftSize);
          const startAt = performance.now();
          let lastAt = startAt;
          let silenceMs = 0;
          let spokeOnce = false;

          let smoothEnv = 0;
          let valleyEnv = 0;
          let currentPeakEnv = 0;
          let armedForPeak = false;
          let lastNucleusAt = 0;

          const loop = () => {
            const now = performance.now();
            const dt = Math.min(100, Math.max(0, now - lastAt));
            lastAt = now;
            analyser.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i += 1) sum += buf[i] * buf[i];
            const rms = Math.sqrt(sum / buf.length);
            smoothEnv = smoothEnv * 0.72 + rms * 0.28;
            setRmsPct(Math.min(100, Math.round(smoothEnv * 440)));

            // Syllable-nucleus peak-dip state machine
            if (!armedForPeak) {
              valleyEnv = Math.min(valleyEnv, smoothEnv);
              if (smoothEnv >= 0.023 && smoothEnv - valleyEnv >= 0.0075) {
                armedForPeak = true;
                currentPeakEnv = smoothEnv;
              }
            } else if (smoothEnv > currentPeakEnv) {
              currentPeakEnv = smoothEnv;
            } else if (
              smoothEnv <= currentPeakEnv * 0.80 ||
              smoothEnv < 0.017
            ) {
              if (now - lastNucleusAt >= 125) {
                lastNucleusAt = now;
                setAutoSyllables((n) => n + 1);
              }
              armedForPeak = false;
              valleyEnv = smoothEnv;
              currentPeakEnv = 0;
            }

            if (rms >= 0.018) {
              if (!spokeOnce) {
                spokeOnce = true;
                setLaunchLatencyMs(Math.round(now - startAt));
              } else if (silenceMs >= 800) {
                setHesitations((h) => h + 1);
              }
              silenceMs = 0;
              setActiveSpeechMs((ms) => ms + dt);
            } else if (spokeOnce) {
              silenceMs += dt;
            }
            rafRef.current = requestAnimationFrame(loop);
          };
          rafRef.current = requestAnimationFrame(loop);
        }

        setRecording(true);
        setStatusMsg(startBanner);
        timerRef.current = setInterval(() => {
          setRemSec((prev) => {
            if (prev <= 1) {
              stopRecordingSession(true);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      } catch {
        setStatusMsg(
          'Không thể cấp quyền micro (nếu đang mở trong Zalo/Messenger WebView, hãy chọn Mở bằng Safari/Chrome).'
        );
      }
    },
    [stopRecordingSession]
  );

  const startSpeakingRound = useCallback(() => {
    void startTimedRecording(
      roundSec,
      `Đang ghi âm vòng ${roundSec}s — Mở câu ngay trong 1,5s đầu, hệ thống đang tự đếm âm tiết & WPM!`
    );
  }, [roundSec, startTimedRecording]);

  const startPicture30sExam = useCallback(
    (with45sPrep: boolean) => {
      stopRecordingSession(false);
      if (!with45sPrep) {
        void startTimedRecording(
          30,
          'Đang ghi âm Tả Tranh 30 giây chuẩn Q3–Q4 — Quét đúng 5 vùng không gian từ Toàn cảnh đến Không khí chốt câu!'
        );
        return;
      }
      setPicPrepRem(45);
      setRemSec(30);
      setStatusMsg('45 giây chuẩn bị Q3–Q4: Quét nhanh 5 vùng trên bức ảnh thật trước khi micro tự mở...');
      prepTimerRef.current = setInterval(() => {
        setPicPrepRem((prev) => {
          if (prev <= 1) {
            if (prepTimerRef.current) clearInterval(prepTimerRef.current);
            prepTimerRef.current = null;
            void startTimedRecording(
              30,
              'Hết 45s chuẩn bị — Micro đã mở 30 giây! Mô tả trực tiếp bức ảnh theo 5 vùng!'
            );
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    },
    [startTimedRecording, stopRecordingSession]
  );

  const trigger5sChunkDrill = useCallback(() => {
    setFlashCountdown(5);
    const id = setInterval(() => {
      setFlashCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // Writing helpers + 4-Box Q8 Scaffolded Builder sync
  const wrtKey = `${wrtTab}_${wrtIdx}`;
  const currentDraft = wrtDrafts[wrtKey] ?? '';
  const currentWordCount = useMemo(() => countWordsPlain(currentDraft), [currentDraft]);

  const currentQ8Boxes: Q8FourBoxParts = useMemo(
    () =>
      q8BoxesByTask[wrtKey] ?? {
        intro: '',
        body1: '',
        body2: '',
        conclusion: '',
      },
    [q8BoxesByTask, wrtKey]
  );

  const updateQ8Box = useCallback(
    (partKey: keyof Q8FourBoxParts, val: string) => {
      setQ8BoxesByTask((prev) => {
        const base = prev[wrtKey] ?? { intro: '', body1: '', body2: '', conclusion: '' };
        const nextBoxes = { ...base, [partKey]: val };
        const mergedEssay = [
          nextBoxes.intro.trim(),
          nextBoxes.body1.trim(),
          nextBoxes.body2.trim(),
          nextBoxes.conclusion.trim(),
        ]
          .filter(Boolean)
          .join('\n\n');
        setWrtDrafts((dPrev) => ({ ...dPrev, [wrtKey]: mergedEssay }));
        return { ...prev, [wrtKey]: nextBoxes };
      });
    },
    [wrtKey]
  );

  const appendQ8Starter = useCallback(
    (partKey: keyof Q8FourBoxParts, chip: string) => {
      const existing = currentQ8Boxes[partKey];
      const sep = existing && !existing.endsWith(' ') ? ' ' : '';
      updateQ8Box(partKey, `${existing}${sep}${chip}`);
    },
    [currentQ8Boxes, updateQ8Box]
  );

  const switchWrtTab = useCallback((nextTab: WritingTabKey, nextIdx = 0) => {
    if (wrtTimerRef.current) {
      clearInterval(wrtTimerRef.current);
      wrtTimerRef.current = null;
    }
    setWrtRunning(false);
    setWrtTab(nextTab);
    setWrtIdx(nextIdx);
    setWrtRemSec(nextTab === 'q1_5' ? 96 : nextTab === 'q6_7' ? 600 : 1800);
    setShowModel(false);
    setShowQ15Hint(false);
    setLastAudit(null);
  }, []);

  const toggleWrtTimer = useCallback(() => {
    if (wrtRunning) {
      if (wrtTimerRef.current) clearInterval(wrtTimerRef.current);
      wrtTimerRef.current = null;
      setWrtRunning(false);
      return;
    }
    setWrtRunning(true);
    wrtTimerRef.current = setInterval(() => {
      setWrtRemSec((prev) => {
        if (prev <= 1) {
          if (wrtTimerRef.current) clearInterval(wrtTimerRef.current);
          wrtTimerRef.current = null;
          setWrtRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [wrtRunning]);

  const runWritingAudit = useCallback(() => {
    const text = currentDraft.trim();
    const wc = currentWordCount;
    const checks: AuditCheck[] = [];
    const traps: string[] = [];

    for (const tr of STUDIO_CURRICULUM.l1Traps) {
      if (new RegExp(tr.bad, 'i').test(text)) {
        traps.push(tr.fix);
      }
    }

    if (wrtTab === 'q1_5') {
      const task = STUDIO_CURRICULUM.writingTasks.q1_5[wrtIdx] ?? STUDIO_CURRICULUM.writingTasks.q1_5[0];
      const sents = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
      const oneSent = sents.length === 1 && /[.!?]$/.test(text);
      checks.push({
        ok: oneSent,
        label: oneSent
          ? 'Đạt chuẩn 1 câu hoàn chỉnh duy nhất có dấu kết câu.'
          : `Vi phạm luật 1 câu (hiện tách ${sents.length} câu hoặc thiếu dấu chấm) -> ETS khóa trần 1/3 điểm!`,
      });
      task.roots.forEach((rootPat, i) => {
        const hit = new RegExp(`\\b(?:${rootPat})[a-z]*\\b`, 'i').test(text);
        checks.push({
          ok: hit,
          label: hit
            ? `Đã tích hợp đúng từ khóa bắt buộc #${i + 1} (${task.words[i]}).`
            : `Thiếu từ khóa bắt buộc #${i + 1}: "${task.words[i]}".`,
        });
      });
      const capAndLen = /^[A-Z]/.test(text) && wc >= 8 && wc <= 24;
      checks.push({
        ok: capAndLen,
        label: capAndLen
          ? `Độ dài & viết hoa đầu câu chuẩn (${wc} từ).`
          : `Kiểm tra viết hoa chữ đầu câu và giữ độ dài gọn 10–20 từ (hiện tại: ${wc} từ).`,
      });
      const okCnt = checks.filter((c) => c.ok).length;
      let sc = !oneSent && wc > 0 ? 1 : Math.min(3, Math.round((okCnt * 3) / checks.length));
      if (traps.length > 0 && sc > 2) sc = 2;
      setLastAudit({ scoreLabel: `${sc} / 3 điểm ETS Q1–Q5`, wc, checks, traps });
      return;
    }

    if (wrtTab === 'q6_7') {
      const hasDear = /^\s*(?:dear|hello)\s+[A-Z]/i.test(text);
      const hasSign = /(?:regards|sincerely|best|truly),?\s*\n+\s*[A-Za-z]/i.test(text);
      const bandOk = wc >= 110 && wc <= 175;
      const politeHit =
        /(?:would it be possible|could you please|we kindly request|i would appreciate|please accept|unfortunately|upon inspecting)/i.test(
          text
        );
      const actionHit =
        /(?:\?|attached|by\s+(?:thursday|friday|monday|tomorrow)|extension|between\s+\d)/i.test(text);
      const paras = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;

      checks.push({
        ok: hasDear && hasSign,
        label:
          hasDear && hasSign
            ? 'Đủ lời chào mở thư (Dear...) và chữ ký kết thư chuyên nghiệp.'
            : 'Thiếu lời chào mở thư (Dear Mr./Ms./Team,) hoặc cụm kết thư kèm tên.',
      });
      checks.push({
        ok: bandOk,
        label: bandOk
          ? `Độ dài chuẩn Email điều hành (${wc} từ — dải tối ưu 110–175 từ).`
          : `Độ dài hiện tại: ${wc} từ (Chuẩn đạt 4/4 ETS: 110–160 từ).`,
      });
      checks.push({
        ok: paras >= 4,
        label:
          paras >= 4
            ? `Bố cục ${paras} đoạn tách bạch dễ quét 3 yêu cầu.`
            : 'Nên tách thành 4–5 đoạn ngắn để giám khảo chấm đủ 3 yêu cầu trong 30 giây.',
      });
      checks.push({
        ok: politeHit,
        label: politeHit
          ? 'Có cấu trúc giảm nhẹ lịch sự C1 (Hedging / Executive Politeness).'
          : 'Bổ sung cấu trúc lịch sự C1 (we kindly request that..., would it be possible to...).',
      });
      checks.push({
        ok: actionHit,
        label: actionHit
          ? 'Có mốc thời gian, đính kèm hoặc câu hỏi cụ thể.'
          : 'Cần nêu rõ mốc thời gian / hành động cụ thể hoặc dấu hỏi (?) theo đề.',
      });

      const okCnt = checks.filter((c) => c.ok).length;
      let sc = Math.min(4, Math.max(1, Math.round((okCnt * 4) / checks.length)));
      if (traps.length >= 2 && sc > 2) sc = 2;
      else if (traps.length === 1 && sc === 4) sc = 3;
      setLastAudit({ scoreLabel: `${sc} / 4 điểm ETS Q6–Q7`, wc, checks, traps });
      return;
    }

    const paras = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
    const len300 = wc >= 300;
    const hasThesis =
      /(?:i firmly believe|i am convinced|in my view|i strongly agree|is superior because|outperforms|delivers superior)/i.test(
        text
      );
    const hasExample =
      /(?:for instance|for example|to illustrate|at my company|last quarter|last year)/i.test(text);
    const hasConcession = /(?:admittedly|although|while|nevertheless|nonetheless|even though)/i.test(text);
    const hasConclusion = /(?:in conclusion|in light of these|to sum up|ultimately)/i.test(text);

    checks.push({
      ok: len300,
      label: len300
        ? `Đạt ngưỡng độ dài sống còn 300+ từ (${wc} từ).`
        : `Chưa đạt ngưỡng 300 từ (${wc}/300 từ) -> Điền đủ 4 ô Mở · Thân 1 · Thân 2 · Kết để cán mốc 320 từ!`,
    });
    checks.push({
      ok: paras >= 4 && paras <= 5,
      label:
        paras >= 4 && paras <= 5
          ? `Bố cục chuẩn ${paras} đoạn cân đối.`
          : `Hiện có ${paras} đoạn (Chuẩn 5/5: 4 đoạn Mở bài · Thân 1 · Thân 2 · Kết bài).`,
    });
    checks.push({
      ok: hasThesis,
      label: hasThesis
        ? 'Mở bài có câu Thesis khẳng định quan điểm rõ ràng.'
        : 'Cần câu Thesis chốt trực diện quan điểm ở cuối Mở bài (I firmly believe that...).',
    });
    checks.push({
      ok: hasExample,
      label: hasExample
        ? 'Thân bài có tín hiệu Ví dụ doanh nghiệp cụ thể (Corporate Micro-Case).'
        : 'Cần thêm ví dụ thực tế công sở (For instance, during a recent rollout at my company...).',
    });
    checks.push({
      ok: hasConcession && hasConclusion,
      label:
        hasConcession && hasConclusion
          ? 'Có mệnh đề nhượng bộ C1 (Admittedly / Nevertheless) & cụm Kết bài.'
          : 'Nên bổ sung cặp nhượng bộ (Admittedly,... Nevertheless,...) và cụm Kết bài.',
    });

    const ok8 = checks.filter((c) => c.ok).length;
    let sc5 = Math.min(5, Math.max(1, ok8));
    if (!len300 && sc5 > 3) sc5 = 3;
    if (traps.length > 0 && sc5 === 5) sc5 = 4;
    setLastAudit({ scoreLabel: `${sc5} / 5 điểm ETS Q8`, wc, checks, traps });
  }, [currentDraft, currentWordCount, wrtIdx, wrtTab]);

  // Automatic WPM computation from SpeechRecognition words OR De Jong & Wempe syllable nuclei (1.42 syllables/word)
  const autoDetectedWords = useMemo(() => {
    if (recognizedWords > 0) return recognizedWords;
    return Math.max(0, Math.round(autoSyllables / 1.42));
  }, [autoSyllables, recognizedWords]);

  const activeSec = Math.max(1, activeSpeechMs / 1000);
  const autoWpm =
    activeSpeechMs > 1400 && autoDetectedWords > 0
      ? Math.min(215, Math.round((autoDetectedWords * 60) / activeSec))
      : 0;
  const isDayDone = completedDays.includes(currentMission.day);

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm p-4 sm:p-7 space-y-6">
      <header className="border-b-2 border-slate-900 dark:border-amber-500 pb-4 flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-rose-700 dark:text-amber-400">
            Tập 9 · Tập 10 · Tập 11 Sinh Động · Ảnh Đề Thi Thật &amp; Tự Đo WPM Âm Tiết
          </div>
          <h2 className="text-2xl sm:text-[26px] font-bold text-slate-900 dark:text-white mt-0.5 leading-snug">
            Phòng Luyện Nói 30 Ngày (4/3/2), Tả Tranh 30s &amp; Chấm Khung Writing ETS
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            Tự động đo tốc độ WPM từ chuỗi đỉnh âm tiết micro (không cần nhập số từ thủ công), nghe mẫu Neural TTS tức thì, tả tranh thật trên lưới 5 vùng và viết luận Q8 theo khung 4 bước.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopRecordingSession(false);
              setStudioMode('speaking');
            }}
            className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'speaking'
                ? 'bg-rose-700 text-white border-rose-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            <span>1. Nói 30 Ngày (4/3/2)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopRecordingSession(false);
              setStudioMode('picture_q3_4');
            }}
            className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'picture_q3_4'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            <span>2. Tả Tranh 30s (Q3–Q4)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopRecordingSession(false);
              setStudioMode('writing');
            }}
            className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer ${
              studioMode === 'writing'
                ? 'bg-slate-900 text-white border-slate-400'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>3. Writing Q1–Q8 Có Ảnh</span>
          </button>
          <Link
            href="/toeic/speaking"
            className="px-3 py-2 text-xs font-bold bg-slate-900 text-white rounded-sm min-h-[40px] inline-flex items-center"
          >
            Phòng Thi 11 Câu →
          </Link>
        </div>
      </header>

      {/* Shared 4-Metric Automatic Telemetry Strip for Speaking Modes */}
      {(studioMode === 'speaking' || studioMode === 'picture_q3_4') && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-sm">
            <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
              Chuỗi 30 Ngày
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {completedDays.length} / 30 ngày
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-sm">
            <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
              Tốc Độ Tự Động (Auto-WPM)
            </div>
            <div className="text-xl font-bold text-slate-800 dark:text-amber-400 mt-0.5">
              {autoWpm ? `${autoWpm} WPM` : 'Đích: 130+ WPM'}
            </div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400">
              {autoSyllables > 0
                ? `~${autoDetectedWords} từ (${autoSyllables} đỉnh âm tiết)`
                : 'Tự đếm từ micro khi nói'}
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-sm">
            <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
              Nhịp Khựng &gt; 0,8s
            </div>
            <div className="text-xl font-bold text-rose-700 dark:text-rose-400 mt-0.5">
              {hesitations} lần
            </div>
          </div>
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-sm">
            <div className="text-[11px] font-bold uppercase text-slate-600 dark:text-slate-400">
              Độ Trễ Mở Câu (&lt;=1,5s)
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {launchLatencyMs !== null ? `${(launchLatencyMs / 1000).toFixed(2)}s` : '—'}
            </div>
          </div>
        </div>
      )}

      {/* ── MODE 1: 30-DAY DAILY 4/3/2 SPEAKING STUDIO ── */}
      {studioMode === 'speaking' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
              Chọn giáo án ngày (Tuần {currentMission.week} · {currentMission.label}):
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setStreakSaver((s) => !s)}
                className={`px-3 py-1.5 text-xs font-semibold border rounded-sm min-h-[36px] cursor-pointer ${
                  streakSaver
                    ? 'bg-rose-700 text-white border-rose-700'
                    : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-900 dark:border-slate-600'
                }`}
              >
                {streakSaver ? 'Đang bật: Giữ chuỗi cấp tốc 3 phút' : 'Chế độ chuẩn: 11 phút/ngày'}
              </button>
              {onJumpToChapter && (
                <button
                  type="button"
                  onClick={() => onJumpToChapter(currentMission.chId)}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-400 dark:border-amber-400 text-slate-800 dark:text-amber-300 bg-white dark:bg-slate-900 rounded-sm min-h-[36px] cursor-pointer"
                >
                  Đọc sách Tập 11 ({currentMission.chId.toUpperCase()}) →
                </button>
              )}
            </div>
          </div>

          {/* Compact Current-Week 7-Day Strip + Prev/Next + Collapsible 30-Day Drawer (Above-the-fold Recorder) */}
          <div className="rounded-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5 space-y-2.5 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  disabled={currentMission.day <= 1}
                  onClick={() => {
                    stopRecordingSession(false);
                    setActiveDay((d) => Math.max(1, d - 1));
                    setRemSec(roundSec);
                    setPeekFrame30s(false);
                  }}
                  className="px-2.5 py-1.5 min-h-[40px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                  aria-label="Ngày trước"
                >
                  ←
                </button>

                {STUDIO_CURRICULUM.daily30
                  .filter((d) => Math.floor((d.day - 1) / 7) === Math.floor((currentMission.day - 1) / 7))
                  .map((d) => {
                    const act = d.day === currentMission.day;
                    const done = completedDays.includes(d.day);
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => {
                          stopRecordingSession(false);
                          setActiveDay(d.day);
                          setRemSec(roundSec);
                          setPeekFrame30s(false);
                        }}
                        className={`px-3 py-1.5 min-h-[40px] min-w-[44px] rounded-xs border font-mono text-xs font-bold cursor-pointer shrink-0 ${
                          act
                            ? 'border-slate-900 bg-slate-900 text-white dark:border-amber-400 dark:bg-amber-500 dark:text-slate-950'
                            : done
                              ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                        }`}
                      >
                        N{d.day < 10 ? `0${d.day}` : d.day}
                      </button>
                    );
                  })}

                <button
                  type="button"
                  disabled={currentMission.day >= 30}
                  onClick={() => {
                    stopRecordingSession(false);
                    setActiveDay((d) => Math.min(30, d + 1));
                    setRemSec(roundSec);
                    setPeekFrame30s(false);
                  }}
                  className="px-2.5 py-1.5 min-h-[40px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold disabled:opacity-40 cursor-pointer shrink-0"
                  aria-label="Ngày tiếp theo"
                >
                  →
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAll30Days((v) => !v)}
                aria-expanded={showAll30Days}
                className="px-3 py-1.5 min-h-[40px] rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                {showAll30Days ? 'Thu gọn bảng 30 ngày ▴' : `Chọn trong 30 ngày (${completedDays.length}/30 xong) ▾`}
              </button>
            </div>

            <div className={`grid transition-[grid-template-rows] duration-200 ${showAll30Days ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-6 sm:grid-cols-10 gap-1.5">
                  {STUDIO_CURRICULUM.daily30.map((d) => {
                    const act = d.day === currentMission.day;
                    const done = completedDays.includes(d.day);
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onClick={() => {
                          stopRecordingSession(false);
                          setActiveDay(d.day);
                          setRemSec(roundSec);
                          setPeekFrame30s(false);
                          setShowAll30Days(false);
                        }}
                        className={`py-2 text-xs font-mono font-bold border rounded-xs min-h-[38px] cursor-pointer ${
                          act
                            ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                            : done
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-400'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {d.day < 10 ? `0${d.day}` : d.day}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Studio Grid on Desktop: Left = Phase 1 & 2 Input | Right = Sticky Phase 3 Auto-WPM Recorder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold uppercase text-amber-700 dark:text-amber-400">
                    Pha 1 ({streakSaver ? '60 giây' : '3 phút'}) · Shadowing Khóa Nhịp &amp; Ngữ Điệu
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => playModelAudio(currentMission.shadowSpeak, 'en-US', 0.86)}
                      className="px-2.5 py-1 text-xs font-mono font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xs min-h-[36px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>US 0.86x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playModelAudio(currentMission.shadowSpeak, 'en-US', 1.0)}
                      className="px-2.5 py-1 text-xs font-mono font-bold bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 rounded-xs min-h-[36px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Mẫu US 1.0x</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => playModelAudio(currentMission.shadowSpeak, 'en-GB', 0.96)}
                      className="px-2.5 py-1 text-xs font-mono font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xs min-h-[36px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>UK</span>
                    </button>
                  </div>
                </div>
                <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 border-l-amber-500 text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                  {currentMission.shadowDisplay}
                </div>
              </div>

              {!streakSaver && (
                <div className="p-4 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase text-slate-700 dark:text-amber-300">
                      Pha 2 (3 Phút) · Bật Câu Hoàn Chỉnh Với 3 Cụm C1 Trong 5 Giây
                    </span>
                    <button
                      type="button"
                      onClick={trigger5sChunkDrill}
                      className="px-3 py-1.5 font-mono text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xs min-h-[36px] tabular-nums cursor-pointer"
                    >
                      {flashCountdown > 0 ? `Phản xạ ngay: ${flashCountdown}s` : 'Đếm ngược 5 giây bật câu'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {currentMission.chunks.map((ck, idx) => (
                      <div
                        key={ck}
                        className="p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            Cụm C1 #{idx + 1}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white">{ck}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => playModelAudio(ck, 'en-US', 0.96)}
                          className="px-2.5 py-1.5 min-h-[36px] font-mono text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Nghe</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          <div className="lg:col-span-5 lg:sticky lg:top-20 p-4 sm:p-5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xs space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase text-rose-700 dark:text-amber-400">
                  Pha 3 ({streakSaver ? '2 phút' : '5 phút'}) · Thu Âm Nén Tốc Độ 4/3/2 (Xóa Khung Gợi Ý Dần 60s → 45s → 30s)
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {currentMission.label}: {currentMission.topic}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800 dark:text-amber-300">
                  <span>
                    Khung mở lời 1,5s ({roundSec}s):{' '}
                    {roundSec === 30 && peekFrame30s
                      ? currentMission.frame
                      : buildFadedFrameHint(currentMission.frame, roundSec)}
                  </span>
                  {roundSec === 30 && (
                    <button
                      type="button"
                      onClick={() => setPeekFrame30s((v) => !v)}
                      className="px-2 py-0.5 border border-slate-400 rounded-xs text-[11px] bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {peekFrame30s ? 'Ẩn lại khung' : 'Xem nhanh gợi ý'}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 tabular-nums">
                {([60, 45, 30] as const).map((sec, i) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      stopRecordingSession(false);
                      setRoundSec(sec);
                      setRemSec(sec);
                      setPeekFrame30s(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold border rounded-sm min-h-[38px] cursor-pointer ${
                      roundSec === sec
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                        : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Vòng {i + 1}: {sec}s
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm flex flex-wrap items-center gap-3">
              <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums min-w-[78px]">
                {formatClock(remSec)}
              </div>
              {!recording ? (
                <button
                  type="button"
                  onClick={startSpeakingRound}
                  className="px-4 py-2 text-xs font-bold bg-rose-700 text-white rounded-sm min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Thu âm &amp; Tự đo WPM ({roundSec}s)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => stopRecordingSession(true)}
                  className="px-4 py-2 text-xs font-bold bg-rose-600 text-white rounded-sm min-h-[42px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Dừng &amp; Chốt WPM</span>
                </button>
              )}

              <div className="flex-1 min-w-[180px]">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 tabular-nums">
                  <span>Biên độ giọng &amp; đỉnh âm tiết trực tiếp:</span>
                  <span>{autoSyllables} âm tiết · {autoWpm ? `${autoWpm} WPM` : 'Đang lắng nghe'}</span>
                </div>
                <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 transition-all duration-75"
                    style={{ width: `${rmsPct}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="text-xs font-semibold text-slate-900 dark:text-slate-200">{statusMsg}</p>

            {audioUrl && (
              <div className="p-3 bg-white dark:bg-slate-900 border border-emerald-600 rounded-sm flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Nghe lại bản thu của bạn (đối chiếu âm cuối -s/-ed &amp; nhịp nhấn với giọng mẫu):
                </span>
                <audio controls src={audioUrl} className="h-9 max-w-full" />
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Hoàn tất đủ 3 vòng 60s → 45s → 30s để khóa phản xạ {currentMission.label}.
              </span>
              {onToggleDay && (
                <button
                  type="button"
                  onClick={() => onToggleDay(currentMission.day)}
                  className={`px-4 py-2 text-xs font-bold rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer ${
                    isDayDone ? 'bg-emerald-700 text-white' : 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isDayDone
                      ? `Đã hoàn thành ${currentMission.label}`
                      : `Đánh dấu Hoàn thành ${currentMission.label}`}
                  </span>
                </button>
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ── MODE 2: SPEAKING Q3-Q4 30-SECOND REAL PHOTO + 5-ZONE SPATIAL GRID ARENA ── */}
      {studioMode === 'picture_q3_4' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {STUDIO_CURRICULUM.pictureSpeakingTasks.map((pt, idx) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => {
                    stopRecordingSession(false);
                    setPicIdx(idx);
                    setShowPicModel(false);
                    setRemSec(30);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold border rounded-sm min-h-[38px] cursor-pointer ${
                    picIdx === idx
                      ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {pt.title}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShow5ZoneGrid((v) => !v)}
                className="px-3 py-1.5 text-xs font-bold border border-slate-400 dark:border-amber-400 bg-white dark:bg-slate-900 text-slate-800 dark:text-amber-300 rounded-sm min-h-[36px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Grid className="h-3.5 w-3.5" />
                <span>{show5ZoneGrid ? 'Ẩn Lưới 5 Vùng Trên Ảnh' : 'Hiện Lưới 5 Vùng Không Gian'}</span>
              </button>
              {onJumpToChapter && (
                <button
                  type="button"
                  onClick={() => onJumpToChapter('ch37')}
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-sm min-h-[36px] cursor-pointer"
                >
                  Đọc Chương 37 (Tả Tranh 30s) →
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Real Photograph + Toggleable 5-Zone Spatial Overlay */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative overflow-hidden rounded-sm border-2 border-slate-900 dark:border-slate-700 bg-slate-950">
                <Image
                  src={currentPicTask.imageUrl}
                  alt={currentPicTask.title}
                  width={640}
                  height={480}
                  unoptimized
                  className="w-full h-auto block object-cover"
                />
                {show5ZoneGrid && (
                  <svg
                    viewBox="0 0 640 480"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <rect
                      x="12"
                      y="12"
                      width="616"
                      height="64"
                      rx="4"
                      fill="rgba(19,27,46,0.58)"
                      stroke="#FBBF24"
                      strokeWidth="1.5"
                      strokeDasharray="5 4"
                    />
                    <text x="24" y="48" fill="#FEF3C7" fontSize="15" fontWeight="700">
                      VÙNG 1 (0–3s): Toàn cảnh &amp; Địa điểm (This picture was taken in...)
                    </text>

                    <rect
                      x="170"
                      y="92"
                      width="300"
                      height="270"
                      rx="6"
                      fill="rgba(140,45,25,0.22)"
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                    />
                    <text x="184" y="120" fill="#FFFFFF" fontSize="14" fontWeight="800">
                      VÙNG 2 (3–12s): Tiêu điểm trung tâm
                    </text>

                    <rect
                      x="12"
                      y="92"
                      width="146"
                      height="270"
                      rx="4"
                      fill="rgba(30,58,95,0.34)"
                      stroke="#93C5FD"
                      strokeWidth="1.5"
                    />
                    <text x="22" y="120" fill="#E0F2FE" fontSize="13" fontWeight="700">
                      VÙNG 3: Trái/Tiền
                    </text>

                    <rect
                      x="482"
                      y="92"
                      width="146"
                      height="270"
                      rx="4"
                      fill="rgba(30,58,95,0.34)"
                      stroke="#93C5FD"
                      strokeWidth="1.5"
                    />
                    <text x="492" y="120" fill="#E0F2FE" fontSize="13" fontWeight="700">
                      VÙNG 4: Phải/Hậu
                    </text>

                    <rect
                      x="12"
                      y="376"
                      width="616"
                      height="92"
                      rx="4"
                      fill="rgba(16,61,36,0.58)"
                      stroke="#6EE7B7"
                      strokeWidth="1.5"
                    />
                    <text x="24" y="426" fill="#ECFDF5" fontSize="15" fontWeight="700">
                      VÙNG 5 (25–30s): Chốt không khí &amp; Cảm nhận tổng thể (Overall, everyone looks...)
                    </text>
                  </svg>
                )}
              </div>

              {/* 45s Prep / 30s Exam Recorder Bar */}
              <div className="p-3.5 bg-slate-100/80 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-sm space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums min-w-[78px]">
                    {picPrepRem > 0 ? `CB ${picPrepRem}s` : formatClock(remSec)}
                  </div>
                  {!recording && picPrepRem === 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => startPicture30sExam(true)}
                        className="px-3.5 py-2 text-xs font-bold bg-slate-900 text-white rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Timer className="h-3.5 w-3.5" />
                        <span>Thi chuẩn IIG (45s CB → 30s Nói)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startPicture30sExam(false)}
                        className="px-3.5 py-2 text-xs font-bold bg-rose-700 text-white rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>Ghi âm ngay 30s</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => stopRecordingSession(true)}
                      className="px-4 py-2 text-xs font-bold bg-rose-600 text-white rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      <span>Dừng lượt nói</span>
                    </button>
                  )}
                </div>
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-200">{statusMsg}</p>
                {audioUrl && (
                  <audio controls src={audioUrl} className="h-9 w-full" />
                )}
              </div>
            </div>

            {/* Right Column: 5-Zone Click-to-Hear Prompts & Level-8 Model */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-bold uppercase text-rose-700 dark:text-amber-400">
                Khung 5 Nhịp Không Gian · Bấm Loa Nghe Mẫu Từng Câu
              </div>
              {currentPicTask.zones.map((z) => (
                <div
                  key={z.zone}
                  className="p-3 rounded-sm border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono text-[11px] font-bold text-slate-800 dark:text-amber-300">
                      {z.zone}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-900 dark:text-slate-200 leading-snug">
                      {z.cue}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playModelAudio(z.cue, 'en-US', 0.96)}
                    aria-label={`Nghe mẫu ${z.zone}`}
                    className="p-2 rounded-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-amber-50 shrink-0 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4 text-rose-700 dark:text-amber-300" />
                  </button>
                </div>
              ))}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => playModelAudio(currentPicTask.model, 'en-US', 0.96)}
                  className="px-3.5 py-2 text-xs font-bold bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 rounded-sm min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Nghe Bài Nói Mẫu 30s (Level 8 · 200/200)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPicModel((v) => !v)}
                  className="px-3 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-sm min-h-[40px] cursor-pointer"
                >
                  {showPicModel ? 'Ẩn kịch bản mẫu' : 'Xem chữ bài mẫu'}
                </button>
              </div>

              {showPicModel && (
                <div className="p-3.5 rounded-sm border border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-xs sm:text-sm text-slate-900 dark:text-emerald-100 leading-relaxed">
                  {currentPicTask.model}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODE 3: ETS WRITING Q1-Q8 WORKBENCH (WITH REAL PHOTOS & 4-BOX Q8 BUILDER) ── */}
      {studioMode === 'writing' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => switchWrtTab('q1_5')}
              className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] cursor-pointer ${
                wrtTab === 'q1_5'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
              }`}
            >
              Q1–Q5 · Viết 1 Câu Có Ảnh Thật (0–3đ)
            </button>
            <button
              type="button"
              onClick={() => switchWrtTab('q6_7')}
              className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] cursor-pointer ${
                wrtTab === 'q6_7'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
              }`}
            >
              Q6–Q7 · Phản Hồi Email 10 Phút (0–4đ)
            </button>
            <button
              type="button"
              onClick={() => switchWrtTab('q8')}
              className={`px-3 py-2 text-xs font-bold border rounded-sm min-h-[40px] cursor-pointer ${
                wrtTab === 'q8'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-500'
                  : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700'
              }`}
            >
              Q8 · Luận 300+ Từ Khung 4 Bước (0–5đ)
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STUDIO_CURRICULUM.writingTasks[wrtTab].map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchWrtTab(wrtTab, idx)}
                className={`px-2.5 py-1.5 text-xs font-semibold border rounded-sm cursor-pointer ${
                  wrtIdx === idx
                    ? 'bg-slate-900 text-white border-slate-400'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {item.title}
              </button>
            ))}
          </div>

          {wrtTab === 'q1_5' && (() => {
            const t = STUDIO_CURRICULUM.writingTasks.q1_5[wrtIdx] ?? STUDIO_CURRICULUM.writingTasks.q1_5[0];
            return (
              <div className="p-4 bg-[#F7F5EE] dark:bg-slate-950 border border-[#D5D0C3] dark:border-slate-800 border-l-4 border-l-[#1E3A5F] rounded-sm grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-6 overflow-hidden rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-900">
                  <Image
                    src={t.imageUrl}
                    alt={t.title}
                    width={640}
                    height={480}
                    unoptimized
                    className="w-full h-auto block object-cover"
                  />
                </div>
                <div className="md:col-span-6 space-y-2.5">
                  <div className="text-xs font-bold uppercase text-rose-700 dark:text-amber-400">
                    Ảnh Đề Thi Thật TOEIC Writing Q1–Q5 · Viết Đúng 1 Câu
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    2 từ khóa bắt buộc:{' '}
                    <code className="px-2.5 py-1 bg-white dark:bg-slate-800 border-2 border-slate-900 dark:border-amber-400 font-mono text-base">
                      {t.words.join('  /  ')}
                    </code>
                  </div>
                  <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                    Bẫy chấm điểm ETS: {t.trapHint}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowQ15Hint((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 dark:text-amber-300 underline cursor-pointer"
                  >
                    {showQ15Hint ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>
                      {showQ15Hint
                        ? 'Ẩn gợi ý tiếng Việt'
                        : 'Bí ý tưởng? Xem gợi ý quan sát chi tiết khung hình'}
                    </span>
                  </button>
                  {showQ15Hint && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-xs border border-slate-200 dark:border-slate-800">
                      {t.scene}
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          {wrtTab === 'q6_7' && (() => {
            const t = STUDIO_CURRICULUM.writingTasks.q6_7[wrtIdx] ?? STUDIO_CURRICULUM.writingTasks.q6_7[0];
            return (
              <div className="p-4 bg-[#F7F5EE] dark:bg-slate-950 border border-[#D5D0C3] dark:border-slate-800 border-l-4 border-l-[#1E3A5F] rounded-sm space-y-2">
                <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                  From: {t.from} · Subject: <strong>{t.subject}</strong>
                </div>
                <p className="text-sm bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                  {t.incoming}
                </p>
                <ul className="list-disc pl-5 text-xs text-slate-900 dark:text-slate-200 space-y-1">
                  {t.directives.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            );
          })()}

          {wrtTab === 'q8' && (() => {
            const t = STUDIO_CURRICULUM.writingTasks.q8[wrtIdx] ?? STUDIO_CURRICULUM.writingTasks.q8[0];
            return (
              <div className="p-4 bg-[#F7F5EE] dark:bg-slate-950 border border-[#D5D0C3] dark:border-slate-800 border-l-4 border-l-[#1E3A5F] rounded-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase text-rose-700 dark:text-amber-400">
                    Đề Luận Quan Điểm Doanh Nghiệp (30 Phút · Đích 320+ Từ)
                  </div>
                  <div className="inline-flex rounded-xs border border-slate-900 dark:border-slate-700 overflow-hidden text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setQ8GuidedMode(true)}
                      className={`px-2.5 py-1 cursor-pointer ${
                        q8GuidedMode
                          ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      Viết theo 4 bước (Dễ đạt 320 từ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setQ8GuidedMode(false)}
                      className={`px-2.5 py-1 cursor-pointer ${
                        !q8GuidedMode
                          ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                          : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      1 khung chuẩn phòng thi
                    </button>
                  </div>
                </div>
                <p className="text-base font-bold text-slate-900 dark:text-white">{t.prompt}</p>
                <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {t.checklist.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            );
          })()}

          <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-slate-100/80 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-bold rounded-sm">
                {formatClock(wrtRemSec)}
              </span>
              <button
                type="button"
                onClick={toggleWrtTimer}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-900 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-sm cursor-pointer"
              >
                {wrtRunning ? 'Tạm dừng' : 'Bấm giờ thi'}
              </button>
            </div>
            <span className="text-xs font-bold text-slate-800 dark:text-amber-400">
              Tổng số từ bài viết: {currentWordCount} từ
              {wrtTab === 'q8' ? ' (Đích: 300–360 từ)' : ''}
            </span>
          </div>

          {/* Q8 4-Box Scaffolded Builder OR Standard Textarea */}
          {wrtTab === 'q8' && q8GuidedMode ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(
                [
                  {
                    key: 'intro',
                    title: 'Bước 1 · Mở bài & Câu chốt Thesis',
                    targetWords: 55,
                    rows: 4,
                    placeholder: 'Dẫn bối cảnh doanh nghiệp + chốt trực diện quan điểm (I firmly believe that...)...',
                  },
                  {
                    key: 'body1',
                    title: 'Bước 2 · Thân bài 1 + Ví dụ công ty cụ thể',
                    targetWords: 115,
                    rows: 6,
                    placeholder: 'Luận điểm cốt lõi #1 + ví dụ thực tế (For instance, during a recent project at my company...)...',
                  },
                  {
                    key: 'body2',
                    title: 'Bước 3 · Thân bài 2 + Nhượng bộ C1 phản biện',
                    targetWords: 105,
                    rows: 6,
                    placeholder: 'Nhượng bộ đối lập rồi bẻ lái khẳng định (Admittedly,... Nevertheless,...)...',
                  },
                  {
                    key: 'conclusion',
                    title: 'Bước 4 · Kết bài khóa luận điểm',
                    targetWords: 45,
                    rows: 4,
                    placeholder: 'Tóm lược lợi ích chiến lược (In light of these advantages,...)...',
                  },
                ] as const
              ).map((box) => {
                const val = currentQ8Boxes[box.key];
                const boxWc = countWordsPlain(val);
                return (
                  <div
                    key={box.key}
                    className="p-3.5 rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="text-slate-900 dark:text-white">{box.title}</span>
                      <span
                        className={`font-mono tabular-nums ${
                          boxWc >= box.targetWords
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-amber-400'
                        }`}
                      >
                        {boxWc}/{box.targetWords} từ
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {Q8_STARTER_CHIPS[box.key].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => appendQ8Starter(box.key, chip)}
                          className="text-left px-2 py-1 rounded-xs border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-medium text-slate-800 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                        >
                          + {chip.slice(0, 44)}...
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={box.rows}
                      value={val}
                      spellCheck={false}
                      onChange={(e) => updateQ8Box(box.key, e.target.value)}
                      placeholder={box.placeholder}
                      className="w-full p-2.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-sm text-base sm:text-sm leading-relaxed focus:outline-none focus:border-slate-400"
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <textarea
              rows={wrtTab === 'q1_5' ? 3 : wrtTab === 'q6_7' ? 10 : 14}
              value={currentDraft}
              spellCheck={false}
              onChange={(e) =>
                setWrtDrafts((prev) => ({
                  ...prev,
                  [wrtKey]: e.target.value,
                }))
              }
              placeholder="Nhập bài viết tiếng Anh của bạn tại đây..."
              className="w-full p-3 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-sm text-base leading-relaxed focus:outline-none focus:border-slate-400"
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={runWritingAudit}
                className="px-4 py-2 text-xs font-bold bg-rose-700 text-white rounded-sm min-h-[40px] cursor-pointer"
              >
                Chấm Khung Rubric ETS &amp; Quét 16 Bẫy L1
              </button>
              <button
                type="button"
                onClick={() => setShowModel((s) => !s)}
                className="px-4 py-2 text-xs font-bold bg-slate-900 text-white rounded-sm min-h-[40px] cursor-pointer"
              >
                {showModel ? 'Ẩn Bài Mẫu 200/200' : 'Xem Bài Mẫu Điểm Tối Đa 200/200'}
              </button>
            </div>
            {onJumpToChapter && (
              <button
                type="button"
                onClick={() =>
                  onJumpToChapter(wrtTab === 'q1_5' ? 'ch40' : wrtTab === 'q6_7' ? 'ch42' : 'ch43')
                }
                className="px-3 py-2 text-xs font-semibold border border-slate-900 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-sm min-h-[40px] cursor-pointer"
              >
                Đọc chương sách Tập 10 tương ứng →
              </button>
            )}
          </div>

          {lastAudit && (
            <div className="p-4 bg-slate-50 dark:bg-slate-950 border-2 border-slate-900 dark:border-amber-500 rounded-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold uppercase text-rose-700 dark:text-amber-400">
                  Kết Quả Kiểm Định Khung ETS
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {lastAudit.scoreLabel} ({lastAudit.wc} từ)
                </span>
              </div>
              <ul className="space-y-1 text-xs font-semibold">
                {lastAudit.checks.map((c) => (
                  <li
                    key={c.label}
                    className={
                      c.ok
                        ? 'text-emerald-900 dark:text-emerald-300'
                        : 'text-[#742A2A] dark:text-rose-300'
                    }
                  >
                    {c.ok ? '✓ ' : '✗ '}
                    {c.label}
                  </li>
                ))}
              </ul>
              {lastAudit.traps.length > 0 ? (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-400 rounded-sm text-xs text-[#742A2A] dark:text-rose-200">
                  <strong>Cảnh báo lỗi giới từ / kết hợp từ L1:</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {lastAudit.traps.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                  ✓ Không mắc 16 bẫy giới từ tiếng mẹ đẻ L1 phổ biến.
                </div>
              )}
            </div>
          )}

          {showModel && (() => {
            const list = STUDIO_CURRICULUM.writingTasks[wrtTab];
            const t = list[wrtIdx] ?? list[0];
            return (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-600 rounded-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase text-emerald-900 dark:text-emerald-300">
                    Bài Mẫu Chuẩn Điểm Tuyệt Đối ETS (Level 9 · 200/200)
                  </div>
                  <button
                    type="button"
                    onClick={() => playModelAudio(t.model, 'en-US', 0.96)}
                    className="px-2.5 py-1 text-xs font-bold bg-[#103D24] text-white rounded-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Nghe đọc bài mẫu</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                  {t.model}
                </pre>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
