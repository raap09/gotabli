
-- Drop all existing restrictive SELECT policies on restaurants
DROP POLICY IF EXISTS "Anyone can view approved restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Owners can view own restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Superadmins can view all restaurants" ON public.restaurants;

-- Recreate as PERMISSIVE (default) so ANY match grants access
CREATE POLICY "Anyone can view approved restaurants"
ON public.restaurants FOR SELECT
USING (status = 'approved'::restaurant_status);

CREATE POLICY "Owners can view own restaurants"
ON public.restaurants FOR SELECT
USING (owner_user_id = auth.uid());

CREATE POLICY "Superadmins can view all restaurants"
ON public.restaurants FOR SELECT
USING (is_superadmin());
