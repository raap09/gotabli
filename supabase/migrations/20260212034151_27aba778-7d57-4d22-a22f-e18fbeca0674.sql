
-- Create reservation audit logs table
CREATE TABLE public.reservation_audit_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id uuid NOT NULL REFERENCES public.reservations(id) ON DELETE CASCADE,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  changed_by uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('edit', 'cancel')),
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.reservation_audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can view audit logs"
  ON public.reservation_audit_logs
  FOR SELECT
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Restaurant owners can create audit logs"
  ON public.reservation_audit_logs
  FOR INSERT
  WITH CHECK (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can view all audit logs"
  ON public.reservation_audit_logs
  FOR SELECT
  USING (is_superadmin());

-- Add event_type 'modification' to communication_logs and notification_channels constraints
-- First drop existing constraints and re-add with new values
ALTER TABLE public.communication_logs DROP CONSTRAINT IF EXISTS communication_logs_event_type_check;
ALTER TABLE public.communication_logs ADD CONSTRAINT communication_logs_event_type_check 
  CHECK (event_type IN ('confirmation', 'cancellation', 'reminder', 'reminder_1', 'reminder_2', 'new_reservation_admin', 'cancellation_admin', 'modification'));

ALTER TABLE public.notification_channels DROP CONSTRAINT IF EXISTS notification_channels_event_type_check;
ALTER TABLE public.notification_channels ADD CONSTRAINT notification_channels_event_type_check 
  CHECK (event_type IN ('confirmation', 'cancellation', 'reminder', 'reminder_1', 'reminder_2', 'new_reservation_admin', 'cancellation_admin', 'modification'));

CREATE INDEX idx_audit_logs_reservation ON public.reservation_audit_logs(reservation_id);
CREATE INDEX idx_audit_logs_restaurant ON public.reservation_audit_logs(restaurant_id);
