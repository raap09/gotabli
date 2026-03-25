
DROP POLICY "Anyone can insert experience bookings" ON public.experience_bookings;
CREATE POLICY "Anyone can insert experience bookings"
  ON public.experience_bookings FOR INSERT
  WITH CHECK (guest_name IS NOT NULL AND guest_name <> '' AND experience_id IS NOT NULL);
