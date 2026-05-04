-- Add public_token to waitlist_entries for anonymous status tracking
ALTER TABLE public.waitlist_entries
  ADD COLUMN IF NOT EXISTS public_token UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS waitlist_entries_public_token_idx
  ON public.waitlist_entries (public_token);

-- ────────────────────────────────────────────────────────────────────────────
-- RPC: get_waitlist_status_by_token
--
-- Returns the status of a single waitlist entry identified by its public
-- token without exposing other entries. SECURITY DEFINER bypasses RLS so
-- the anon role can call this function safely.
-- ────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_waitlist_status_by_token(
  _public_token UUID
)
RETURNS TABLE (
  entry_id                   UUID,
  status                     TEXT,
  people_count               INT,
  preferred_environment_name TEXT,
  joined_at                  TIMESTAMPTZ,
  called_at                  TIMESTAMPTZ,
  position                   BIGINT,
  estimated_wait_minutes     BIGINT,
  restaurant_name            TEXT,
  restaurant_slug            TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _entry RECORD;
  _pos   BIGINT;
BEGIN
  SELECT
    we.id,
    we.status,
    we.people_count,
    we.preferred_environment_id,
    we.joined_at,
    we.called_at,
    we.restaurant_id
  INTO _entry
  FROM public.waitlist_entries we
  WHERE we.public_token = _public_token;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Position = number of 'waiting' entries in the same restaurant that
  -- joined before this entry. For non-waiting statuses this will be 0
  -- (all earlier entries have already been processed or left).
  SELECT COUNT(*)
  INTO _pos
  FROM public.waitlist_entries w2
  WHERE w2.restaurant_id = _entry.restaurant_id
    AND w2.status        = 'waiting'
    AND w2.joined_at     < _entry.joined_at;

  RETURN QUERY
  SELECT
    _entry.id                  AS entry_id,
    _entry.status::TEXT        AS status,
    _entry.people_count        AS people_count,
    env.name                   AS preferred_environment_name,
    _entry.joined_at           AS joined_at,
    _entry.called_at           AS called_at,
    _pos                       AS position,
    (_pos * 15)::BIGINT        AS estimated_wait_minutes,
    r.name::TEXT               AS restaurant_name,
    r.slug::TEXT               AS restaurant_slug
  FROM public.restaurants r
  LEFT JOIN public.environments env
         ON env.id = _entry.preferred_environment_id
  WHERE r.id = _entry.restaurant_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_waitlist_status_by_token(UUID)
  TO anon, authenticated;

-- ────────────────────────────────────────────────────────────────────────────
-- Verification queries (run after applying migration):
--
-- 1. Token inexistente → 0 rows
--    SELECT * FROM get_waitlist_status_by_token(
--      '00000000-0000-0000-0000-000000000000'
--    );
--
-- 2. Token de entrada 'seated' → position = 0
--    SELECT position, status FROM get_waitlist_status_by_token(
--      (SELECT public_token FROM waitlist_entries WHERE status = 'seated' LIMIT 1)
--    );
--
-- 3. Token de entrada 'waiting' → position correta
--    WITH sample AS (
--      SELECT we.public_token, we.restaurant_id, we.joined_at
--      FROM waitlist_entries we
--      WHERE we.status = 'waiting'
--      ORDER BY we.joined_at DESC
--      LIMIT 1
--    )
--    SELECT
--      fn.position,
--      (SELECT COUNT(*) FROM waitlist_entries w2
--       WHERE w2.restaurant_id = s.restaurant_id
--         AND w2.status = 'waiting'
--         AND w2.joined_at < s.joined_at) AS expected_position
--    FROM sample s,
--    LATERAL get_waitlist_status_by_token(s.public_token) fn;
--    -- position and expected_position must match
-- ────────────────────────────────────────────────────────────────────────────
