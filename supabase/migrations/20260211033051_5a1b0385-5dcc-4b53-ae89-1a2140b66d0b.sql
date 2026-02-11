CREATE OR REPLACE FUNCTION public.get_restaurant_reservation_counts()
RETURNS TABLE(restaurant_id uuid, reservation_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT r.restaurant_id, COUNT(*) as reservation_count
  FROM public.reservations r
  GROUP BY r.restaurant_id;
$$;