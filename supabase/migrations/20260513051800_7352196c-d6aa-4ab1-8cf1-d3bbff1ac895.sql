CREATE OR REPLACE FUNCTION public.trigger_daily_briefing()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_secret      text;
  v_project_url text := 'https://qetvmsdziaznkslxkivk.supabase.co';
BEGIN
  SELECT decrypted_secret INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'briefing_cron_secret';

  IF v_secret IS NULL THEN
    RAISE WARNING 'briefing_cron_secret não encontrado no vault. Job abortado.';
    RETURN;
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

REVOKE EXECUTE ON FUNCTION public.trigger_daily_briefing() FROM PUBLIC, anon, authenticated;