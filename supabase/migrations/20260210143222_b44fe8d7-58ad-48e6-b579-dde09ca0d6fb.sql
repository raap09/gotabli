
-- Drop the overly permissive INSERT policy
DROP POLICY "Service role can insert communication logs" ON public.communication_logs;
-- The service role bypasses RLS, so no INSERT policy is needed for edge functions.
-- Only SELECT is needed for restaurant owners (already exists).
