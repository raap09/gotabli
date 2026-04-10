CREATE OR REPLACE FUNCTION public.set_reservation_status_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _auto_confirm boolean;
  _large_group_threshold integer;
BEGIN
  -- Only act on INSERT and when status is still the default 'pending'
  IF NEW.status != 'pending' THEN
    RETURN NEW;
  END IF;

  SELECT auto_confirm_reservations, large_group_threshold
    INTO _auto_confirm, _large_group_threshold
    FROM public.restaurants
    WHERE id = NEW.restaurant_id;

  -- Large group threshold: always pending
  IF _large_group_threshold IS NOT NULL AND NEW.people_count > _large_group_threshold THEN
    NEW.status := 'pending';
    RETURN NEW;
  END IF;

  -- Auto-confirm
  IF _auto_confirm = true THEN
    NEW.status := 'confirmed';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_set_reservation_status
BEFORE INSERT ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.set_reservation_status_on_insert();