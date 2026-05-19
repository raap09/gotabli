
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
  v_anon_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJIUzI1NiIsInJlZiI6InFldHZtc2R6aWF6bmtzbHhraXZrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0Mjk1MzksImV4cCI6MjA4NjAwNTUzOX0.Q_Pc_pymaslUCTw9RlTrDT1dfZnLRWNRz4CvXuvDLkk';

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
