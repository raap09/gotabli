ALTER TABLE public.blocked_slots
  ADD COLUMN IF NOT EXISTS environment_id uuid NULL
  REFERENCES public.environments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_blocked_slots_restaurant_date_env
  ON public.blocked_slots (restaurant_id, date, environment_id);