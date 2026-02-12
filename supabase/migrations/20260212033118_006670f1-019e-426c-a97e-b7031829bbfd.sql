
-- 1. Drop old constraints first
ALTER TABLE public.notification_channels DROP CONSTRAINT IF EXISTS notification_channels_event_type_check;
ALTER TABLE public.communication_logs DROP CONSTRAINT IF EXISTS communication_logs_event_type_check;

-- 2. Migrate data
UPDATE public.notification_channels SET event_type = 'reminder_1' WHERE event_type = 'reminder';
UPDATE public.communication_logs SET event_type = 'reminder_1' WHERE event_type = 'reminder';

-- 3. Add new constraints
ALTER TABLE public.notification_channels ADD CONSTRAINT notification_channels_event_type_check
  CHECK (event_type IN ('confirmation', 'cancellation', 'reminder_1', 'reminder_2', 'new_reservation_admin', 'cancellation_admin'));

ALTER TABLE public.communication_logs ADD CONSTRAINT communication_logs_event_type_check
  CHECK (event_type IN ('confirmation', 'cancellation', 'reminder_1', 'reminder_2', 'new_reservation_admin', 'cancellation_admin'));

-- 4. Create scheduled_reminders table
CREATE TABLE public.scheduled_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id),
  reminder_type text NOT NULL CHECK (reminder_type IN ('reminder_1', 'reminder_2')),
  scheduled_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled', 'skipped')),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reservation_id, reminder_type)
);

ALTER TABLE public.scheduled_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view scheduled reminders for their restaurants"
  ON public.scheduled_reminders FOR SELECT
  USING (public.is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Service role manages scheduled reminders"
  ON public.scheduled_reminders FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE INDEX idx_scheduled_reminders_pending ON public.scheduled_reminders (status, scheduled_at)
  WHERE status = 'pending';

-- 5. Trigger to auto-cancel reminders on reservation cancellation
CREATE OR REPLACE FUNCTION public.cancel_reminders_on_reservation_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.status IN ('cancelled', 'no_show') AND (OLD.status IS NULL OR OLD.status NOT IN ('cancelled', 'no_show')) THEN
    UPDATE public.scheduled_reminders SET status = 'cancelled'
    WHERE reservation_id = NEW.id AND status = 'pending';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cancel_reminders_on_status_change
  AFTER UPDATE OF status ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.cancel_reminders_on_reservation_change();

-- 6. Function to schedule reminders on reservation insert/update
CREATE OR REPLACE FUNCTION public.schedule_reservation_reminders()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _r1 RECORD;
  _r2 RECORD;
  _reservation_datetime timestamptz;
BEGIN
  IF NEW.status NOT IN ('confirmed', 'pending') THEN RETURN NEW; END IF;
  _reservation_datetime := (NEW.date || ' ' || NEW.time_slot)::timestamp AT TIME ZONE 'America/Sao_Paulo';

  SELECT * INTO _r1 FROM public.notification_channels
    WHERE restaurant_id = NEW.restaurant_id AND event_type = 'reminder_1'
      AND (email_enabled = true OR whatsapp_enabled = true);
  IF FOUND THEN
    INSERT INTO public.scheduled_reminders (reservation_id, restaurant_id, reminder_type, scheduled_at)
    VALUES (NEW.id, NEW.restaurant_id, 'reminder_1', _reservation_datetime - (_r1.reminder_hours * interval '1 hour'))
    ON CONFLICT (reservation_id, reminder_type) DO UPDATE SET scheduled_at = EXCLUDED.scheduled_at, status = 'pending';
  END IF;

  SELECT * INTO _r2 FROM public.notification_channels
    WHERE restaurant_id = NEW.restaurant_id AND event_type = 'reminder_2'
      AND (email_enabled = true OR whatsapp_enabled = true);
  IF FOUND THEN
    INSERT INTO public.scheduled_reminders (reservation_id, restaurant_id, reminder_type, scheduled_at)
    VALUES (NEW.id, NEW.restaurant_id, 'reminder_2', _reservation_datetime - (_r2.reminder_hours * interval '1 hour'))
    ON CONFLICT (reservation_id, reminder_type) DO UPDATE SET scheduled_at = EXCLUDED.scheduled_at, status = 'pending';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_schedule_reminders_on_reservation
  AFTER INSERT OR UPDATE OF status, date, time_slot ON public.reservations
  FOR EACH ROW EXECUTE FUNCTION public.schedule_reservation_reminders();
