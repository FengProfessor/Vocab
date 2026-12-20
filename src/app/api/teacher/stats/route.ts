import { sessionErrorResponse } from '@/lib/session-response';
import { createServiceClient, isMissingRpcError } from '@/lib/supabase-server';
import { NextResponse } from 'next/server';
import { getAuthUser, unauthorized } from '@/lib/api-security';
import { getBatchStudentActivity, computeTrueLastActive } from '@/lib/activity/universal-activity';
import {
  countLearnedClassroomWordsByStudent,
  fetchClassroomSrsRows,
} from '@/lib/teacher-assigned-words';
import { cacheGet, cacheSet, invalidateTeacherClassroomCache } from '@/lib/ttl-cache';

const TEACHER_STATS_CACHE_TTL_MS = 12_000;

interface LatestQuizRow {
  user_id: string;
  score: number;
  total_questions: number;
  accuracy: number;
  completed_at: string;
  quiz_type?: string;
}

interface AssignedProgressCountRow {
  student_id: string;
  learned_count: number | string;
}

/**
 * GET /api/teacher/stats?classroomId=yyy
 * Supports single-roundtrip bootstrap via ?bootstrap=1&preferClassId=yyy
 * Fetches teacher dashboard stats bypassing RLS recursion issues.
 * Auth is required.
 */
