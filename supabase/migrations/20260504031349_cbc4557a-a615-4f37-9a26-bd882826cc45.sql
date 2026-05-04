ALTER TABLE public.communication_logs DROP CONSTRAINT communication_logs_event_type_check;
ALTER TABLE public.communication_logs ADD CONSTRAINT communication_logs_event_type_check CHECK (event_type = ANY (ARRAY['confirmation','cancellation','reminder','reminder_1','reminder_2','new_reservation_admin','cancellation_admin','modification','onboarding_step_1','onboarding_step_2','onboarding_step_3','waitlist_called','waitlist_left']));

ALTER TABLE public.communication_logs DROP CONSTRAINT communication_logs_channel_check;
ALTER TABLE public.communication_logs ADD CONSTRAINT communication_logs_channel_check CHECK (channel = ANY (ARRAY['email','whatsapp','sms','in_app','system']));