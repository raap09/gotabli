-- Allow users to SELECT reservations matching their email
CREATE POLICY "Users can view reservations by guest_email"
ON public.reservations FOR SELECT TO authenticated
USING (guest_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Allow users to UPDATE (cancel) reservations matching their email
CREATE POLICY "Users can update reservations by guest_email"
ON public.reservations FOR UPDATE TO authenticated
USING (guest_email = (SELECT email FROM auth.users WHERE id = auth.uid()));