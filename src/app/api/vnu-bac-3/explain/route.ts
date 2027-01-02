/**
 * VNU Test Bậc 3 On-Demand Explanation & Sample Answer API (Practice Mode Protected)
 * File: src/app/api/vnu-bac-3/explain/route.ts
 */

import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimitAsync, getClientIp, rateLimitUnavailableResponse, tooManyRequests } from '@/lib/api-security';
import {
  getRawVnuBac3Exam,
  getVnuBac3QuestionExplanation,
  getVnuBac3TaskSample,
  getVnuSessionHash,
  verifyVnuSessionToken,
  embedInvisibleWatermark,
} from '@/lib/vnu-bac-3/loader';

function isRateLimitEnabled(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL ||
      process.env.NODE_ENV === 'production' ||
      process.env.NODE_ENV === 'test' ||
      process.env.TSX_TEST === '1'
  );
}

function shouldSkipLocalRateLimit(clientIp: string): boolean {
  return process.env.NODE_ENV !== 'production' && (clientIp === '127.0.0.1' || clientIp === '::1');
}

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimitActive = isRateLimitEnabled() && !shouldSkipLocalRateLimit(clientIp);
    const body = await request.json().catch(() => ({}));
    const { examId, questionId, taskId, sessionToken } = body as {
      examId?: string;
      questionId?: string;
      taskId?: string;
      sessionToken?: string;
    };

    // Chặn flood IP trước khi xác thực token
    if (rateLimitActive) {
      const ipRl = await checkRateLimitAsync(`vnu-explain-ip:${clientIp}`, 1800, 60_000);
      if (!ipRl.allowed) {
        return tooManyRequests();
      }
    }

    if (!examId || (!questionId && !taskId)) {
      return NextResponse.json(
        { success: false, error: 'Thiếu tham số examId hoặc questionId/taskId.' },
        { status: 400 }
      );
    }

    // 1. Xác thực HMAC Session Token TRƯỚC khi dùng làm bucket rate limit
    const isSessionValid = verifyVnuSessionToken(sessionToken || '', examId);
    if (!isSessionValid || !sessionToken) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phiên làm bài không hợp lệ hoặc đã hết hạn. Vui lòng làm mới trang.',
        },
        { status: 401 }
      );
    }

    // 2. Session rate limit dựa trên hash của token ĐÃ xác thực
    if (rateLimitActive) {
      const sessionRl = await checkRateLimitAsync(`vnu-explain:${getVnuSessionHash(sessionToken)}`, 60, 60_000);
      if (!sessionRl.allowed) {
        return tooManyRequests();
      }
    }

    // 3. Nạp đề thi nguyên bản từ Server
    const rawExam = getRawVnuBac3Exam(examId);
    if (!rawExam) {
      return NextResponse.json(
        { success: false, error: `Không tìm thấy đề thi ${examId}.` },
        { status: 404 }
      );
    }

    const watermarkId = clientIp !== 'unknown' ? clientIp : 'practice_learner';

    // 4a. Trả bài mẫu Writing / Speaking Part 2 on-demand kèm thủy vân số vô hình
    if (taskId && !questionId) {
      const sampleData = getVnuBac3TaskSample(examId, taskId);
      if (!sampleData) {
        return NextResponse.json(
          { success: false, error: `Không tìm thấy bài mẫu cho mục ${taskId}.` },
          { status: 404 }
        );
      }

      if (sampleData.skill === 'writing') {
        return NextResponse.json({
          success: true,
          taskId: sampleData.taskId,
          skill: 'writing',
          sampleAnswer: embedInvisibleWatermark(sampleData.sampleAnswer, watermarkId),
        });
      }

      const watermarkedSpeakingSamples: Record<string, string> = {};
      for (const [code, text] of Object.entries(sampleData.speakingSamples)) {
        watermarkedSpeakingSamples[code] = embedInvisibleWatermark(text, watermarkId);
      }
      return NextResponse.json({
        success: true,
        taskId: sampleData.taskId,
        skill: 'speaking',
        speakingSamples: watermarkedSpeakingSamples,
      });
    }

    // 4b. Tra cứu O(1) đúng 1 câu hỏi được yêu cầu
    const lookup = getVnuBac3QuestionExplanation(examId, questionId!);
    if (!lookup) {
      return NextResponse.json(
        { success: false, error: `Không tìm thấy câu hỏi ${questionId}.` },
        { status: 404 }
      );
    }

    const { question: targetQuestion, transcript: targetTranscript } = lookup;

    // 5. Nhúng thủy vân số vô hình Unicode Zero-Width
    const explanation = targetQuestion.explanationVi || 'Chưa có lời giải chi tiết cho câu hỏi này.';
    const watermarkedExplanation = embedInvisibleWatermark(explanation, watermarkId);

    // 6. Trả về đúng lời giải của câu hỏi này
    return NextResponse.json({
      success: true,
      questionId,
      correctAnswer:
        targetQuestion.correctAnswer ??
        (targetQuestion.answerIndex === 0 ? 'A' : targetQuestion.answerIndex === 1 ? 'B' : 'C'),
      explanationVi: watermarkedExplanation,
      transcript: targetTranscript,
      vocabularyNotes: targetQuestion.vocabularyNotes || [],
    });
  } catch (error) {
    const unavailable = rateLimitUnavailableResponse(error);
    if (unavailable) return unavailable;
    console.error('Lỗi API /api/vnu-bac-3/explain:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi máy chủ khi lấy lời giải.' },
      { status: 500 }
    );
  }
}
