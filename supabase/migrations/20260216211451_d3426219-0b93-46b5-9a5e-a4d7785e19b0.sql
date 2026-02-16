
-- Add mode column to notification_channels (informativo or interativo)
ALTER TABLE public.notification_channels 
ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'informativo'
CHECK (mode IN ('informativo', 'interativo'));

-- Add confirmation tracking columns to scheduled_reminders
ALTER TABLE public.scheduled_reminders
ADD COLUMN IF NOT EXISTS confirmation_token uuid DEFAULT gen_random_uuid(),
ADD COLUMN IF NOT EXISTS response text CHECK (response IN ('confirmed', 'cancelled')),
ADD COLUMN IF NOT EXISTS responded_at timestamptz,
ADD COLUMN IF NOT EXISTS response_channel text;

-- Index for token lookup
CREATE UNIQUE INDEX IF NOT EXISTS idx_scheduled_reminders_confirmation_token 
ON public.scheduled_reminders (confirmation_token) WHERE confirmation_token IS NOT NULL;
