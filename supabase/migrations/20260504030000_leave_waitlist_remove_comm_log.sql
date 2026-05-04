-- Remove INSERT INTO communication_logs from leave_waitlist_by_token.
-- The original migration created it with a comm_log side-effect that is no
-- longer desired; CREATE OR REPLACE is safe here because the return type
-- (TABLE(success boolean, message text)) is unchanged.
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

  RETURN QUERY SELECT true, 'Você saiu da fila.'::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.leave_waitlist_by_token(uuid) TO anon, authenticated;
