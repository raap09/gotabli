CREATE OR REPLACE FUNCTION public.claim_guest_reservations(_user_id uuid, _user_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.reservations
  SET user_id = _user_id
  WHERE user_id IS NULL
    AND guest_email = _user_email;
END;
$$;