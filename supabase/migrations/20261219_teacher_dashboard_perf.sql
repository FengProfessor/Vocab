-- =============================================================================
-- Migration: 20261219_teacher_dashboard_perf.sql
-- Description:
--   1. Composite indexes for classroom enrollments & classroom quiz results.
--   2. Additive RPC public.get_classroom_student_progress(uuid, uuid) using
--      LATERAL indexed subqueries to eliminate the M x N Cartesian join
--      (words x quiz_results) without altering existing public.student_progress view.
--   3. Optimize public.get_students_activity_summary(uuid[]) to replace the
--      OR-join full-table scan over public.words with an indexed UNION ALL.
--   4. Add service-role RPCs get_classroom_assigned_progress_counts and
--      get_students_latest_quizzes to eliminate raw row transfers in /api/teacher/stats.
-- =============================================================================

-- 1. Composite indexes for fast teacher classroom lookups
CREATE INDEX IF NOT EXISTS idx_enrollments_classroom_student
  ON public.enrollments (classroom_id, student_id);

CREATE INDEX IF NOT EXISTS idx_quiz_results_classroom_user
  ON public.quiz_results (classroom_id, user_id);

-- 2. Fast LATERAL RPC replacing direct reads of Cartesian public.student_progress view
DROP FUNCTION IF EXISTS public.get_classroom_student_progress(uuid, uuid);

