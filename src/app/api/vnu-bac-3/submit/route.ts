/**
 * VNU Test Bậc 3 Submission & Grading API (Server-Authoritative Evaluation)
 * File: src/app/api/vnu-bac-3/submit/route.ts
 */

import { NextRequest, NextResponse } from 'next/server';
import { getRawVnuBac3Exam, getVnuSessionHash, verifyVnuSessionToken } from '@/lib/vnu-bac-3/loader';
import { gradeVnuBac3Exam } from '@/lib/vnu-bac-3/scoring';
import { VnuBac3Submission } from '@/types/vnu-bac-3';
import { checkRateLimitAsync, getAuthUser, getClientIp, rateLimitUnavailableResponse, tooManyRequests } from '@/lib/api-security';
import { createServiceClient } from '@/lib/supabase-server';
import { sessionErrorResponse } from '@/lib/session-response';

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
    const body = (await request.json().catch(() => ({}))) as VnuBac3Submission;
    const { examId, mode, answers, timeSpentSeconds = 0, sessionToken } = body;

    // 1. Chặn flood IP trước khi xác thực token
    if (rateLimitActive) {
      const ipRl = await checkRateLimitAsync(`vnu-submit-ip:${clientIp}`, 400, 60_000);
      if (!ipRl.allowed) {
        return tooManyRequests();
      }
    }

    if (!examId) {
      return NextResponse.json(
        { success: false, error: 'Thiếu tham số examId.' },
        { status: 400 }
      );
    }

    // 2. BẮT BUỘC session token hợp lệ để ngăn nộp bài giả/lấy đáp án hàng loạt
    if (!sessionToken || !verifyVnuSessionToken(sessionToken, examId)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phiên nộp bài không hợp lệ hoặc đã hết hạn. Vui lòng tải lại trang thi.',
        },
        { status: 401 }
      );
    }

    // 3. Session rate limit dựa trên hash của token đã verify
    if (rateLimitActive) {
      const sessionRl = await checkRateLimitAsync(`vnu-submit:${getVnuSessionHash(sessionToken)}`, 20, 60_000);
      if (!sessionRl.allowed) {
        return tooManyRequests();
      }
    }

    // 4. Nạp đề thi nguyên bản từ Server (Master Authoritative Data)
    const rawExam = getRawVnuBac3Exam(examId);
    if (!rawExam) {
      return NextResponse.json(
        { success: false, error: `Không tìm thấy đề thi '${examId}'.` },
        { status: 404 }
      );
    }

    // Giới hạn trần timeSpentSeconds hợp lý (0 .. 24h)
    const safeTimeSpent = Math.max(0, Math.min(86400, Math.round(Number(timeSpentSeconds) || 0)));

    // 5. Chấm điểm server-side độc lập (kèm writingSamples/speakingSamples cho Review Mode)
    const result = gradeVnuBac3Exam(rawExam, answers || {}, safeTimeSpent);

    // 6. Lưu kết quả vào user_roadmap_assessments nếu học viên đã đăng nhập
    let savedToDb = false;
    try {
      const authUser = await getAuthUser(request);
      if (authUser?.userId) {
        const supabase = createServiceClient();
        const scorePct = Math.round((result.overallScore || 0) * 10);
        const basePayload = {
          user_id: authUser.userId,
          tier: mode === 'practice' ? 'checkpoint' : 'exit_exam',
          target_id: examId,
          score: scorePct,
          passed: result.isPassed,
          details: {
            examType: 'vnu-bac-3',
            examTitle: rawExam.title,
            mode: mode ?? 'full_simulation',
            timeSpentSeconds: safeTimeSpent,
            readingScore: result.readingScore,
            readingCorrect: result.readingCorrect,
            readingTotal: result.readingTotal,
            listeningScore: result.listeningScore,
            listeningCorrect: result.listeningCorrect,
            listeningTotal: result.listeningTotal,
            overallScore: result.overallScore,
            statusLabel: result.statusLabel,
          },
        };
        let { error: dbErr } = await supabase
          .from('user_roadmap_assessments')
          .insert({ ...basePayload, track: 'vnu-bac-3' });
        if (dbErr && dbErr.code === '23514') {
          const retryRes = await supabase
            .from('user_roadmap_assessments')
            .insert({ ...basePayload, track: 'cefr' });
          dbErr = retryRes.error;
        }
        if (!dbErr) {
          savedToDb = true;
        }
      }
    } catch (dbErr) {
      const sessionFailure = sessionErrorResponse(dbErr);
      if (sessionFailure) return sessionFailure;
      // Non-fatal: vẫn trả về kết quả chấm bài cho client
    }

    return NextResponse.json({
      success: true,
      result,
      savedToDb,
    });
  } catch (error) {
    const unavailable = rateLimitUnavailableResponse(error);
    if (unavailable) return unavailable;
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    console.error('Lỗi API /api/vnu-bac-3/submit:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi máy chủ trong quá trình chấm điểm.' },
      { status: 500 }
    );
  }
}
