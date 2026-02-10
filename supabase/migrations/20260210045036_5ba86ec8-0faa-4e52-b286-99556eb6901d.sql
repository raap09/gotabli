-- Add preferred_environment_id to customers
ALTER TABLE public.customers
ADD COLUMN preferred_environment_id uuid REFERENCES public.environments(id) ON DELETE SET NULL;

-- Replace the trigger function to also infer preferred environment
CREATE OR REPLACE FUNCTION public.sync_customer_from_reservation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _customer_id uuid;
  _phone text;
  _name text;
  _email text;
  _pref_env uuid;
BEGIN
  IF NEW.status NOT IN ('confirmed', 'checked_in', 'no_show') THEN
    RETURN NEW;
  END IF;

  _phone := NULLIF(TRIM(NEW.guest_phone), '');
  _name := TRIM(NEW.guest_name);

  IF _phone IS NULL AND NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.user_id IS NOT NULL THEN
    SELECT email INTO _email FROM public.profiles WHERE id = NEW.user_id;
  END IF;

  -- Infer preferred environment: most-used environment for this phone + restaurant
  IF _phone IS NOT NULL THEN
    SELECT preferred_environment_id INTO _pref_env
    FROM (
      SELECT r.preferred_environment_id, COUNT(*) AS cnt
      FROM public.reservations r
      WHERE r.restaurant_id = NEW.restaurant_id
        AND r.guest_phone IS NOT NULL
        AND REPLACE(r.guest_phone, ' ', '') ILIKE '%' || RIGHT(REPLACE(_phone, ' ', ''), 8) || '%'
        AND r.preferred_environment_id IS NOT NULL
        AND r.status IN ('confirmed', 'checked_in')
      GROUP BY r.preferred_environment_id
      ORDER BY cnt DESC
      LIMIT 1
    ) sub;
  END IF;

  IF _phone IS NOT NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone, email, total_reservations, total_no_shows, last_visit, preferred_environment_id)
    VALUES (
      NEW.restaurant_id,
      _name,
      _phone,
      _email,
      CASE WHEN NEW.status IN ('confirmed', 'checked_in') THEN 1 ELSE 0 END,
      CASE WHEN NEW.status = 'no_show' THEN 1 ELSE 0 END,
      CASE WHEN NEW.status = 'checked_in' THEN now() ELSE NULL END,
      _pref_env
    )
    ON CONFLICT (restaurant_id, phone) WHERE phone IS NOT NULL
    DO UPDATE SET
      name = EXCLUDED.name,
      email = COALESCE(EXCLUDED.email, customers.email),
      total_reservations = customers.total_reservations +
        CASE WHEN NEW.status IN ('confirmed', 'checked_in') AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('confirmed', 'checked_in')) THEN 1 ELSE 0 END,
      total_no_shows = customers.total_no_shows +
        CASE WHEN NEW.status = 'no_show' AND (TG_OP = 'INSERT' OR OLD.status != 'no_show') THEN 1 ELSE 0 END,
      last_visit = CASE WHEN NEW.status = 'checked_in' THEN GREATEST(customers.last_visit, now()) ELSE customers.last_visit END,
      preferred_environment_id = COALESCE(_pref_env, customers.preferred_environment_id),
      updated_at = now();
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$function$;