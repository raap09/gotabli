
ALTER TABLE public.communication_logs
  ADD COLUMN IF NOT EXISTS waitlist_entry_id uuid NULL
    REFERENCES public.waitlist_entries(id) ON DELETE CASCADE;

ALTER TABLE public.communication_logs
  DROP CONSTRAINT IF EXISTS communication_logs_event_type_check;
ALTER TABLE public.communication_logs
  ADD CONSTRAINT communication_logs_event_type_check
  CHECK (event_type = ANY (ARRAY[
    'confirmation','cancellation','reminder','reminder_1','reminder_2',
    'new_reservation_admin','cancellation_admin','modification',
    'onboarding_step_1','onboarding_step_2','onboarding_step_3',
    'waitlist_called'
  ]));

ALTER TABLE public.communication_logs
  DROP CONSTRAINT IF EXISTS communication_logs_channel_check;
ALTER TABLE public.communication_logs
  ADD CONSTRAINT communication_logs_channel_check
  CHECK (channel = ANY (ARRAY['email','whatsapp','sms','in_app']));

CREATE INDEX IF NOT EXISTS idx_communication_logs_waitlist_entry
  ON public.communication_logs(restaurant_id, waitlist_entry_id)
  WHERE waitlist_entry_id IS NOT NULL;

DROP POLICY IF EXISTS "Service role can insert communication logs" ON public.communication_logs;
CREATE POLICY "Service role can insert communication logs"
  ON public.communication_logs FOR INSERT
  WITH CHECK (auth.role() = 'service_role');

DROP POLICY IF EXISTS "Restaurant owners can insert communication logs" ON public.communication_logs;
CREATE POLICY "Restaurant owners can insert communication logs"
  ON public.communication_logs FOR INSERT
  WITH CHECK (is_admin_of_restaurant(restaurant_id));
