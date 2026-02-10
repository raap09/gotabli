-- Drop the overly restrictive anon SELECT policy that blocks insert...returning
DROP POLICY IF EXISTS "Anyone can view reservation by id for confirmation" ON public.reservations;
