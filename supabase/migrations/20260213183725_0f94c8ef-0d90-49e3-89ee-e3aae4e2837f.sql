-- Remove overly permissive SELECT policy for guests
DROP POLICY IF EXISTS "Guests can view their own reservations by email" ON public.reservations;