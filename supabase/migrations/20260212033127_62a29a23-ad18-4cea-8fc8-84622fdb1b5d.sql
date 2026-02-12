
-- Fix overly permissive RLS: replace with service-role-only insert/update/delete
-- The "Service role manages scheduled reminders" policy was too permissive
DROP POLICY IF EXISTS "Service role manages scheduled reminders" ON public.scheduled_reminders;

-- Only service role (edge functions) can insert/update/delete - no anon/authenticated access needed
-- Service role bypasses RLS anyway, so we just need the SELECT policy for admins
