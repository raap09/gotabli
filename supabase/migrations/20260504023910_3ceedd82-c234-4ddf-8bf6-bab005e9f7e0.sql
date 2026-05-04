-- 1) Update status check to allow 'left'
ALTER TABLE public.waitlist_entries DROP CONSTRAINT IF EXISTS waitlist_entries_status_check;
ALTER TABLE public.waitlist_entries
  ADD CONSTRAINT waitlist_entries_status_check
  CHECK (status = ANY (ARRAY['waiting','called','seated','cancelled','no_show','left']));

-- 2) Add left_at column
ALTER TABLE public.waitlist_entries
  ADD COLUMN IF NOT EXISTS left_at timestamptz NULL;

-- 3) RPC leave_waitlist_by_token
CREATE OR REPLACE FUNCTION public.leave_waitlist_by_token(p_token uuid)
RETURNS TABLE(success boolean, message text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _entry RECORD;
BEGIN
  SELECT id, restaurant_id, status
    INTO _entry
    FROM public.waitlist_entries
    WHERE public_token = p_token
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Entrada não encontrada.'::text;
    RETURN;
  END IF;

  IF _entry.status <> 'waiting' THEN
    RETURN QUERY SELECT false, 'Não é possível sair da fila neste estado.'::text;
    RETURN;
  END IF;

  UPDATE public.waitlist_entries
     SET status = 'left',
         left_at = now()
   WHERE id = _entry.id;

  INSERT INTO public.communication_logs (
    restaurant_id, waitlist_entry_id, event_type, channel, status, recipient
  ) VALUES (
    _entry.restaurant_id, _entry.id, 'waitlist_left', 'system', 'sent', 'self'
  );

  RETURN QUERY SELECT true, 'Você saiu da fila.'::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.leave_waitlist_by_token(uuid) TO anon, authenticated;