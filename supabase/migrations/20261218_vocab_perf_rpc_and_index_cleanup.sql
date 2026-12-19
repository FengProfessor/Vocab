-- Migration: 20261218_vocab_perf_rpc_and_index_cleanup.sql
-- Description: Deploy get_new_words_list RPC (without altering 20260927 get_due_words_list),
-- ensure classroom+created_at index, and drop duplicate indexes on public.srs_progress.

DROP FUNCTION IF EXISTS public.get_new_words_list(uuid, uuid, integer);

CREATE OR REPLACE FUNCTION public.get_new_words_list(
  p_user_id uuid,
  p_classroom_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  word text,
  translation text,
  ipa text,
  pos text,
  example text,
  example_vi text,
  synonyms text[],
  antonyms text[],
  image_url text,
  review_count integer
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_target_class_id uuid := p_classroom_id;
BEGIN
  IF coalesce(auth.role(), '') <> 'service_role'
     AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Forbidden' USING errcode = '42501';
  END IF;

  IF v_target_class_id IS NULL THEN
    SELECT c.id INTO v_target_class_id
    FROM public.classrooms c
    WHERE c.teacher_id = p_user_id
      AND c.name = '__personal__'
    LIMIT 1;
  END IF;

  IF v_target_class_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    w.id,
    w.word,
    w.translation,
    w.ipa,
    w.pos,
    w.example,
    w.example_vi,
    w.synonyms,
    w.antonyms,
    w.image_url,
    0 AS review_count
  FROM public.words w
  WHERE w.classroom_id = v_target_class_id
    AND w.translation IS NOT NULL
    AND trim(w.translation) <> ''
    AND w.translation NOT ILIKE '%failed%'
    AND w.translation NOT ILIKE '%Analyzing%'
    AND w.translation NOT LIKE '%⏳%'
    AND NOT EXISTS (
      SELECT 1
      FROM public.srs_progress s
      WHERE s.user_id = p_user_id
        AND s.word_id = w.id
        AND s.review_count > 0
    )
  ORDER BY w.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 0), 100);
END;
$$;

REVOKE ALL ON FUNCTION public.get_new_words_list(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_new_words_list(uuid, uuid, integer) TO service_role;

CREATE INDEX IF NOT EXISTS idx_words_classroom_created
  ON public.words (classroom_id, created_at DESC);

DROP INDEX IF EXISTS public.idx_srs_progress_user_due;
DROP INDEX IF EXISTS public.idx_srs_progress_user_next_review;

ANALYZE public.words;
ANALYZE public.srs_progress;
