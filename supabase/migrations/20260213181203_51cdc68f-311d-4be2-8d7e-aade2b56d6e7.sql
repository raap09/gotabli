-- Drop the restrictive authenticated policy and replace with a broader one
DROP POLICY IF EXISTS "Authenticated users can create reservations" ON public.reservations;

CREATE POLICY "Authenticated users can create reservations"
ON public.reservations
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  OR user_id IS NULL
  OR public.is_restaurant_owner(restaurant_id)
  OR public.is_superadmin()
);