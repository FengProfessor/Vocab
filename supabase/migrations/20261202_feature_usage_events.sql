-- Feature usage telemetry table for product adoption & retention analytics
CREATE TABLE IF NOT EXISTS public.feature_usage_events (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL,
  feature TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'click', 'start', 'complete')),
  mode TEXT,
  path TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feature_usage_created_at
  ON public.feature_usage_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feature_usage_feature_created
  ON public.feature_usage_events (feature, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_feature_usage_user_created
  ON public.feature_usage_events (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.feature_usage_events ENABLE ROW LEVEL SECURITY;