CREATE OR REPLACE FUNCTION public.get_classroom_student_progress(
  p_classroom_id uuid,
  p_student_id uuid DEFAULT NULL
)
RETURNS TABLE (
  student_id uuid,
  student_name text,
  email text,
  classroom_id uuid,
  total_words bigint,
  mastered_words bigint,
  active_days_14 bigint,
  avg_quiz_accuracy double precision,
  quizzes_taken bigint,
  last_active timestamptz,
  words_reviewed bigint,
  vms double precision,
  lcs double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  WITH stats AS (
    SELECT
      p.id AS student_id,
      p.full_name::text AS student_name,
      p.email::text AS email,
      e.classroom_id,
      COALESCE(srs.total_words, 0)::bigint AS total_words,
      COALESCE(srs.mastered_words, 0)::bigint AS mastered_words,
      COALESCE(srs.active_days_14, 0)::bigint AS active_days_14,
      qr.avg_quiz_accuracy::double precision AS avg_quiz_accuracy,
      COALESCE(qr.quizzes_taken, 0)::bigint AS quizzes_taken,
      srs.last_active::timestamptz AS last_active
    FROM public.enrollments e
    JOIN public.profiles p ON p.id = e.student_id
    LEFT JOIN LATERAL (
      SELECT
        count(DISTINCT sp.word_id) AS total_words,
        count(DISTINCT CASE WHEN sp.stability > 15 THEN sp.word_id END) AS mastered_words,
        count(DISTINCT date(sp.last_reviewed_at))
          FILTER (WHERE sp.last_reviewed_at > (now() - interval '14 days')) AS active_days_14,
        max(sp.last_reviewed_at) AS last_active
      FROM public.srs_progress sp
      JOIN public.words w ON w.id = sp.word_id
      WHERE sp.user_id = e.student_id
        AND w.classroom_id = e.classroom_id
    ) srs ON true
    LEFT JOIN LATERAL (
      SELECT
        avg(q.accuracy) AS avg_quiz_accuracy,
        count(q.id) AS quizzes_taken
      FROM public.quiz_results q
      WHERE q.user_id = e.student_id
        AND q.classroom_id = e.classroom_id
    ) qr ON true
    WHERE e.classroom_id = p_classroom_id
      AND (p_student_id IS NULL OR e.student_id = p_student_id)
  )
  SELECT
    s.student_id,
    s.student_name,
    s.email,
    s.classroom_id,
    s.total_words,
    s.mastered_words,
    s.active_days_14,
    s.avg_quiz_accuracy,
    s.quizzes_taken,
    s.last_active,
    s.total_words AS words_reviewed,
    CASE
      WHEN s.total_words > 0 THEN round((s.mastered_words::double precision / s.total_words::double precision) * 100)::double precision
      ELSE 0::double precision
    END AS vms,
    round((s.active_days_14::double precision / 14.0) * 100)::double precision AS lcs
  FROM stats s
  ORDER BY s.avg_quiz_accuracy DESC NULLS LAST;
$$;

REVOKE ALL ON FUNCTION public.get_classroom_student_progress(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_classroom_student_progress(uuid, uuid) TO service_role;

-- 3. Optimize get_students_activity_summary: eliminate OR-join full scan on public.words
DROP FUNCTION IF EXISTS public.get_students_activity_summary(uuid[]);

CREATE OR REPLACE FUNCTION public.get_students_activity_summary(
  p_student_ids uuid[]
)
RETURNS TABLE (
  student_id uuid,
  true_last_active timestamptz,
  true_last_active_at timestamptz,
  last_srs_at timestamptz,
  last_quiz_at timestamptz,
  last_word_at timestamptz,
  last_grammar_at timestamptz,
  last_reading_at timestamptz,
  last_toeic_at timestamptz,
  last_assessment_at timestamptz,
  last_vocab_pack_at timestamptz,
  last_streak_at timestamptz,
  last_streak_date text,
  word_count bigint,
  total_activities_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  WITH
  students AS (
    SELECT DISTINCT unnest(COALESCE(p_student_ids, ARRAY[]::uuid[])) AS uid
  ),
  srs_act AS (
    SELECT
      sp.user_id AS uid,
      count(*)::bigint AS act_count,
      max(sp.last_reviewed_at) AS last_at
    FROM public.srs_progress sp
    WHERE sp.user_id = ANY(p_student_ids) AND sp.last_reviewed_at IS NOT NULL
    GROUP BY sp.user_id
  ),
  quiz_act AS (
    SELECT
      qr.user_id AS uid,
      count(*)::bigint AS act_count,
      max(qr.completed_at) AS last_at
    FROM public.quiz_results qr
    WHERE qr.user_id = ANY(p_student_ids) AND qr.completed_at IS NOT NULL
    GROUP BY qr.user_id
  ),
  word_act AS (
    SELECT
      u.uid,
      count(*)::bigint AS act_count,
      max(u.created_at) AS last_at
    FROM (
      SELECT w.added_by AS uid, w.created_at
      FROM public.words w
      WHERE w.added_by = ANY(p_student_ids)
      UNION ALL
      SELECT c.teacher_id AS uid, w.created_at
      FROM public.classrooms c
      JOIN public.words w ON w.classroom_id = c.id
      WHERE c.teacher_id = ANY(p_student_ids)
        AND c.name = '__personal__'
        AND w.added_by IS NULL
    ) u
    GROUP BY u.uid
  ),
  grammar_act AS (
    SELECT
      g.uid,
      count(*)::bigint AS act_count,
      max(g.last_at) AS last_at
    FROM (
      SELECT gp.user_id AS uid, gp.last_reviewed_at AS last_at
      FROM public.grammar_progress gp
      WHERE gp.user_id = ANY(p_student_ids) AND gp.last_reviewed_at IS NOT NULL
      UNION ALL
      SELECT gmp.user_id AS uid, gmp.updated_at AS last_at
      FROM public.grammar_micro_progress gmp
      WHERE gmp.user_id = ANY(p_student_ids) AND gmp.updated_at IS NOT NULL
    ) g
    GROUP BY g.uid
  ),
  reading_act AS (
    SELECT
      drc.user_id AS uid,
      count(*)::bigint AS act_count,
      max(drc.completed_at) AS last_at
    FROM public.daily_reading_completions drc
    WHERE drc.user_id = ANY(p_student_ids) AND drc.completed_at IS NOT NULL
    GROUP BY drc.user_id
  ),
  toeic_act AS (
    SELECT
      utqh.user_id AS uid,
      count(*)::bigint AS act_count,
      max(utqh.last_answered_at) AS last_at
    FROM public.user_toeic_question_history utqh
    WHERE utqh.user_id = ANY(p_student_ids)
    GROUP BY utqh.user_id
  ),
  assessment_act AS (
    SELECT
      ura.user_id AS uid,
      count(*)::bigint AS act_count,
      max(ura.created_at) AS last_at
    FROM public.user_roadmap_assessments ura
    WHERE ura.user_id = ANY(p_student_ids)
    GROUP BY ura.user_id
  ),
  vocab_pack_act AS (
    SELECT
      uvp.user_id AS uid,
      count(*)::bigint AS act_count,
      max(uvp.last_studied_at) AS last_at
    FROM public.user_vocab_packs uvp
    WHERE uvp.user_id = ANY(p_student_ids) AND uvp.last_studied_at IS NOT NULL
    GROUP BY uvp.user_id
  ),
  streak_act AS (
    SELECT
      ug.user_id AS uid,
      ug.last_active_date::text AS last_streak_date,
      (ug.last_active_date::timestamp AT TIME ZONE 'UTC') AS last_at
    FROM public.user_gamification ug
    WHERE ug.user_id = ANY(p_student_ids) AND ug.last_active_date IS NOT NULL
  )
  SELECT
    s.uid AS student_id,
    GREATEST(
      srs.last_at,
      q.last_at,
      w.last_at,
      g.last_at,
      r.last_at,
      t.last_at,
      a.last_at,
      vp.last_at,
      st.last_at
    ) AS true_last_active,
    GREATEST(
      srs.last_at,
      q.last_at,
      w.last_at,
      g.last_at,
      r.last_at,
      t.last_at,
      a.last_at,
      vp.last_at,
      st.last_at
    ) AS true_last_active_at,
    srs.last_at AS last_srs_at,
    q.last_at AS last_quiz_at,
    w.last_at AS last_word_at,
    g.last_at AS last_grammar_at,
    r.last_at AS last_reading_at,
    t.last_at AS last_toeic_at,
    a.last_at AS last_assessment_at,
    vp.last_at AS last_vocab_pack_at,
    st.last_at AS last_streak_at,
    st.last_streak_date,
    COALESCE(w.act_count, 0)::bigint AS word_count,
    (
      COALESCE(srs.act_count, 0) +
      COALESCE(q.act_count, 0) +
      COALESCE(w.act_count, 0) +
      COALESCE(g.act_count, 0) +
      COALESCE(r.act_count, 0) +
      COALESCE(t.act_count, 0) +
      COALESCE(a.act_count, 0) +
      COALESCE(vp.act_count, 0)
    )::bigint AS total_activities_count
  FROM students s
  LEFT JOIN srs_act srs ON srs.uid = s.uid
  LEFT JOIN quiz_act q ON q.uid = s.uid
  LEFT JOIN word_act w ON w.uid = s.uid
  LEFT JOIN grammar_act g ON g.uid = s.uid
  LEFT JOIN reading_act r ON r.uid = s.uid
  LEFT JOIN toeic_act t ON t.uid = s.uid
  LEFT JOIN assessment_act a ON a.uid = s.uid
  LEFT JOIN vocab_pack_act vp ON vp.uid = s.uid
  LEFT JOIN streak_act st ON st.uid = s.uid;
$$;

REVOKE ALL ON FUNCTION public.get_students_activity_summary(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_students_activity_summary(uuid[]) TO authenticated, service_role;

-- 4. Fast classroom assigned word progress counts per student
DROP FUNCTION IF EXISTS public.get_classroom_assigned_progress_counts(uuid, uuid[]);

CREATE OR REPLACE FUNCTION public.get_classroom_assigned_progress_counts(
  p_classroom_id uuid,
  p_student_ids uuid[]
)
RETURNS TABLE (
  student_id uuid,
  learned_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT
    sp.user_id AS student_id,
    count(DISTINCT sp.word_id)::bigint AS learned_count
  FROM public.srs_progress sp
  JOIN public.words w ON w.id = sp.word_id
  WHERE w.classroom_id = p_classroom_id
    AND sp.user_id = ANY(COALESCE(p_student_ids, ARRAY[]::uuid[]))
    AND (COALESCE(sp.review_count, 0) > 0 OR sp.last_reviewed_at IS NOT NULL)
  GROUP BY sp.user_id;
$$;

REVOKE ALL ON FUNCTION public.get_classroom_assigned_progress_counts(uuid, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_classroom_assigned_progress_counts(uuid, uuid[]) TO service_role;

-- 5. Fast latest quiz per student using DISTINCT ON + idx_quiz_results_user_completed
DROP FUNCTION IF EXISTS public.get_students_latest_quizzes(uuid[]);

CREATE OR REPLACE FUNCTION public.get_students_latest_quizzes(
  p_student_ids uuid[]
)
RETURNS TABLE (
  user_id uuid,
  score integer,
  total_questions integer,
  accuracy double precision,
  completed_at timestamptz,
  quiz_type text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT DISTINCT ON (qr.user_id)
    qr.user_id,
    qr.score::integer,
    qr.total_questions::integer,
    qr.accuracy::double precision,
    qr.completed_at::timestamptz,
    qr.quiz_type::text
  FROM public.quiz_results qr
  WHERE qr.user_id = ANY(COALESCE(p_student_ids, ARRAY[]::uuid[]))
    AND qr.completed_at IS NOT NULL
  ORDER BY qr.user_id, qr.completed_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_students_latest_quizzes(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_students_latest_quizzes(uuid[]) TO service_role;
