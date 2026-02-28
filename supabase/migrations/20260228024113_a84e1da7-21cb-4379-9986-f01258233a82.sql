
-- Guarantee Policies: configuration per restaurant
CREATE TABLE public.guarantee_policies (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  is_enabled boolean NOT NULL DEFAULT false,
  
  -- Value configuration
  value_type text NOT NULL DEFAULT 'fixed_per_person' CHECK (value_type IN ('fixed_per_person', 'fixed_per_table', 'percentage', 'full_prepaid')),
  value_amount integer NOT NULL DEFAULT 0, -- in cents for fixed, basis points for percentage (e.g. 1000 = 10%)
  
  -- Cancellation policy
  free_cancellation_hours integer NOT NULL DEFAULT 24,
  
  -- Conditional application
  apply_weekends_only boolean NOT NULL DEFAULT false,
  apply_peak_hours_only boolean NOT NULL DEFAULT false,
  apply_min_group_size integer DEFAULT NULL, -- null = all sizes
  apply_specific_dates text[] DEFAULT '{}', -- ISO date strings
  apply_environments uuid[] DEFAULT '{}', -- specific environment IDs
  
  -- Legal / CDC
  policy_text text NOT NULL DEFAULT 'Valor de garantia por pessoa para assegurar sua mesa. Será devolvido ou abatido no consumo caso você compareça. Em caso de não comparecimento ou cancelamento fora do prazo, o valor será cobrado.',
  policy_version integer NOT NULL DEFAULT 1,
  
  -- Test mode
  test_mode boolean NOT NULL DEFAULT false,
  test_days integer[] DEFAULT '{}', -- 0=Sunday, 5=Friday, 6=Saturday
  
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  
  UNIQUE(restaurant_id)
);

-- Guarantee Transactions: track holds, captures, voids
CREATE TABLE public.guarantee_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id uuid NOT NULL REFERENCES public.reservations(id),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id),
  
  amount_cents integer NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'brl',
  
  -- Stripe
  stripe_payment_intent_id text,
  
  -- Status: hold, captured, voided, released
  status text NOT NULL DEFAULT 'hold' CHECK (status IN ('hold', 'captured', 'voided', 'released', 'failed')),
  
  -- Tracking
  hold_at timestamptz,
  captured_at timestamptz,
  voided_at timestamptz,
  released_at timestamptz,
  
  capture_reason text, -- 'no_show', 'late_cancellation'
  release_reason text, -- 'checked_in', 'cancelled_in_time'
  
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Guarantee Consent Logs: CDC compliance
CREATE TABLE public.guarantee_consent_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  reservation_id uuid NOT NULL REFERENCES public.reservations(id),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id),
  
  -- Consent details
  policy_version integer NOT NULL,
  policy_text_snapshot text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  user_agent text,
  
  -- Guest info
  guest_name text NOT NULL,
  guest_email text,
  guest_phone text,
  user_id uuid,
  
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.guarantee_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guarantee_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guarantee_consent_logs ENABLE ROW LEVEL SECURITY;

-- Policies for guarantee_policies
CREATE POLICY "Restaurant owners can manage guarantee policies"
  ON public.guarantee_policies FOR ALL
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Public can view enabled guarantee policies"
  ON public.guarantee_policies FOR SELECT
  USING (is_enabled = true AND EXISTS (
    SELECT 1 FROM public.restaurants r WHERE r.id = guarantee_policies.restaurant_id AND r.status = 'approved'
  ));

CREATE POLICY "Superadmins can manage all guarantee policies"
  ON public.guarantee_policies FOR ALL
  USING (is_superadmin());

-- Policies for guarantee_transactions
CREATE POLICY "Restaurant owners can view guarantee transactions"
  ON public.guarantee_transactions FOR SELECT
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Superadmins can manage all guarantee transactions"
  ON public.guarantee_transactions FOR ALL
  USING (is_superadmin());

-- Policies for guarantee_consent_logs
CREATE POLICY "Restaurant owners can view consent logs"
  ON public.guarantee_consent_logs FOR SELECT
  USING (is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Anyone can insert consent logs"
  ON public.guarantee_consent_logs FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Superadmins can manage all consent logs"
  ON public.guarantee_consent_logs FOR ALL
  USING (is_superadmin());

-- Triggers for updated_at
CREATE TRIGGER update_guarantee_policies_updated_at
  BEFORE UPDATE ON public.guarantee_policies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guarantee_transactions_updated_at
  BEFORE UPDATE ON public.guarantee_transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
