
CREATE OR REPLACE FUNCTION public.get_slot_occupancy(
  _restaurant_id uuid,
  _date          date
) RETURNS TABLE(
  time_slot                text,
  slot_start_minutes       int,
  slot_end_minutes         int,
  people_count             int,
  preferred_environment_id uuid,
  table_id                 uuid
) AS $$
DECLARE
  _duration int;
BEGIN
  SELECT table_duration_minutes INTO _duration
  FROM restaurants WHERE id = _restaurant_id;

  _duration := COALESCE(_duration, 90);

  RETURN QUERY
  SELECT
    r.time_slot,
    ( split_part(r.time_slot,':',1)::int * 60
    + split_part(r.time_slot,':',2)::int
    ) AS slot_start_minutes,
    ( split_part(r.time_slot,':',1)::int * 60
    + split_part(r.time_slot,':',2)::int
    + _duration
    ) AS slot_end_minutes,
    r.people_count,
    r.preferred_environment_id,
    r.table_id
  FROM reservations r
  WHERE r.restaurant_id = _restaurant_id
    AND r.date = _date
    AND r.status IN ('pending', 'confirmed', 'checked_in');
END;
$$ LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public;
