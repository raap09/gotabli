CREATE OR REPLACE FUNCTION public.get_waitlist_status_by_token(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry waitlist_entries%ROWTYPE;
  v_restaurant_name text;
  v_environment_name text;
  v_position int;
  v_avg_wait_minutes int;
  v_ahead int;
BEGIN
  SELECT * INTO v_entry FROM waitlist_entries WHERE public_token = p_token;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT name INTO v_restaurant_name FROM restaurants WHERE id = v_entry.restaurant_id;

  IF v_entry.preferred_environment_id IS NOT NULL THEN
    SELECT name INTO v_environment_name FROM environments WHERE id = v_entry.preferred_environment_id;
  END IF;

  IF v_entry.status = 'waiting' THEN
    SELECT count(*) + 1 INTO v_position
    FROM waitlist_entries
    WHERE restaurant_id = v_entry.restaurant_id
      AND status = 'waiting'
      AND joined_at < v_entry.joined_at;
    v_ahead := v_position - 1;
  ELSE
    v_position := NULL;
    v_ahead := 0;
  END IF;

  v_avg_wait_minutes := GREATEST(v_ahead * 15, 0);

  RETURN jsonb_build_object(
    'status', v_entry.status,
    'position', v_position,
    'estimated_wait_minutes', v_avg_wait_minutes,
    'people_count', v_entry.people_count,
    'guest_name', v_entry.guest_name,
    'joined_at', v_entry.joined_at,
    'called_at', v_entry.called_at,
    'seated_at', v_entry.seated_at,
    'cancelled_at', v_entry.cancelled_at,
    'restaurant_name', v_restaurant_name,
    'environment_name', v_environment_name
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_waitlist_status_by_token(uuid) TO anon, authenticated;