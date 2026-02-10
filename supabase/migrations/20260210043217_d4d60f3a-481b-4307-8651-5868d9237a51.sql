
-- Trigger function: upsert customer when reservation status changes to confirmed, checked_in, or no_show
CREATE OR REPLACE FUNCTION public.sync_customer_from_reservation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _customer_id uuid;
  _phone text;
  _name text;
  _email text;
BEGIN
  -- Only act on relevant status transitions
  IF NEW.status NOT IN ('confirmed', 'checked_in', 'no_show') THEN
    RETURN NEW;
  END IF;

  -- Skip if no meaningful identifier
  _phone := NULLIF(TRIM(NEW.guest_phone), '');
  _name := TRIM(NEW.guest_name);
  
  IF _phone IS NULL AND NEW.user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Try to get email from profile if user is logged in
  IF NEW.user_id IS NOT NULL THEN
    SELECT email INTO _email FROM public.profiles WHERE id = NEW.user_id;
  END IF;

  -- Upsert customer by (restaurant_id, phone) when phone exists
  IF _phone IS NOT NULL THEN
    INSERT INTO public.customers (restaurant_id, name, phone, email, total_reservations, total_no_shows, last_visit)
    VALUES (
      NEW.restaurant_id,
      _name,
      _phone,
      _email,
      CASE WHEN NEW.status IN ('confirmed', 'checked_in') THEN 1 ELSE 0 END,
      CASE WHEN NEW.status = 'no_show' THEN 1 ELSE 0 END,
      CASE WHEN NEW.status = 'checked_in' THEN now() ELSE NULL END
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
      updated_at = now();
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

-- Create unique index for upsert to work (partial unique on phone where phone is not null)
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_restaurant_phone 
ON public.customers (restaurant_id, phone) 
WHERE phone IS NOT NULL;

-- Create trigger on reservations
CREATE TRIGGER trg_sync_customer
AFTER INSERT OR UPDATE OF status ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.sync_customer_from_reservation();
