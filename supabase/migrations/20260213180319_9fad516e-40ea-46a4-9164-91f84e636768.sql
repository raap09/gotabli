CREATE POLICY "Superadmins can create reservations"
ON public.reservations
FOR INSERT
TO authenticated
WITH CHECK (public.is_superadmin());