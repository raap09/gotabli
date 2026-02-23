-- Allow communication_logs without a reservation (for onboarding emails)
ALTER TABLE public.communication_logs ALTER COLUMN reservation_id DROP NOT NULL;
