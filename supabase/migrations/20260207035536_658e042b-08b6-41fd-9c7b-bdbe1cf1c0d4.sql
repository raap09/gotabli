
-- Allow restaurant owners to insert reservations manually (without user_id)
CREATE POLICY "Restaurant owners can create manual reservations"
ON public.reservations
FOR INSERT
TO authenticated
WITH CHECK (is_restaurant_owner(restaurant_id));
