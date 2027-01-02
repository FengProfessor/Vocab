-- Idempotent migration for persistent multi-device TOEIC study progress
-- (Encyclopedia 47 chapters, Classroom theory lessons, FSRS vocab, checkpoints, target band & track)

CREATE TABLE IF NOT EXISTS public.user_toeic_study_progress (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  progress_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_toeic_study_progress ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_toeic_study_progress FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_toeic_study_progress TO authenticated, service_role;

DROP POLICY IF EXISTS "Users read own toeic study progress" ON public.user_toeic_study_progress;
CREATE POLICY "Users read own toeic study progress"
  ON public.user_toeic_study_progress
  FOR SELECT
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users upsert own toeic study progress" ON public.user_toeic_study_progress;
CREATE POLICY "Users upsert own toeic study progress"
  ON public.user_toeic_study_progress
  FOR INSERT
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own toeic study progress" ON public.user_toeic_study_progress;
CREATE POLICY "Users update own toeic study progress"
  ON public.user_toeic_study_progress
  FOR UPDATE
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
