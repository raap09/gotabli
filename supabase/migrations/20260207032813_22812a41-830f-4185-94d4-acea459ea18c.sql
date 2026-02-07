
-- Drop all existing restrictive SELECT policies on restaurants
DROP POLICY IF EXISTS "Anyone can view approved restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Owners can view own restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Superadmins can view all restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Superadmins can update all restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Superadmins can delete restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Authenticated users can create restaurants" ON public.restaurants;
DROP POLICY IF EXISTS "Owners can update own restaurants" ON public.restaurants;

-- Recreate as PERMISSIVE policies
CREATE POLICY "Anyone can view approved restaurants"
ON public.restaurants FOR SELECT
USING (status = 'approved');

CREATE POLICY "Owners can view own restaurants"
ON public.restaurants FOR SELECT
USING (owner_user_id = auth.uid());

CREATE POLICY "Superadmins can view all restaurants"
ON public.restaurants FOR SELECT
USING (is_superadmin());

CREATE POLICY "Authenticated users can create restaurants"
ON public.restaurants FOR INSERT
TO authenticated
WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Owners can update own restaurants"
ON public.restaurants FOR UPDATE
USING (owner_user_id = auth.uid());

CREATE POLICY "Superadmins can update all restaurants"
ON public.restaurants FOR UPDATE
USING (is_superadmin());

CREATE POLICY "Superadmins can delete restaurants"
ON public.restaurants FOR DELETE
USING (is_superadmin());

-- Also fix other tables with same issue
DROP POLICY IF EXISTS "Users can view own reservations" ON public.reservations;
DROP POLICY IF EXISTS "Restaurant owners can view restaurant reservations" ON public.reservations;
DROP POLICY IF EXISTS "Superadmins can view all reservations" ON public.reservations;
DROP POLICY IF EXISTS "Authenticated users can create reservations" ON public.reservations;
DROP POLICY IF EXISTS "Users can update own reservations" ON public.reservations;
DROP POLICY IF EXISTS "Restaurant owners can update restaurant reservations" ON public.reservations;
DROP POLICY IF EXISTS "Superadmins can update all reservations" ON public.reservations;

CREATE POLICY "Users can view own reservations"
ON public.reservations FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Restaurant owners can view restaurant reservations"
ON public.reservations FOR SELECT
USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Superadmins can view all reservations"
ON public.reservations FOR SELECT
USING (is_superadmin());

CREATE POLICY "Authenticated users can create reservations"
ON public.reservations FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own reservations"
ON public.reservations FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "Restaurant owners can update restaurant reservations"
ON public.reservations FOR UPDATE
USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Superadmins can update all reservations"
ON public.reservations FOR UPDATE
USING (is_superadmin());

-- Fix profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Superadmins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
USING (id = auth.uid());

CREATE POLICY "Superadmins can view all profiles"
ON public.profiles FOR SELECT
USING (is_superadmin());

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
USING (id = auth.uid());

-- Fix user_roles policies
DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Superadmins can manage all roles" ON public.user_roles;

CREATE POLICY "Users can view own roles"
ON public.user_roles FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Superadmins can manage all roles"
ON public.user_roles FOR ALL
USING (is_superadmin());

-- Fix environments policies
DROP POLICY IF EXISTS "Public can view active environments of approved restaurants" ON public.environments;
DROP POLICY IF EXISTS "Restaurant owners can manage environments" ON public.environments;

CREATE POLICY "Public can view active environments of approved restaurants"
ON public.environments FOR SELECT
USING (is_active = true AND EXISTS (SELECT 1 FROM restaurants r WHERE r.id = environments.restaurant_id AND r.status = 'approved'));

CREATE POLICY "Restaurant owners can manage environments"
ON public.environments FOR ALL
USING (is_admin_of_restaurant(restaurant_id));

-- Fix reviews policies
DROP POLICY IF EXISTS "Anyone can view reviews of approved restaurants" ON public.reviews;
DROP POLICY IF EXISTS "Users can create reviews for own reservations" ON public.reviews;
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
DROP POLICY IF EXISTS "Superadmins can manage all reviews" ON public.reviews;

CREATE POLICY "Anyone can view reviews of approved restaurants"
ON public.reviews FOR SELECT
USING (EXISTS (SELECT 1 FROM restaurants r WHERE r.id = reviews.restaurant_id AND r.status = 'approved'));

CREATE POLICY "Users can create reviews for own reservations"
ON public.reviews FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM reservations r WHERE r.id = reviews.reservation_id AND r.user_id = auth.uid()));

CREATE POLICY "Users can update own reviews"
ON public.reviews FOR UPDATE
USING (user_id = auth.uid());

CREATE POLICY "Superadmins can manage all reviews"
ON public.reviews FOR ALL
USING (is_superadmin());

-- Fix tables policies
DROP POLICY IF EXISTS "Public can view available tables of approved restaurants" ON public.tables;
DROP POLICY IF EXISTS "Restaurant owners can manage tables" ON public.tables;

CREATE POLICY "Public can view available tables of approved restaurants"
ON public.tables FOR SELECT
USING (EXISTS (SELECT 1 FROM restaurants r WHERE r.id = tables.restaurant_id AND r.status = 'approved'));

CREATE POLICY "Restaurant owners can manage tables"
ON public.tables FOR ALL
USING (is_admin_of_restaurant(restaurant_id));

-- Fix blocked_slots and customers
DROP POLICY IF EXISTS "Restaurant owners can manage blocked slots" ON public.blocked_slots;
CREATE POLICY "Restaurant owners can manage blocked slots"
ON public.blocked_slots FOR ALL
USING (is_admin_of_restaurant(restaurant_id));

DROP POLICY IF EXISTS "Restaurant owners can manage customers" ON public.customers;
CREATE POLICY "Restaurant owners can manage customers"
ON public.customers FOR ALL
USING (is_admin_of_restaurant(restaurant_id));