export async function GET(req: Request) {
  try {
    const auth = await getAuthUser(req, { allowShortCache: true });
    if (!auth) return unauthorized();

    const { searchParams } = new URL(req.url);
    const explicitClassroomId = searchParams.get('classroomId');
    const isBootstrap = searchParams.get('bootstrap') === '1';
    const preferClassId = searchParams.get('preferClassId');
    const forceRefresh = searchParams.get('refresh') === '1';

    const supabase = createServiceClient();

    // 1. Get classrooms (+ teacher profile concurrently during bootstrap)
    const [classroomsRes, teacherProfileRes] = await Promise.all([
      supabase
        .from('classrooms')
        .select('id, name, description, invite_code, created_at, teacher_id, enrollments(count)')
        .eq('teacher_id', auth.userId)
        .neq('name', '__personal__')
        .order('created_at', { ascending: false }),
      isBootstrap
        ? supabase
            .from('profiles')
            .select('id, email, full_name, role, plan, plan_expires_at, created_at')
            .eq('id', auth.userId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

    if (classroomsRes.error) throw classroomsRes.error;
    const classrooms = classroomsRes.data || [];

    const enriched = classrooms.map((c) => ({
      ...c,
      enrollment_count: c.enrollments?.[0]?.count || 0,
    }));

    let targetClassroomId: string | null = explicitClassroomId;
    if (!targetClassroomId && isBootstrap && enriched.length > 0) {
      const preferred = preferClassId ? enriched.find((c) => c.id === preferClassId) : undefined;
      targetClassroomId = (preferred ?? enriched[0]).id;
    }

    // 2. Get students for target classroom if resolved
    let students: unknown[] = [];
    if (targetClassroomId) {
      const isOwner = classrooms.some((c) => c.id === targetClassroomId);
      if (!isOwner) {
        return unauthorized();
      }

      if (forceRefresh) {
        invalidateTeacherClassroomCache(targetClassroomId);
      }

      const statsCacheKey = `teacher-cls:${targetClassroomId}:stats:${auth.userId}`;
      const cachedStudents = !forceRefresh ? cacheGet<unknown[]>(statsCacheKey) : undefined;

      if (cachedStudents !== undefined) {
        students = cachedStudents;
      } else {
        interface ClassroomStudentProgressRow {
          student_id: string;
          student_name?: string | null;
          email?: string | null;
          classroom_id: string;
          total_words?: number | null;
          mastered_words?: number | null;
          active_days_14?: number | null;
          avg_quiz_accuracy?: number | null;
          quizzes_taken?: number | null;
          last_active?: string | null;
          words_reviewed?: number | null;
          vms?: number | null;
          lcs?: number | null;
        }

        let studentData: ClassroomStudentProgressRow[] | null = null;
        const rpcProgressRes = await supabase.rpc('get_classroom_student_progress', {
          p_classroom_id: targetClassroomId,
        });
        if (!rpcProgressRes.error && Array.isArray(rpcProgressRes.data)) {
          studentData = rpcProgressRes.data as ClassroomStudentProgressRow[];
        } else if (isMissingRpcError(rpcProgressRes.error)) {
          const { data: viewRows, error: studentErr } = await supabase
            .from('student_progress')
            .select('*')
            .eq('classroom_id', targetClassroomId)
            .order('avg_quiz_accuracy', { ascending: false });
          if (studentErr) throw studentErr;
          studentData = (viewRows || []) as ClassroomStudentProgressRow[];
        } else if (rpcProgressRes.error) {
          throw rpcProgressRes.error;
        }

        const studentIds = (studentData || []).map((s) => s.student_id);

        if (studentIds.length > 0) {
          const [
            profilesRes,
            enrollmentsRes,
            latestQuizzesRpcRes,
            classroomWordsCountRes,
            assignedCountsRpcRes,
            activitySummaryMap,
          ] = await Promise.all([
            supabase.from('profiles').select('id, plan, plan_expires_at').in('id', studentIds),
            supabase
              .from('enrollments')
              .select('student_id, joined_at')
              .eq('classroom_id', targetClassroomId)
              .in('student_id', studentIds),
            supabase.rpc('get_students_latest_quizzes', { p_student_ids: studentIds }),
            supabase
              .from('words')
              .select('id', { count: 'exact', head: true })
              .eq('classroom_id', targetClassroomId),
            supabase.rpc('get_classroom_assigned_progress_counts', {
              p_classroom_id: targetClassroomId,
              p_student_ids: studentIds,
            }),
            getBatchStudentActivity(studentIds, supabase, forceRefresh ? { bypassCache: true } : undefined),
          ]);

          // Latest quiz per student (fast DISTINCT ON RPC with bounded fallback)
          const latestQuizMap = new Map<
            string,
            { score: number; total_questions: number; accuracy: number; completed_at: string; quiz_type?: string }
          >();

          if (!latestQuizzesRpcRes.error && Array.isArray(latestQuizzesRpcRes.data)) {
            for (const q of latestQuizzesRpcRes.data as LatestQuizRow[]) {
              if (q.completed_at && !latestQuizMap.has(q.user_id)) {
                latestQuizMap.set(q.user_id, {
                  score: q.score,
                  total_questions: q.total_questions,
                  accuracy: q.accuracy,
                  completed_at: q.completed_at,
                  quiz_type: q.quiz_type,
                });
              }
            }
          } else if (isMissingRpcError(latestQuizzesRpcRes.error)) {
            const { data: fallbackQuizzes } = await supabase
              .from('quiz_results')
              .select('user_id, score, total_questions, accuracy, completed_at, quiz_type')
              .in('user_id', studentIds)
              .not('completed_at', 'is', null)
              .order('completed_at', { ascending: false })
              .limit(Math.min(Math.max(studentIds.length * 4, 50), 500));

            for (const q of fallbackQuizzes || []) {
              if (q.completed_at && !latestQuizMap.has(q.user_id)) {
                latestQuizMap.set(q.user_id, {
                  score: q.score,
                  total_questions: q.total_questions,
                  accuracy: q.accuracy,
                  completed_at: q.completed_at,
                  quiz_type: q.quiz_type,
                });
              }
            }
          }

          // Assigned words learned count per student (fast SQL GROUP BY RPC with fallback)
          let assignedWordsTotal = classroomWordsCountRes.count ?? 0;
          let learnedAssignedMap = new Map<string, number>();

          if (!assignedCountsRpcRes.error && Array.isArray(assignedCountsRpcRes.data)) {
            for (const row of assignedCountsRpcRes.data as AssignedProgressCountRow[]) {
              learnedAssignedMap.set(row.student_id, Number(row.learned_count || 0));
            }
          } else if (isMissingRpcError(assignedCountsRpcRes.error)) {
            const { data: classWords } = await supabase
              .from('words')
              .select('id')
              .eq('classroom_id', targetClassroomId);
            const classroomWordIds = (classWords || []).map((w: { id: string }) => w.id).filter(Boolean);
            assignedWordsTotal = classroomWordIds.length;
            const assignedSrsRows = await fetchClassroomSrsRows(supabase, classroomWordIds, studentIds);
            learnedAssignedMap = countLearnedClassroomWordsByStudent(classroomWordIds, assignedSrsRows);
          }

          const profMap = new Map((profilesRes.data || []).map((p) => [p.id, p]));
          const enrMap = new Map((enrollmentsRes.data || []).map((e) => [e.student_id, e.joined_at]));

          students = (studentData || []).map((s) => {
            const accuracy = s.avg_quiz_accuracy || 0;
            const vms = s.vms || 0;
            const words = s.words_reviewed || 0;

            const activeVms = Math.round(vms * (0.6 + accuracy * 0.4));
            const depth = Math.round((vms + (s.lcs || 0)) / 2);

            let cefr: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' = 'A1';
            if (words >= 1000) cefr = 'C2';
            else if (words >= 600) cefr = 'C1';
            else if (words >= 300) cefr = 'B2';
            else if (words >= 150) cefr = 'B1';
            else if (words >= 50) cefr = 'A2';

            const p = profMap.get(s.student_id);
            const joinedAt = enrMap.get(s.student_id);
            const latestQuiz = latestQuizMap.get(s.student_id) || null;
            const actSummary = activitySummaryMap.get(s.student_id);

            const trueLastActive = computeTrueLastActive([
              s.last_active,
              latestQuiz?.completed_at,
              actSummary?.lastWordAt,
              actSummary?.trueLastActive,
            ]);

            return {
              ...s,
              last_active: trueLastActive,
              true_last_active: trueLastActive,
              active_vms: activeVms,
              communicative_depth: depth,
              cefr_level: cefr,
              plan: p?.plan || 'free',
              plan_expires_at: p?.plan_expires_at || null,
              joined_at: joinedAt || null,
              latest_quiz: latestQuiz,
              saved_words_count: actSummary?.wordCount || 0,
              assigned_words_total: assignedWordsTotal,
              assigned_words_learned: learnedAssignedMap.get(s.student_id) || 0,
            };
          });
        }

        cacheSet(statsCacheKey, students, TEACHER_STATS_CACHE_TTL_MS);
      }
    }

    const cacheHeader = targetClassroomId
      ? 'private, no-cache, no-store, must-revalidate'
      : 'private, max-age=5, stale-while-revalidate=15';

    return NextResponse.json(
      {
        success: true,
        ...(isBootstrap
          ? {
              profile: teacherProfileRes.data ?? { id: auth.userId, email: auth.email ?? '' },
              selectedClassroomId: targetClassroomId,
            }
          : {}),
        classrooms: enriched,
        students,
      },
      {
        headers: { 'Cache-Control': cacheHeader },
      },
    );
  } catch (error: unknown) {
    const sessionFailure = sessionErrorResponse(error);
    if (sessionFailure) return sessionFailure;
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error('Teacher API Error:', msg);
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
