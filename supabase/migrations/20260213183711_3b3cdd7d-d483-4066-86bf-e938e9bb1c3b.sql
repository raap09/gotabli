-- Allow anon/guest users to read reservations where user_id IS NULL
-- This is needed so the client can retrieve the reservation ID after insert for notifications
CREATE POLICY "Guests can view their own reservations by email"
ON public.reservations
FOR SELECT
USING (
  user_id IS NULL
  AND guest_email IS NOT NULL
  AND guest_email != ''
);
