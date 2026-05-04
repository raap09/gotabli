-- v2: recreate get_waitlist_status_by_token with TABLE return type.
-- The previous version may have returned jsonb; CREATE OR REPLACE cannot
-- change the return type, so we drop first.
DROP FUNCTION IF EXISTS public.get_waitlist_status_by_token(uuid);

-- No-ops if already applied by the v1 migration.
ALTER TABLE public.waitlist_entries
  ADD COLUMN IF NOT EXISTS public_token UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS waitlist_entries_public_token_idx
  ON public.waitlist_entries (public_token);

-- ────────────────────────────────────────────────────────────────────────────
-- RPC: get_waitlist_status_by_token (v2)
-- Adds guest_name, seated_at, cancelled_at so the frontend can distinguish
-- all terminal states without a second query.
-- ────────────────────────────────────────────────────────────────────────────
CREATE FUNCTION public.get_waitlist_status_by_token(
  _public_token UUID
)
RETURNS TABLE (
  entry_id                   UUID,
  guest_name                 TEXT,
  status                     TEXT,
  people_count               INT,
  preferred_environment_name TEXT,
  joined_at                  TIMESTAMPTZ,
  called_at                  TIMESTAMPTZ,
  seated_at                  TIMESTAMPTZ,
  cancelled_at               TIMESTAMPTZ,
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
    we.guest_name,
    we.status,
    we.people_count,
    we.preferred_environment_id,
    we.joined_at,
    we.called_at,
    we.seated_at,
    we.cancelled_at,
    we.restaurant_id
  INTO _entry
  FROM public.waitlist_entries we
  WHERE we.public_token = _public_token;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Position = number of 'waiting' entries that joined before this one.
  -- Resolves to 0 for non-waiting statuses (all prior entries processed).
  SELECT COUNT(*)
  INTO _pos
  FROM public.waitlist_entries w2
  WHERE w2.restaurant_id = _entry.restaurant_id
    AND w2.status        = 'waiting'
    AND w2.joined_at     < _entry.joined_at;

  RETURN QUERY
  SELECT
    _entry.id                  AS entry_id,
    _entry.guest_name::TEXT    AS guest_name,
    _entry.status::TEXT        AS status,
    _entry.people_count        AS people_count,
    env.name                   AS preferred_environment_name,
    _entry.joined_at           AS joined_at,
    _entry.called_at           AS called_at,
    _entry.seated_at           AS seated_at,
    _entry.cancelled_at        AS cancelled_at,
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
