-- جلسات سحب مكالمات/تسجيلات بوابة 010hotline عبر OTP.
-- الوصول: service_role فقط داخل Edge Function «hotline-pull». لا سياسات لـ anon/authenticated.
-- التراجع: DROP TABLE IF EXISTS public.hotline_pull_sessions;

CREATE TABLE IF NOT EXISTS public.hotline_pull_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  portal_user_id text,
  portal_cookies text,
  status text NOT NULL DEFAULT 'pending_otp'
    CHECK (status IN ('pending_otp', 'running', 'completed', 'failed', 'expired')),
  attempts integer NOT NULL DEFAULT 0,
  from_date date,
  to_date date,
  progress_message text,
  result_summary jsonb,
  error_message text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hotline_pull_sessions_user_created_idx
  ON public.hotline_pull_sessions (user_id, created_at DESC);

ALTER TABLE public.hotline_pull_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.hotline_pull_sessions FROM anon, authenticated;
GRANT ALL ON public.hotline_pull_sessions TO service_role;

COMMENT ON TABLE public.hotline_pull_sessions IS
  'جلسات سحب CDR/تسجيلات الخط الساخن. الكوكيز مؤقتة وتُمسح بعد السحب. لا تُخزَّن أكواد OTP.';
