
-- 1. Create onboarding_sessions table
CREATE TABLE IF NOT EXISTS public.onboarding_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  config_draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  current_step integer NOT NULL DEFAULT 1,
  tools_called text[] NOT NULL DEFAULT '{}'::text[],
  status text NOT NULL DEFAULT 'in_progress',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.onboarding_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can access own onboarding sessions"
  ON public.onboarding_sessions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.restaurants r
      WHERE r.id = onboarding_sessions.establishment_id
        AND r.owner_user_id = auth.uid()
    )
  );

-- 2. Create config_change_log table
CREATE TABLE IF NOT EXISTS public.config_change_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.onboarding_sessions(id) ON DELETE SET NULL,
  field_path text NOT NULL,
  value_before jsonb,
  value_after jsonb NOT NULL,
  source text NOT NULL DEFAULT 'agent',
  applied_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.config_change_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view config change logs"
  ON public.config_change_log
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.restaurants r
      WHERE r.id = config_change_log.establishment_id
        AND r.owner_user_id = auth.uid()
    )
  );

-- 3. Create log_config_change RPC function
CREATE OR REPLACE FUNCTION public.log_config_change(
  p_establishment_id uuid,
  p_session_id uuid,
  p_field_path text,
  p_value_before jsonb,
  p_value_after jsonb,
  p_source text DEFAULT 'agent'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.config_change_log (
    establishment_id, session_id, field_path,
    value_before, value_after, source
  ) VALUES (
    p_establishment_id, p_session_id, p_field_path,
    p_value_before, p_value_after, p_source
  );
END;
$$;
