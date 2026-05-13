-- Daily briefing config table
CREATE TABLE public.daily_briefing_config (
  id                    uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id         uuid        NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  enabled               boolean     NOT NULL DEFAULT false,
  send_time             time        NOT NULL DEFAULT '08:00:00',
  timezone              text        NOT NULL DEFAULT 'America/Sao_Paulo',
  channels              text[]      NOT NULL DEFAULT '{email}',
  large_group_threshold int         NOT NULL DEFAULT 6,
  last_sent_date        date,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT daily_briefing_config_restaurant_id_key UNIQUE (restaurant_id),
  CONSTRAINT channels_valid CHECK (channels <@ ARRAY['email','whatsapp']::text[]),
  CONSTRAINT large_group_threshold_positive CHECK (large_group_threshold >= 1),
  CONSTRAINT channels_not_empty CHECK (array_length(channels, 1) >= 1)
);

-- updated_at trigger (reuse existing function)
CREATE TRIGGER trg_daily_briefing_config_updated_at
BEFORE UPDATE ON public.daily_briefing_config
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RLS
ALTER TABLE public.daily_briefing_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "owner_manage_briefing_config"
ON public.daily_briefing_config
FOR ALL
TO authenticated
USING (public.is_admin_of_restaurant(restaurant_id))
WITH CHECK (public.is_admin_of_restaurant(restaurant_id));

CREATE POLICY "service_role_full_access_briefing"
ON public.daily_briefing_config
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Cron dispatcher function
CREATE OR REPLACE FUNCTION public.trigger_daily_briefing()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_secret      text;
  v_project_url text;
BEGIN
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'briefing_cron_secret';

  IF v_secret IS NULL THEN
    RAISE WARNING 'briefing_cron_secret não encontrado no vault. Job abortado.';
    RETURN;
  END IF;

  v_project_url := current_setting('app.supabase_url', true);

  IF v_project_url IS NULL THEN
    RAISE EXCEPTION 'app.supabase_url não configurado';
  END IF;

  PERFORM net.http_post(
    url     := v_project_url || '/functions/v1/daily-briefing-dispatcher',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'X-Cron-Secret', v_secret
    ),
    body    := '{}'::jsonb
  );
END;
$$;