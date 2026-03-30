-- Allow anyone to view pending restaurants (read-only, limited info visible via public slug access)
CREATE POLICY "Anyone can view pending restaurants" ON public.restaurants
  FOR SELECT TO public
  USING (status = 'pending'::restaurant_status);