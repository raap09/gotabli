
-- 1. Add soft delete columns to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS deleted_at timestamp with time zone DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS deleted_by uuid DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS deletion_reason text DEFAULT NULL;

-- 2. Create onboarding_reminders table to track sent reminder emails
CREATE TABLE public.onboarding_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  reminder_step integer NOT NULL, -- 1=day1, 2=day3, 3=day7
  sent_at timestamp with time zone NOT NULL DEFAULT now(),
  email_sent_to text NOT NULL,
  onboarding_stage text NOT NULL DEFAULT 'no_restaurant', -- no_restaurant, no_approval, no_reservation
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, reminder_step)
);

-- 3. Enable RLS
ALTER TABLE public.onboarding_reminders ENABLE ROW LEVEL SECURITY;

-- 4. RLS: only superadmins can view/manage
CREATE POLICY "Superadmins can manage onboarding reminders"
  ON public.onboarding_reminders
  FOR ALL
  USING (public.is_superadmin());

-- 5. Create index for efficient lookups
CREATE INDEX idx_onboarding_reminders_user ON public.onboarding_reminders(user_id);
CREATE INDEX idx_profiles_deleted_at ON public.profiles(deleted_at) WHERE deleted_at IS NOT NULL;
