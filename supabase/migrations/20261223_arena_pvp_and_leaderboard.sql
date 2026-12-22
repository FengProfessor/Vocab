-- Migration: Sân chơi Arena, Độ khó 5 Tầng, WordCrush PvP & Bảng Xếp Hạng Online Học Viên Thật (Ngày/Tuần/Tháng/Quý/Năm)
-- Timezone chuẩn: Asia/Ho_Chi_Minh (UTC+7)
-- Nano-DB Safe & Least-Privilege SECURITY DEFINER

-- 1. Hồ sơ Arena của từng người chơi (MMR Glicko-2, thành tích PvP, tổng điểm)
CREATE TABLE IF NOT EXISTS public.arena_profiles (
  user_id             uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  mmr                 int NOT NULL DEFAULT 1000,
  rd                  float NOT NULL DEFAULT 200,
  volatility          float NOT NULL DEFAULT 0.06,
  peak_mmr            int NOT NULL DEFAULT 1000,
  pvp_wins            int NOT NULL DEFAULT 0,
  pvp_losses          int NOT NULL DEFAULT 0,
  pvp_draws           int NOT NULL DEFAULT 0,
  pvp_streak          int NOT NULL DEFAULT 0,
  best_pvp_streak     int NOT NULL DEFAULT 0,
  solo_games_played   int NOT NULL DEFAULT 0,
  total_arena_points  int NOT NULL DEFAULT 0,
  best_difficulty     int NOT NULL DEFAULT 1 CHECK (best_difficulty BETWEEN 1 AND 5),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_arena_profiles_mmr ON public.arena_profiles (mmr DESC);
CREATE INDEX IF NOT EXISTS idx_arena_profiles_total_ap ON public.arena_profiles (total_arena_points DESC);

ALTER TABLE public.arena_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Arena profiles public read" ON public.arena_profiles;
DROP POLICY IF EXISTS "Users read own arena profile" ON public.arena_profiles;
CREATE POLICY "Users read own arena profile"
  ON public.arena_profiles FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role manage arena_profiles" ON public.arena_profiles;
CREATE POLICY "Service role manage arena_profiles"
  ON public.arena_profiles FOR ALL
  USING (auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role');

-- 2. Phiên chơi do server cấp phát (chống gian lận thời gian & idempotent settlement)
CREATE TABLE IF NOT EXISTS public.arena_sessions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode                text NOT NULL,
  play_type           text NOT NULL CHECK (play_type IN ('solo', 'pvp')),
  difficulty          int NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  seed                bigint NOT NULL,
  bot_tier            int CHECK (bot_tier IS NULL OR bot_tier BETWEEN 1 AND 5),
  match_id            uuid,
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  started_at          timestamptz NOT NULL DEFAULT now(),
  completed_at        timestamptz,
  raw_score           int NOT NULL DEFAULT 0,
  accuracy            float NOT NULL DEFAULT 0,
  best_combo          int NOT NULL DEFAULT 0,
  duration_ms         int NOT NULL DEFAULT 0,
  arena_points_delta  int NOT NULL DEFAULT 0,
  mmr_delta           int NOT NULL DEFAULT 0,
  metadata            jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_arena_sessions_user_started
  ON public.arena_sessions (user_id, started_at DESC);

ALTER TABLE public.arena_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own arena sessions" ON public.arena_sessions;
CREATE POLICY "Users read own arena sessions"
  ON public.arena_sessions FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role manage arena_sessions" ON public.arena_sessions;
CREATE POLICY "Service role manage arena_sessions"
  ON public.arena_sessions FOR ALL
  USING (auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role');

-- 3. Nhật ký biến động điểm Arena (hỗ trợ +/- điểm và tổng hợp Ngày/Tuần/Tháng/Quý/Năm)
CREATE TABLE IF NOT EXISTS public.arena_score_events (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id          uuid UNIQUE REFERENCES public.arena_sessions(id) ON DELETE SET NULL,
  mode                text NOT NULL,
  play_type           text NOT NULL CHECK (play_type IN ('solo', 'pvp')),
  difficulty          int NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  points_delta        int NOT NULL DEFAULT 0,
  mmr_delta           int NOT NULL DEFAULT 0,
  raw_score           int NOT NULL DEFAULT 0,
  accuracy            float NOT NULL DEFAULT 0,
  is_win              boolean,
  created_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_arena_score_events_created_user
  ON public.arena_score_events (created_at DESC, user_id);

CREATE INDEX IF NOT EXISTS idx_arena_score_events_user_created
  ON public.arena_score_events (user_id, created_at DESC);

ALTER TABLE public.arena_score_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Arena score events public read" ON public.arena_score_events;
DROP POLICY IF EXISTS "Users read own arena score events" ON public.arena_score_events;
CREATE POLICY "Users read own arena score events"
  ON public.arena_score_events FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role manage arena_score_events" ON public.arena_score_events;
CREATE POLICY "Service role manage arena_score_events"
  ON public.arena_score_events FOR ALL
  USING (auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role');

-- 4. Hàng đợi ghép trận PvP
CREATE TABLE IF NOT EXISTS public.arena_match_queue (
  user_id             uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  difficulty          int NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  mmr                 int NOT NULL DEFAULT 1000,
  display_name        text NOT NULL DEFAULT 'Học viên',
  status              text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'matched', 'cancelled')),
  match_id            uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  expires_at          timestamptz NOT NULL DEFAULT (now() + interval '45 seconds')
);

CREATE INDEX IF NOT EXISTS idx_arena_match_queue_waiting
  ON public.arena_match_queue (status, difficulty, mmr)
  WHERE status = 'waiting';

ALTER TABLE public.arena_match_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own queue status" ON public.arena_match_queue;
CREATE POLICY "Users read own queue status"
  ON public.arena_match_queue FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role manage arena_match_queue" ON public.arena_match_queue;
CREATE POLICY "Service role manage arena_match_queue"
  ON public.arena_match_queue FOR ALL
  USING (auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role');

-- 5. Trận đấu PvP WordCrush (Người vs Người hoặc Người vs Bot 5 cấp)
CREATE TABLE IF NOT EXISTS public.arena_matches (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_mode               text NOT NULL DEFAULT 'wordcrush_pvp',
  difficulty              int NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  board_seed              bigint NOT NULL,
  duration_sec            int NOT NULL DEFAULT 90,
  player1_id              uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  player1_name            text NOT NULL DEFAULT 'Người chơi 1',
  player1_mmr             int NOT NULL DEFAULT 1000,
  player1_score           int NOT NULL DEFAULT 0,
  player1_words_crushed   int NOT NULL DEFAULT 0,
  player1_best_combo      int NOT NULL DEFAULT 0,
  player1_accuracy        float NOT NULL DEFAULT 100,
  player1_done            boolean NOT NULL DEFAULT false,
  player1_forfeited       boolean NOT NULL DEFAULT false,
  player1_ap_delta        int NOT NULL DEFAULT 0,
  player1_mmr_delta       int NOT NULL DEFAULT 0,
  player2_id              uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  player2_is_bot          boolean NOT NULL DEFAULT false,
  player2_bot_id          text,
  player2_bot_tier        int CHECK (player2_bot_tier IS NULL OR player2_bot_tier BETWEEN 1 AND 5),
  player2_name            text NOT NULL DEFAULT 'Bot',
  player2_mmr             int NOT NULL DEFAULT 1000,
  player2_score           int NOT NULL DEFAULT 0,
  player2_words_crushed   int NOT NULL DEFAULT 0,
  player2_best_combo      int NOT NULL DEFAULT 0,
  player2_accuracy        float NOT NULL DEFAULT 100,
  player2_done            boolean NOT NULL DEFAULT false,
  player2_forfeited       boolean NOT NULL DEFAULT false,
  player2_ap_delta        int NOT NULL DEFAULT 0,
  player2_mmr_delta       int NOT NULL DEFAULT 0,
  status                  text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'abandoned')),
  winner_side             text CHECK (winner_side IN ('p1', 'p2', 'draw')),
  started_at              timestamptz NOT NULL DEFAULT now(),
  ends_at                 timestamptz NOT NULL,
  finished_at             timestamptz
);

CREATE INDEX IF NOT EXISTS idx_arena_matches_players
  ON public.arena_matches (player1_id, player2_id, started_at DESC);

ALTER TABLE public.arena_matches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Match participants read own matches" ON public.arena_matches;
CREATE POLICY "Match participants read own matches"
  ON public.arena_matches FOR SELECT
  USING (auth.uid() = player1_id OR auth.uid() = player2_id);

DROP POLICY IF EXISTS "Service role manage arena_matches" ON public.arena_matches;
CREATE POLICY "Service role manage arena_matches"
  ON public.arena_matches FOR ALL
  USING (auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role');

-- 6. RPC tổng hợp Bảng Xếp Hạng theo múi giờ Asia/Ho_Chi_Minh (Nano-DB index-driven & lọc tài khoản test/GV trên Global BXH)
DROP FUNCTION IF EXISTS public.get_arena_leaderboard(text, text, uuid, text, int);

CREATE OR REPLACE FUNCTION public.get_arena_leaderboard(
  p_period text DEFAULT 'week',
  p_scope text DEFAULT 'global',
  p_classroom_id uuid DEFAULT NULL,
  p_track text DEFAULT 'overall',
  p_limit int DEFAULT 50
)
RETURNS TABLE (
  rank bigint,
  user_id uuid,
  display_name text,
  mmr int,
  arena_points bigint,
  games_played bigint,
  pvp_wins bigint,
  pvp_losses bigint,
  best_difficulty int,
  avg_accuracy float
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  WITH tz_bounds AS (
    SELECT
      CASE p_period
        WHEN 'day'     THEN (date_trunc('day',     now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        WHEN 'week'    THEN (date_trunc('week',    now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        WHEN 'month'   THEN (date_trunc('month',   now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        WHEN 'quarter' THEN (date_trunc('quarter', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        WHEN 'year'    THEN (date_trunc('year',    now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        ELSE                (date_trunc('week',    now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
      END AS period_start
  ),
  agg_events AS (
    SELECT
      e.user_id,
      GREATEST(0, COALESCE(SUM(e.points_delta), 0))::bigint AS period_ap,
      COUNT(*)::bigint AS games_count,
      COUNT(*) FILTER (WHERE e.play_type = 'pvp' AND e.is_win = true)::bigint AS wins_count,
      COUNT(*) FILTER (WHERE e.play_type = 'pvp' AND e.is_win = false)::bigint AS losses_count,
      COALESCE(MAX(e.difficulty), 1)::int AS max_diff,
      COALESCE(AVG(e.accuracy), 0)::float AS avg_acc
    FROM public.arena_score_events e
    CROSS JOIN tz_bounds b
    WHERE e.created_at >= b.period_start
      AND (
        p_track = 'overall'
        OR (p_track = 'pvp' AND e.play_type = 'pvp')
        OR (p_track = 'solo' AND e.play_type = 'solo')
      )
    GROUP BY e.user_id
  ),
  candidate_uids AS (
    SELECT ae.user_id AS uid FROM agg_events ae
    UNION
    SELECT ap.user_id AS uid
    FROM public.arena_profiles ap
    WHERE p_track <> 'solo' AND (ap.pvp_wins + ap.pvp_losses + ap.solo_games_played) > 0
  ),
  scoped_users AS (
    SELECT p.id AS uid, COALESCE(NULLIF(trim(p.full_name), ''), 'Học viên') AS uname
    FROM candidate_uids cu
    JOIN public.profiles p ON p.id = cu.uid
    WHERE (
      p_scope = 'global'
      AND COALESCE(lower(p.role), 'student') NOT IN ('admin', 'teacher')
      AND COALESCE(lower(p.email), '') NOT LIKE '%@lingopro.test'
      AND COALESCE(lower(p.email), '') NOT LIKE '%@example.%'
      AND COALESCE(lower(p.email), '') !~ '^(e2e|test|qa|seed|bot|demo|autolearn)([._+-]|$|[0-9])'
    )
    OR (
      p_scope = 'classroom'
      AND p_classroom_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.enrollments e
        WHERE e.classroom_id = p_classroom_id AND e.student_id = p.id
      )
    )
  ),
  combined AS (
    SELECT
      su.uid AS user_id,
      su.uname AS display_name,
      COALESCE(ap.mmr, 1000)::int AS mmr,
      COALESCE(ae.period_ap, 0)::bigint AS arena_points,
      COALESCE(ae.games_count, 0)::bigint AS games_played,
      COALESCE(ae.wins_count, ap.pvp_wins, 0)::bigint AS pvp_wins,
      COALESCE(ae.losses_count, ap.pvp_losses, 0)::bigint AS pvp_losses,
      GREATEST(COALESCE(ae.max_diff, 1), COALESCE(ap.best_difficulty, 1))::int AS best_difficulty,
      COALESCE(ae.avg_acc, 0)::float AS avg_accuracy
    FROM scoped_users su
    LEFT JOIN public.arena_profiles ap ON ap.user_id = su.uid
    LEFT JOIN agg_events ae ON ae.user_id = su.uid
    WHERE (p_track = 'pvp' AND (ap.user_id IS NOT NULL OR COALESCE(ae.games_count, 0) > 0))
       OR (p_track <> 'pvp' AND (COALESCE(ae.games_count, 0) > 0 OR ap.user_id IS NOT NULL))
  )
  SELECT
    ROW_NUMBER() OVER (
      ORDER BY
        CASE WHEN p_track = 'pvp' THEN mmr ELSE arena_points END DESC,
        arena_points DESC,
        mmr DESC,
        pvp_wins DESC,
        avg_accuracy DESC
    ) AS rank,
    user_id,
    display_name,
    mmr,
    arena_points,
    games_played,
    pvp_wins,
    pvp_losses,
    best_difficulty,
    ROUND(avg_accuracy::numeric, 1)::float AS avg_accuracy
  FROM combined
  ORDER BY rank ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 50), 100));
$$;

REVOKE ALL ON FUNCTION public.get_arena_leaderboard(text, text, uuid, text, int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_arena_leaderboard(text, text, uuid, text, int) TO service_role;
