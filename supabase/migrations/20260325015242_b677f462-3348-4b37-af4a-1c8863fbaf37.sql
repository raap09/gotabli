
-- Experiences table
CREATE TABLE public.experiences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  type text NOT NULL DEFAULT 'addon' CHECK (type IN ('closed', 'addon')),
  pricing_type text NOT NULL DEFAULT 'per_person' CHECK (pricing_type IN ('per_person', 'per_reservation')),
  price_cents integer NOT NULL DEFAULT 0,
  max_participants integer,
  duration_minutes integer NOT NULL DEFAULT 120,
  cancellation_hours integer NOT NULL DEFAULT 24,
  refund_policy text NOT NULL DEFAULT 'full',
  no_show_policy text NOT NULL DEFAULT 'charge',
  is_active boolean NOT NULL DEFAULT true,
  available_days integer[] DEFAULT '{}'::integer[],
  available_time_slots text[] DEFAULT '{}'::text[],
  available_environment_ids uuid[] DEFAULT '{}'::uuid[],
  available_dates text[] DEFAULT '{}'::text[],
  min_group_size integer DEFAULT 1,
  max_group_size integer,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Experience bookings table
CREATE TABLE public.experience_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id uuid NOT NULL REFERENCES public.experiences(id) ON DELETE CASCADE,
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  people_count integer NOT NULL DEFAULT 1,
  total_amount_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'cancelled')),
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  paid_at timestamptz,
  refunded_at timestamptz,
  cancelled_at timestamptz,
  guest_name text,
  guest_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience_bookings ENABLE ROW LEVEL SECURITY;

-- RLS for experiences
CREATE POLICY "Public can view active experiences of approved restaurants"
  ON public.experiences FOR SELECT
  USING (is_active = true AND EXISTS (
    SELECT 1 FROM public.restaurants r WHERE r.id = experiences.restaurant_id AND r.status = 'approved'
  ));

CREATE POLICY "Restaurant owners can manage experiences"
  ON public.experiences FOR ALL
  USING (is_admin_of_restaurant(restaurant_id))
  WITH CHECK (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can manage all experiences"
  ON public.experiences FOR ALL
  USING (is_superadmin());

-- RLS for experience_bookings
CREATE POLICY "Restaurant owners can view experience bookings"
  ON public.experience_bookings FOR SELECT
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Anyone can insert experience bookings"
  ON public.experience_bookings FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Restaurant owners can update experience bookings"
  ON public.experience_bookings FOR UPDATE
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can manage all experience bookings"
  ON public.experience_bookings FOR ALL
  USING (is_superadmin());

-- Updated_at triggers
CREATE TRIGGER update_experiences_updated_at
  BEFORE UPDATE ON public.experiences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_experience_bookings_updated_at
  BEFORE UPDATE ON public.experience_bookings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
