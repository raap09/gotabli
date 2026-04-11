
CREATE OR REPLACE FUNCTION public.get_auth_email()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM auth.users WHERE id = auth.uid()
$$;

DROP POLICY IF EXISTS "Users can view reservations by guest_email" ON public.reservations;
DROP POLICY IF EXISTS "Users can update reservations by guest_email" ON public.reservations;

CREATE POLICY "Users can view reservations by guest_email"
ON public.reservations FOR SELECT TO authenticated
USING (guest_email = public.get_auth_email());

CREATE POLICY "Users can update reservations by guest_email"
ON public.reservations FOR UPDATE TO authenticated
USING (guest_email = public.get_auth_email());
