-- Function to claim orphan reservations when a guest authenticates via magic link
-- Matches by phone number (primary) or email
CREATE OR REPLACE FUNCTION public.claim_guest_reservations(_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _phone text;
  _email text;
  _claimed integer;
BEGIN
  -- Get user's phone and email from profile
  SELECT phone, email INTO _phone, _email
  FROM public.profiles
  WHERE id = _user_id;

  -- Claim reservations that match by phone or email and have no user_id
  UPDATE public.reservations
  SET user_id = _user_id
  WHERE user_id IS NULL
    AND (
      (_phone IS NOT NULL AND _phone != '' AND guest_phone != '' AND
       REPLACE(guest_phone, ' ', '') ILIKE '%' || RIGHT(REPLACE(_phone, ' ', ''), 8) || '%')
      OR
      (_email IS NOT NULL AND _email != '' AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.email = _email
      ) AND guest_name IS NOT NULL)
    );

  GET DIAGNOSTICS _claimed = ROW_COUNT;
  RETURN _claimed;
END;
$$;
