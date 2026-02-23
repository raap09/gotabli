-- Allow communication_logs without a restaurant (for onboarding emails from users without restaurants)
ALTER TABLE public.communication_logs ALTER COLUMN restaurant_id DROP NOT NULL;
