-- Allow superadmins to view all communication logs (including onboarding with null restaurant_id)
CREATE POLICY "Superadmins can view all communication logs"
ON public.communication_logs
FOR SELECT
USING (is_superadmin());
