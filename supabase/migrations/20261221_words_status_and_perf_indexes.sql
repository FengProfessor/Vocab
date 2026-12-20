-- Migration: 20261221_words_status_and_perf_indexes.sql
-- Description:
--   1. Add missing public.words.status column (fixes GET /api/words?status=pending
--      and PATCH /api/words/[id]/status PostgreSQL 42703 errors in production).
--   2. Add partial composite index for fast teacher pending-word queue lookups.

ALTER TABLE public.words
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'approved';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'words_status_check'
      AND conrelid = 'public.words'::regclass
  ) THEN
    ALTER TABLE public.words
      ADD CONSTRAINT words_status_check
      CHECK (status IN ('approved', 'pending', 'rejected'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_words_classroom_pending
  ON public.words (classroom_id, created_at DESC)
  WHERE status = 'pending';

ANALYZE public.words;
