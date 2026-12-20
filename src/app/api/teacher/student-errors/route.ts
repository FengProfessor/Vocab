import { PRIVATE_SESSION_HEADERS, sessionErrorResponse } from '@/lib/session-response';
import { createServiceClient, isTransientDbError } from '@/lib/supabase-server';
import { NextResponse } from 'next/server';
import { getAuthUser, unauthorized } from '@/lib/api-security';
import { cacheGet, cacheSet } from '@/lib/ttl-cache';

const STUDENT_ERRORS_CACHE_TTL_MS = 20_000;

/**
 * GET /api/teacher/student-errors?studentId=xxx&classroomId=yyy
 * Fetches the top 10 most difficult words for a specific student in a classroom.
 */
export async function GET(req: Request): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get('studentId');
    const classroomId = searchParams.get('classroomId');

    if (!studentId || !classroomId) {
      return NextResponse.json({ success: false, error: 'Missing studentId or classroomId' }, { status: 400 });
    }

    const auth = await getAuthUser(req, { allowShortCache: true });
    if (!auth) return unauthorized();

    const cacheKey = `teacher-cls:${classroomId}:student-errors:${auth.userId}:${studentId}`;
    const cachedPayload = cacheGet<Record<string, unknown>>(cacheKey);
    if (cachedPayload) {
      return NextResponse.json(cachedPayload, { headers: PRIVATE_SESSION_HEADERS });
    }

    const supabase = createServiceClient();

    // Chỉ giáo viên của lớp mới được xem/giao bài cho học viên lớp đó (chạy song song với truy vấn từ khó)
    const [clsRes, progressRes] = await Promise.all([
      supabase
        .from('classrooms')
        .select('teacher_id')
        .eq('id', classroomId)
        .maybeSingle(),
      supabase
        .from('srs_progress')
        .select('difficulty, stability, review_count, last_reviewed_at, next_review_date, words!inner(id, word, translation, pos, example)')
        .eq('user_id', studentId)
        .eq('words.classroom_id', classroomId)
        .order('difficulty', { ascending: false })
        .order('stability', { ascending: true })
        .limit(10),
    ]);

    if (clsRes.error) throw clsRes.error;
    const cls = clsRes.data;
    if (!cls || cls.teacher_id !== auth.userId) return unauthorized();

    if (progressRes.error) throw progressRes.error;
    const progressList = progressRes.data;

    interface SRSProgressItem {
      difficulty?: number;
      stability?: number;
      review_count: number;
      last_reviewed_at?: string | null;
      next_review_date: string;
      words: {
        id: string;
        word: string;
        translation?: string;
        pos?: string;
        example?: string;
      };
    }

    // Format results to be flat and clean for the frontend
    const formattedErrors = (progressList || []).map((row) => {
      const p = row as unknown as SRSProgressItem;
      return {
        wordId: p.words.id,
        word: p.words.word,
        translation: p.words.translation,
        pos: p.words.pos,
        example: p.words.example,
        difficulty: p.difficulty,
        stability: p.stability,
        reviewCount: p.review_count,
        lastReviewedAt: p.last_reviewed_at,
        nextReviewDate: p.next_review_date,
      };
    });

    const payload = {
      success: true,
      data: formattedErrors,
    };
    cacheSet(cacheKey, payload, STUDENT_ERRORS_CACHE_TTL_MS);
    return NextResponse.json(payload, { headers: PRIVATE_SESSION_HEADERS });
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    const transient = isTransientDbError(error);
    const msg =
      error instanceof Error
        ? error.message
        : typeof (error as { message?: unknown })?.message === 'string'
          ? (error as { message: string }).message
          : 'Không tải được danh sách từ khó';
    console.error('Student Errors API Error:', msg);
    return NextResponse.json(
      { success: false, error: transient ? 'Máy chủ dữ liệu đang bận tạm thời, vui lòng thử lại.' : msg },
      { status: transient ? 503 : 500, headers: PRIVATE_SESSION_HEADERS },
    );
  }
}
