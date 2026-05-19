
CREATE OR REPLACE FUNCTION public.trigger_daily_briefing()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_cron_secret text := 'HQfLtkK02mSIRo-T8DBUoVI27JNRuyfKCvxSx5Hp1fc';
  v_anon_key    text;
  v_project_url text := 'https://qetvmsdziaznkslxkivk.supabase.co';
BEGIN
  SELECT decrypted_secret INTO v_anon_key
    FROM vault.decrypted_secrets
    WHERE name = 'supabase_anon_key';

  IF v_anon_key IS NULL THEN
    RAISE WARNING 'supabase_anon_key não encontrado no vault. Job abortado.';
    RETURN;
  END IF;

  PERFORM net.http_post(
    url     := v_project_url || '/functions/v1/daily-briefing-dispatcher',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'apikey',        v_anon_key,
      'Authorization', 'Bearer ' || v_anon_key,
      'X-Cron-Secret', v_cron_secret
    ),
    body    := '{}'::jsonb
  );
END;
$function$;
