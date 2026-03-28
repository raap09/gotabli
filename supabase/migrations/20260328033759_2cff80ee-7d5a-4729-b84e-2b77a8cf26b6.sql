CREATE TABLE public.establishment_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_completed boolean NOT NULL DEFAULT false,
  last_updated_by text NOT NULL DEFAULT 'agent',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (establishment_id)
);

ALTER TABLE public.establishment_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view own config"
  ON public.establishment_config FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = establishment_config.establishment_id
      AND r.owner_user_id = auth.uid()
  ));

CREATE POLICY "Superadmins can manage all configs"
  ON public.establishment_config FOR ALL
  USING (is_superadmin());