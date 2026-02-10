-- Allow anonymous (guest) reservations where user_id is null
CREATE POLICY "Guests can create reservations without login"
ON public.reservations
FOR INSERT
TO anon, authenticated
WITH CHECK (user_id IS NULL AND guest_name IS NOT NULL AND guest_phone IS NOT NULL);

-- Allow guests to view their own reservations by id (for confirmation page)
CREATE POLICY "Anyone can view reservation by id for confirmation"
ON public.reservations
FOR SELECT
TO anon
USING (false);  -- We'll use edge functions for guest access later
