-- Migration: 20261222_drop_redundant_indexes.sql
-- Description:
--   Drop strictly redundant duplicate indexes to reduce write amplification
--   on Nano/Micro Postgres without affecting any query plan or tests:
--   1. idx_srs_progress_user_review_due_sorted is a strict subset of
--      idx_srs_progress_due_covering (same keys + WHERE review_count > 0 + INCLUDE).
--   2. idx_global_dictionary_word duplicates unique index global_dictionary_word_key (word).

DROP INDEX IF EXISTS public.idx_srs_progress_user_review_due_sorted;
DROP INDEX IF EXISTS public.idx_global_dictionary_word;

ANALYZE public.srs_progress;
ANALYZE public.global_dictionary;
