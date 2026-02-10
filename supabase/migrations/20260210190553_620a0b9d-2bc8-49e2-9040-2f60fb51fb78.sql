
-- 1. Add auto_confirm_reservations column to restaurants
ALTER TABLE public.restaurants
ADD COLUMN auto_confirm_reservations boolean NOT NULL DEFAULT false;

-- 2. Create trigger function to notify restaurant owner on new reservation
CREATE OR REPLACE FUNCTION public.notify_owner_new_reservation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _owner_id uuid;
  _restaurant_name text;
  _guest_name text;
  _date text;
  _time text;
  _people int;
BEGIN
  -- Only on INSERT
  SELECT owner_user_id, name INTO _owner_id, _restaurant_name
  FROM public.restaurants WHERE id = NEW.restaurant_id;

  IF _owner_id IS NULL THEN
    RETURN NEW;
  END IF;

  _guest_name := NEW.guest_name;
  _date := NEW.date::text;
  _time := NEW.time_slot;
  _people := NEW.people_count;

  -- Check if notification already exists for this reservation to avoid duplicates
  IF NOT EXISTS (
    SELECT 1 FROM public.notifications 
    WHERE user_id = _owner_id 
      AND type = 'new_reservation' 
      AND message LIKE '%' || NEW.id::text || '%'
  ) THEN
    INSERT INTO public.notifications (user_id, type, title, message)
    VALUES (
      _owner_id,
      'new_reservation',
      'Nova reserva recebida',
      _guest_name || ' reservou para ' || _date || ' às ' || _time || ' (' || _people || 'p). #' || NEW.id::text
    );
  END IF;

  RETURN NEW;
END;
$$;

-- 3. Create the trigger
CREATE TRIGGER on_new_reservation_notify_owner
AFTER INSERT ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION public.notify_owner_new_reservation();
