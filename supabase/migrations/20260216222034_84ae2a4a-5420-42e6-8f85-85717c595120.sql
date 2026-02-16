
-- 1. Add min_capacity to tables
ALTER TABLE public.tables ADD COLUMN IF NOT EXISTS min_capacity integer DEFAULT 1;

-- 2. Create waitlist_entries table
CREATE TABLE public.waitlist_entries (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  guest_name text NOT NULL,
  guest_phone text NOT NULL DEFAULT '',
  guest_email text NOT NULL DEFAULT '',
  people_count integer NOT NULL,
  preferred_environment_id uuid REFERENCES public.environments(id) ON DELETE SET NULL,
  notes text,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'called', 'seated', 'cancelled', 'no_show')),
  priority_mode text NOT NULL DEFAULT 'balanced' CHECK (priority_mode IN ('max_occupancy', 'fifo', 'balanced')),
  joined_at timestamp with time zone NOT NULL DEFAULT now(),
  called_at timestamp with time zone,
  seated_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  assigned_table_id uuid REFERENCES public.tables(id) ON DELETE SET NULL,
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  user_id uuid
);

-- 3. Create waitlist_match_logs table
CREATE TABLE public.waitlist_match_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  table_id uuid NOT NULL REFERENCES public.tables(id) ON DELETE CASCADE,
  waitlist_entry_id uuid NOT NULL REFERENCES public.waitlist_entries(id) ON DELETE CASCADE,
  score numeric NOT NULL DEFAULT 0,
  rank integer NOT NULL DEFAULT 1,
  reason text,
  was_accepted boolean,
  override_reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- 4. Add waitlist_priority_mode to restaurants
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS waitlist_priority_mode text NOT NULL DEFAULT 'balanced' CHECK (waitlist_priority_mode IN ('max_occupancy', 'fifo', 'balanced'));

-- 5. Enable RLS
ALTER TABLE public.waitlist_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist_match_logs ENABLE ROW LEVEL SECURITY;

-- 6. RLS for waitlist_entries
CREATE POLICY "Restaurant owners can manage waitlist"
  ON public.waitlist_entries FOR ALL
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can manage all waitlist"
  ON public.waitlist_entries FOR ALL
  USING (is_superadmin());

-- 7. RLS for waitlist_match_logs
CREATE POLICY "Restaurant owners can view match logs"
  ON public.waitlist_match_logs FOR ALL
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can manage all match logs"
  ON public.waitlist_match_logs FOR ALL
  USING (is_superadmin());

-- 8. Indexes
CREATE INDEX idx_waitlist_entries_restaurant_status ON public.waitlist_entries(restaurant_id, status);
CREATE INDEX idx_waitlist_entries_joined_at ON public.waitlist_entries(joined_at);
CREATE INDEX idx_waitlist_match_logs_table ON public.waitlist_match_logs(table_id);
CREATE INDEX idx_waitlist_match_logs_entry ON public.waitlist_match_logs(waitlist_entry_id);

-- 9. Function: suggest_waitlist_match
-- Returns ordered list of best candidates for a given table
CREATE OR REPLACE FUNCTION public.suggest_waitlist_match(
  _table_id uuid,
  _limit integer DEFAULT 5
)
RETURNS TABLE (
  waitlist_entry_id uuid,
  guest_name text,
  people_count integer,
  wait_minutes integer,
  score numeric,
  match_reason text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _table RECORD;
  _restaurant RECORD;
  _priority_mode text;
BEGIN
  -- Get table info
  SELECT t.id, t.capacity, t.min_capacity, t.environment_id, t.restaurant_id
    INTO _table
    FROM public.tables t
    WHERE t.id = _table_id;

  IF _table IS NULL THEN
    RETURN;
  END IF;

  -- Get restaurant priority mode
  SELECT r.waitlist_priority_mode INTO _priority_mode
    FROM public.restaurants r WHERE r.id = _table.restaurant_id;

  _priority_mode := COALESCE(_priority_mode, 'balanced');

  RETURN QUERY
  SELECT
    w.id AS waitlist_entry_id,
    w.guest_name,
    w.people_count,
    EXTRACT(EPOCH FROM (now() - w.joined_at))::integer / 60 AS wait_minutes,
    -- Score calculation
    CASE _priority_mode
      WHEN 'fifo' THEN
        -- Pure FIFO: score based on wait time only
        (EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60.0)::numeric
      WHEN 'max_occupancy' THEN
        -- Max occupancy: heavily weight capacity fit
        CASE
          WHEN w.people_count = _table.capacity THEN 1000
          WHEN w.people_count BETWEEN COALESCE(_table.min_capacity, 1) AND _table.capacity THEN
            (w.people_count::numeric / _table.capacity::numeric) * 800
          ELSE 0
        END
        + (EXTRACT(EPOCH FROM (now() - w.joined_at)) / 3600.0)::numeric * 10 -- small time bonus
      ELSE -- balanced (default)
        -- Capacity fit (0-100 points)
        CASE
          WHEN w.people_count = _table.capacity THEN 100
          WHEN w.people_count BETWEEN COALESCE(_table.min_capacity, 1) AND _table.capacity THEN
            (w.people_count::numeric / _table.capacity::numeric) * 80
          ELSE 0
        END
        -- Wait time bonus (0-100 points, capped at 60 min)
        + LEAST((EXTRACT(EPOCH FROM (now() - w.joined_at)) / 3600.0)::numeric * 100, 100)
    END AS score,
    -- Reason
    CASE
      WHEN w.people_count = _table.capacity THEN 'Encaixe perfeito'
      WHEN w.people_count BETWEEN COALESCE(_table.min_capacity, 1) AND _table.capacity THEN
        'Compatível (' || w.people_count || '/' || _table.capacity || ' lugares)'
      ELSE 'Fora da capacidade'
    END
    || CASE
      WHEN EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60 > 30 THEN ' • Espera longa'
      ELSE ''
    END AS match_reason
  FROM public.waitlist_entries w
  WHERE w.restaurant_id = _table.restaurant_id
    AND w.status = 'waiting'
    AND w.people_count <= _table.capacity
    AND w.people_count >= COALESCE(_table.min_capacity, 1)
    -- Environment match: if table has environment, prefer same environment or no preference
    AND (
      _table.environment_id IS NULL
      OR w.preferred_environment_id IS NULL
      OR w.preferred_environment_id = _table.environment_id
    )
  ORDER BY score DESC, w.joined_at ASC
  LIMIT _limit;
END;
$$;
