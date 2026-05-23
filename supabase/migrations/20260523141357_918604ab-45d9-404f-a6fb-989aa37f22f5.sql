-- Remove public access to pending restaurants (only owners and superadmins should see them)
DROP POLICY IF EXISTS "Anyone can view pending restaurants" ON public.restaurants;

-- Allow users to read their own onboarding reminders
CREATE POLICY "Users can view own onboarding reminders"
ON public.onboarding_reminders
FOR SELECT
TO authenticated
USING (user_id = auth.uid());