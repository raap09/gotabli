CREATE OR REPLACE FUNCTION public.enqueue_lead_notification()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _to constant text := 'romulo@gotabli.com';
  _token text;
  _created text;
  _digits text;
  _wa text;
  _subject text;
  _html text;
  _text text;
BEGIN
  BEGIN
    SELECT token INTO _token FROM public.email_unsubscribe_tokens WHERE email = _to;
    IF _token IS NULL THEN
      INSERT INTO public.email_unsubscribe_tokens (token, email)
      VALUES (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), _to)
      ON CONFLICT (email) DO NOTHING;
      SELECT token INTO _token FROM public.email_unsubscribe_tokens WHERE email = _to;
    END IF;

    _created := to_char(NEW.created_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');
    _digits := regexp_replace(coalesce(NEW.whatsapp, ''), '\D', '', 'g');
    IF length(_digits) IN (10, 11) THEN _digits := '55' || _digits; END IF;
    _wa := 'https://wa.me/' || _digits;
    _subject := 'Novo lead GoTabli: ' || coalesce(NEW.restaurant_name, '') || ' (' || coalesce(NEW.source, '') || ')';

    _html := '<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">'
      || '<h2 style="margin:0 0 12px">Novo lead GoTabli</h2>'
      || '<p><strong>Nome:</strong> ' || html_escape(NEW.name) || '</p>'
      || '<p><strong>Restaurante:</strong> ' || html_escape(NEW.restaurant_name) || '</p>'
      || '<p><strong>WhatsApp:</strong> <a href="' || html_escape(_wa) || '">' || html_escape(NEW.whatsapp) || '</a></p>'
      || '<p><strong>E-mail:</strong> ' || html_escape(NEW.email) || '</p>'
      || '<p><strong>Origem:</strong> ' || html_escape(NEW.source) || '</p>'
      || '<p><strong>Plano:</strong> ' || html_escape(NEW.plan_variant) || '</p>'
      || '<p><strong>Recebido em:</strong> ' || html_escape(_created) || ' (Brasília)</p>'
      || '</div>';

    _text := 'Novo lead GoTabli' || E'\n\n'
      || 'Nome: ' || coalesce(NEW.name, '') || E'\n'
      || 'Restaurante: ' || coalesce(NEW.restaurant_name, '') || E'\n'
      || 'WhatsApp: ' || coalesce(NEW.whatsapp, '') || ' (' || _wa || ')' || E'\n'
      || 'E-mail: ' || coalesce(NEW.email, '') || E'\n'
      || 'Origem: ' || coalesce(NEW.source, '') || E'\n'
      || 'Plano: ' || coalesce(NEW.plan_variant, '') || E'\n'
      || 'Recebido em: ' || _created || ' (Brasília)';

    PERFORM public.enqueue_email('transactional_emails', jsonb_build_object(
      'message_id', gen_random_uuid()::text,
      'idempotency_key', 'lead-' || NEW.id::text,
      'to', _to,
      'from', 'GoTabli <noreply@notify.gotabli.com>',
      'sender_domain', 'notify.gotabli.com',
      'subject', _subject,
      'html', _html,
      'text', _text,
      'purpose', 'transactional',
      'label', 'lead_notification',
      'unsubscribe_token', _token,
      'queued_at', now()
    ));
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'enqueue_lead_notification failed for lead %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$$;