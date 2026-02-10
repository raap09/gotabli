
-- Table for per-restaurant, per-event channel configuration
CREATE TABLE public.notification_channels (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('confirmation', 'cancellation', 'reminder')),
  email_enabled boolean NOT NULL DEFAULT true,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  reminder_hours integer NOT NULL DEFAULT 24,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, event_type)
);

ALTER TABLE public.notification_channels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can manage notification channels"
  ON public.notification_channels FOR ALL
  USING (is_admin_of_restaurant(restaurant_id));

CREATE TRIGGER update_notification_channels_updated_at
  BEFORE UPDATE ON public.notification_channels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed default rows for existing restaurants
INSERT INTO public.notification_channels (restaurant_id, event_type, email_enabled, whatsapp_enabled)
SELECT r.id, evt.event_type, true, false
FROM public.restaurants r
CROSS JOIN (VALUES ('confirmation'), ('cancellation'), ('reminder')) AS evt(event_type)
ON CONFLICT DO NOTHING;

-- Communication log table
CREATE TABLE public.communication_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('confirmation', 'cancellation', 'reminder')),
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  recipient text NOT NULL,
  status text NOT NULL CHECK (status IN ('sent', 'failed')),
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.communication_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can view communication logs"
  ON public.communication_logs FOR SELECT
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Service role can insert communication logs"
  ON public.communication_logs FOR INSERT
  WITH CHECK (true);

-- Index for quick lookups
CREATE INDEX idx_communication_logs_reservation ON public.communication_logs(reservation_id);
CREATE INDEX idx_communication_logs_restaurant ON public.communication_logs(restaurant_id, created_at DESC);
