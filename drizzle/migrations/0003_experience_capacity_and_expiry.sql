DROP POLICY IF EXISTS "Anyone can insert experience bookings" ON public.experience_bookings;

ALTER TABLE public.experience_bookings DROP CONSTRAINT IF EXISTS experience_bookings_status_check;
ALTER TABLE public.experience_bookings ADD CONSTRAINT experience_bookings_status_check
  CHECK (status = ANY (ARRAY['pending','paid','refunded','cancelled','expired']));

CREATE OR REPLACE FUNCTION public.get_experience_booked_count(_experience_id uuid, _date date)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(b.people_count), 0)::int
  FROM public.experience_bookings b
  JOIN public.reservations r ON r.id = b.reservation_id
  WHERE b.experience_id = _experience_id
    AND r.date = _date
    AND r.status IN ('pending','confirmed','checked_in')
    AND (b.status = 'paid' OR (b.status = 'pending' AND b.created_at > now() - interval '35 minutes'));
$$;

REVOKE EXECUTE ON FUNCTION public.get_experience_booked_count(uuid, date) FROM public;
GRANT EXECUTE ON FUNCTION public.get_experience_booked_count(uuid, date) TO anon, authenticated, service_role;