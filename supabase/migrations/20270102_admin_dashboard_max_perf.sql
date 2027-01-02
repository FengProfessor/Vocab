-- Admin Dashboard Max Performance Migration
-- Additive indexes + 1-query SECURITY DEFINER RPCs for /admin and /admin/analytics
-- Safe for Supavisor migrations & Nano 500MB instances.

-- 1. Targeted date indexes to eliminate sequential scans on admin/analytics queries
CREATE INDEX IF NOT EXISTS idx_ai_daily_usage_date
  ON public.ai_daily_usage (usage_date);

CREATE INDEX IF NOT EXISTS idx_roadmap_assessments_created_at
  ON public.user_roadmap_assessments (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_daily_reading_completed_at
  ON public.daily_reading_completions (completed_at DESC);

CREATE INDEX IF NOT EXISTS idx_toeic_history_last_answered
  ON public.user_toeic_question_history (last_answered_at DESC);

CREATE INDEX IF NOT EXISTS idx_words_created_at
  ON public.words (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_srs_progress_last_reviewed_at
  ON public.srs_progress (last_reviewed_at DESC)
  WHERE last_reviewed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_roadmap_steps_created_at
  ON public.user_roadmap_steps (created_at DESC);

-- 2. Single-query executive overview RPC for /api/admin/stats
DROP FUNCTION IF EXISTS public.get_admin_overview_stats(timestamptz);

CREATE OR REPLACE FUNCTION public.get_admin_overview_stats(
  p_now timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $function$
  WITH
  bounds AS (
    SELECT
      (date_trunc('day', p_now AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') AS vn_today_start,
      p_now - interval '7 days' AS seven_days_ago
  ),
  words_raw AS (
    SELECT w.added_by AS uid, w.created_at
    FROM public.words w
    WHERE w.added_by IS NOT NULL
    UNION ALL
    SELECT c.teacher_id AS uid, w.created_at
    FROM public.words w
    JOIN public.classrooms c ON c.id = w.classroom_id AND c.name = '__personal__'
    WHERE w.added_by IS NULL AND c.teacher_id IS NOT NULL
  ),
  words_agg AS (
    SELECT
      wr.uid,
      count(*)::int AS word_count,
      count(*) FILTER (WHERE wr.created_at >= b.vn_today_start)::int AS words_today,
      max(wr.created_at) AS last_word_at
    FROM words_raw wr
    CROSS JOIN bounds b
    GROUP BY wr.uid
  ),
  quiz_agg AS (
    SELECT
      qr.user_id AS uid,
      count(*)::int AS quiz_count,
      LEAST(1.0::double precision, GREATEST(0.0::double precision, COALESCE(avg(qr.accuracy), 0)::double precision)) AS avg_accuracy,
      max(qr.completed_at) AS last_quiz_at
    FROM public.quiz_results qr
    GROUP BY qr.user_id
  ),
  srs_agg AS (
    SELECT
      sp.user_id AS uid,
      COALESCE(sum(sp.review_count) FILTER (WHERE sp.review_count > 0), 0)::int AS srs_reviews,
      max(sp.last_reviewed_at) AS last_srs_at
    FROM public.srs_progress sp
    GROUP BY sp.user_id
  ),
  events_agg AS (
    SELECT
      fe.user_id AS uid,
      max(fe.created_at) AS last_event_at
    FROM public.feature_usage_events fe
    WHERE fe.user_id IS NOT NULL
    GROUP BY fe.user_id
  ),
  users_enriched AS (
    SELECT
      p.id,
      p.email,
      p.full_name,
      p.role,
      CASE
        WHEN p.plan IS NOT NULL AND p.plan <> 'free'
          AND (p.plan_expires_at IS NULL OR p.plan_expires_at > p_now)
          THEN p.plan
        ELSE 'free'
      END AS effective_plan,
      p.created_at,
      COALESCE(w.word_count, 0)::int AS word_count,
      COALESCE(w.words_today, 0)::int AS words_today,
      COALESCE(q.quiz_count, 0)::int AS quiz_count,
      COALESCE(q.avg_accuracy, 0)::double precision AS avg_accuracy,
      COALESCE(s.srs_reviews, 0)::int AS srs_reviews,
      GREATEST(w.last_word_at, q.last_quiz_at, s.last_srs_at, e.last_event_at) AS last_active
    FROM public.profiles p
    LEFT JOIN words_agg w ON w.uid = p.id
    LEFT JOIN quiz_agg q ON q.uid = p.id
    LEFT JOIN srs_agg s ON s.uid = p.id
    LEFT JOIN events_agg e ON e.uid = p.id
  ),
  vnu_7d AS (
    SELECT
      count(*) FILTER (WHERE fe.event_type = 'view')::int AS total_views,
      count(*) FILTER (WHERE fe.event_type = 'view' AND (fe.mode = 'practice' OR fe.path LIKE '/vnu-bac-3/practice/%'))::int AS practice_views,
      count(*) FILTER (WHERE fe.event_type = 'view' AND (fe.mode = 'exam' OR fe.path LIKE '/vnu-bac-3/exam/%'))::int AS exam_views,
      count(*) FILTER (WHERE fe.event_type = 'start')::int AS starts,
      count(*) FILTER (WHERE fe.event_type = 'complete')::int AS completes,
      count(DISTINCT fe.user_id) FILTER (WHERE fe.user_id IS NOT NULL)::int AS auth_users,
      count(DISTINCT fe.session_id) FILTER (WHERE fe.user_id IS NULL AND fe.session_id IS NOT NULL)::int AS guest_sessions
    FROM public.feature_usage_events fe
    CROSS JOIN bounds b
    WHERE fe.feature = 'vnu_bac_3'
      AND fe.created_at >= b.seven_days_ago
  ),
  orders_summary AS (
    SELECT
      COALESCE(sum(o.amount) FILTER (WHERE o.status = 'paid'), 0)::bigint AS paid_revenue,
      count(*) FILTER (WHERE o.status = 'paid')::int AS paid_orders,
      count(*) FILTER (WHERE o.status = 'pending')::int AS pending_orders
    FROM public.orders o
  ),
  leads_summary AS (
    SELECT count(*)::int AS new_leads
    FROM public.pilot_leads pl
    WHERE pl.status = 'new'
  ),
  health_summary AS (
    SELECT
      count(*) FILTER (
        WHERE wr.record_type = 'error_group'
          AND wr.status = 'open'
          AND wr.severity IN ('critical', 'error')
      )::int AS open_errors,
      count(*) FILTER (
        WHERE wr.record_type = 'error_group'
          AND wr.status = 'open'
          AND wr.severity = 'warning'
      )::int AS open_warnings,
      count(*) FILTER (
        WHERE wr.record_type = 'error_group'
          AND wr.status IN ('resolved', 'muted')
      )::int AS resolved_or_muted,
      max(wr.payload->>'lastPatrolAt') FILTER (WHERE wr.id = 'WD_PATROL_SNAPSHOT') AS last_patrol_at
    FROM public.watchdog_records wr
  )
  SELECT jsonb_build_object(
    'users', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'email', u.email,
          'full_name', u.full_name,
          'role', u.role,
          'plan', u.effective_plan,
          'created_at', u.created_at,
          'wordCount', u.word_count,
          'wordsToday', u.words_today,
          'quizCount', u.quiz_count,
          'avgAccuracy', u.avg_accuracy,
          'srsReviews', u.srs_reviews,
          'lastActive', u.last_active
        )
        ORDER BY u.created_at DESC
      )
      FROM users_enriched u
    ), '[]'::jsonb),
    'totalWords', COALESCE((SELECT sum(word_count)::int FROM users_enriched), 0),
    'wordsToday', COALESCE((SELECT sum(words_today)::int FROM users_enriched), 0),
    'totalQuizzes', COALESCE((SELECT sum(quiz_count)::int FROM users_enriched), 0),
    'totalSrsReviews', COALESCE((SELECT sum(srs_reviews)::int FROM users_enriched), 0),
    'summary', jsonb_build_object(
      'totalUsers', COALESCE((SELECT count(*)::int FROM users_enriched), 0),
      'activeUsers', COALESCE((SELECT count(*)::int FROM users_enriched WHERE word_count > 0 OR quiz_count > 0 OR srs_reviews > 0), 0),
      'active7dUsers', COALESCE((SELECT count(*)::int FROM users_enriched u CROSS JOIN bounds b WHERE u.last_active >= b.seven_days_ago), 0),
      'new7dUsers', COALESCE((SELECT count(*)::int FROM users_enriched u CROSS JOIN bounds b WHERE u.created_at >= b.seven_days_ago), 0),
      'proUsers', COALESCE((SELECT count(*)::int FROM users_enriched WHERE effective_plan <> 'free'), 0),
      'paidRevenue', (SELECT paid_revenue FROM orders_summary),
      'paidOrders', (SELECT paid_orders FROM orders_summary),
      'pendingOrders', (SELECT pending_orders FROM orders_summary),
      'newPilotLeads', (SELECT new_leads FROM leads_summary),
      'vnu7d', jsonb_build_object(
        'totalViews', (SELECT total_views FROM vnu_7d),
        'practiceViews', (SELECT practice_views FROM vnu_7d),
        'examViews', (SELECT exam_views FROM vnu_7d),
        'starts', (SELECT starts FROM vnu_7d),
        'completes', (SELECT completes FROM vnu_7d),
        'authUsers', (SELECT auth_users FROM vnu_7d),
        'guestSessions', (SELECT guest_sessions FROM vnu_7d)
      ),
      'health', jsonb_build_object(
        'tableReady', true,
        'openErrors', (SELECT open_errors FROM health_summary),
        'openWarnings', (SELECT open_warnings FROM health_summary),
        'resolvedOrMuted', (SELECT resolved_or_muted FROM health_summary),
        'lastPatrolAt', (SELECT last_patrol_at FROM health_summary),
        'overallStatus', CASE
          WHEN (SELECT open_errors FROM health_summary) > 0 THEN 'err'
          WHEN (SELECT open_warnings FROM health_summary) > 0 THEN 'warn'
          ELSE 'ok'
        END
      )
    )
  );
$function$;

REVOKE ALL ON FUNCTION public.get_admin_overview_stats(timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_overview_stats(timestamptz) TO service_role;

-- 3. Single-query historical adoption RPC for /api/admin/feature-usage
DROP FUNCTION IF EXISTS public.get_admin_historical_adoption(timestamptz, uuid[], boolean);

CREATE OR REPLACE FUNCTION public.get_admin_historical_adoption(
  p_since timestamptz,
  p_internal_ids uuid[] DEFAULT ARRAY[]::uuid[],
  p_include_internal boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public', 'pg_catalog'
AS $function$
  WITH
  ests AS (
    SELECT c.relname, GREATEST(0, c.reltuples::bigint) AS est_rows
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN (
        'srs_progress',
        'words',
        'grammar_results',
        'user_reading_library_progress',
        'daily_reading_completions',
        'user_toeic_question_history',
        'arena_score_events',
        'user_roadmap_steps',
        'user_roadmap_assessments',
        'quiz_results'
      )
  ),
  s_srs AS (
    SELECT
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'srs_progress'), 0) AS est,
      count(*)::int AS recent_rows,
      count(DISTINCT user_id)::int AS recent_users
    FROM public.srs_progress
    WHERE user_id IS NOT NULL
      AND last_reviewed_at >= p_since
      AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[]))))
  ),
  s_words AS (
    SELECT
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'words'), 0) AS est,
      count(*)::int AS recent_rows,
      count(DISTINCT added_by)::int AS recent_users
    FROM public.words
    WHERE added_by IS NOT NULL
      AND created_at >= p_since
      AND (p_include_internal OR NOT (added_by = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[]))))
  ),
  s_grammar AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'grammar_results'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.grammar_results
  ),
  s_reading_lib AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'user_reading_library_progress'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND updated_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND updated_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.user_reading_library_progress
  ),
  s_daily_reading AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'daily_reading_completions'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.daily_reading_completions
  ),
  s_toeic AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'user_toeic_question_history'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND last_answered_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND last_answered_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.user_toeic_question_history
  ),
  s_arena AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'arena_score_events'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND created_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND created_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.arena_score_events
  ),
  s_roadmap AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'user_roadmap_steps'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND COALESCE(completed_at, created_at) >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND COALESCE(completed_at, created_at) >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.user_roadmap_steps
  ),
  s_assessments AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'user_roadmap_assessments'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND created_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND created_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.user_roadmap_assessments
  ),
  s_quiz AS (
    SELECT
      count(*)::bigint AS exact_total,
      COALESCE((SELECT est_rows FROM ests WHERE relname = 'quiz_results'), 0) AS est,
      count(*) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_rows,
      count(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL AND completed_at >= p_since AND (p_include_internal OR NOT (user_id = ANY(COALESCE(p_internal_ids, ARRAY[]::uuid[])))))::int AS recent_users
    FROM public.quiz_results
  )
  SELECT jsonb_build_array(
    jsonb_build_object('key','srs','label','Ôn tập từ vựng (FSRS)','table','srs_progress','totalRows',(SELECT est FROM s_srs),'recentRows',(SELECT recent_rows FROM s_srs),'recentUsers',(SELECT recent_users FROM s_srs),'recentCapped',false,'totalEstimated',true,'ok',true),
    jsonb_build_object('key','words','label','Kho từ vựng cá nhân đã lưu','table','words','totalRows',(SELECT est FROM s_words),'recentRows',(SELECT recent_rows FROM s_words),'recentUsers',(SELECT recent_users FROM s_words),'recentCapped',false,'totalEstimated',true,'ok',true),
    jsonb_build_object('key','grammar','label','Kết quả luyện Ngữ pháp','table','grammar_results','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_grammar),'recentRows',(SELECT recent_rows FROM s_grammar),'recentUsers',(SELECT recent_users FROM s_grammar),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_grammar),'ok',true),
    jsonb_build_object('key','reading_library','label','Tiến độ Thư viện 588+ bài đọc','table','user_reading_library_progress','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_reading_lib),'recentRows',(SELECT recent_rows FROM s_reading_lib),'recentUsers',(SELECT recent_users FROM s_reading_lib),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_reading_lib),'ok',true),
    jsonb_build_object('key','daily_reading','label','Hoàn thành Bài đọc hàng ngày','table','daily_reading_completions','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_daily_reading),'recentRows',(SELECT recent_rows FROM s_daily_reading),'recentUsers',(SELECT recent_users FROM s_daily_reading),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_daily_reading),'ok',true),
    jsonb_build_object('key','toeic','label','Lịch sử câu hỏi TOEIC','table','user_toeic_question_history','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_toeic),'recentRows',(SELECT recent_rows FROM s_toeic),'recentUsers',(SELECT recent_users FROM s_toeic),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_toeic),'ok',true),
    jsonb_build_object('key','arena','label','Đấu trường & Sân chơi Arena','table','arena_score_events','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_arena),'recentRows',(SELECT recent_rows FROM s_arena),'recentUsers',(SELECT recent_users FROM s_arena),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_arena),'ok',true),
    jsonb_build_object('key','roadmap','label','Tiến độ Lộ trình TOEIC/Học tập','table','user_roadmap_steps','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_roadmap),'recentRows',(SELECT recent_rows FROM s_roadmap),'recentUsers',(SELECT recent_users FROM s_roadmap),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_roadmap),'ok',true),
    jsonb_build_object('key','roadmap_assessments','label','Bài thi & Đánh giá (VNU / VSTEP / CEFR)','table','user_roadmap_assessments','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_assessments),'recentRows',(SELECT recent_rows FROM s_assessments),'recentUsers',(SELECT recent_users FROM s_assessments),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_assessments),'ok',true),
    jsonb_build_object('key','quiz','label','Kết quả Quiz (legacy)','table','quiz_results','totalRows',(SELECT CASE WHEN est >= 1000 THEN est ELSE exact_total END FROM s_quiz),'recentRows',(SELECT recent_rows FROM s_quiz),'recentUsers',(SELECT recent_users FROM s_quiz),'recentCapped',false,'totalEstimated',(SELECT est >= 1000 FROM s_quiz),'ok',true)
  );
$function$;

REVOKE ALL ON FUNCTION public.get_admin_historical_adoption(timestamptz, uuid[], boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_historical_adoption(timestamptz, uuid[], boolean) TO service_role;
