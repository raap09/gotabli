
-- Add founder flag to restaurants
ALTER TABLE public.restaurants ADD COLUMN is_founder boolean NOT NULL DEFAULT false;
ALTER TABLE public.restaurants ADD COLUMN founder_marked_at timestamptz;
ALTER TABLE public.restaurants ADD COLUMN founder_marked_by uuid;

-- Subscription status enum
CREATE TYPE public.subscription_status AS ENUM ('trial', 'active', 'expired', 'cancelled');

-- Subscriptions table
CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  status subscription_status NOT NULL DEFAULT 'trial',
  trial_start date NOT NULL DEFAULT CURRENT_DATE,
  trial_end date NOT NULL DEFAULT (CURRENT_DATE + 14),
  current_period_start date,
  current_period_end date,
  base_price_cents integer NOT NULL DEFAULT 19700,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  UNIQUE(restaurant_id)
);

ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can view own subscription"
  ON public.subscriptions FOR SELECT
  USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Superadmins can manage all subscriptions"
  ON public.subscriptions FOR ALL
  USING (is_superadmin());

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add-on definitions (managed by superadmin)
CREATE TABLE public.addon_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  price_cents integer NOT NULL DEFAULT 0,
  trial_days integer NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  is_coming_soon boolean NOT NULL DEFAULT false,
  icon text NOT NULL DEFAULT 'Sparkles',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.addon_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view available addons"
  ON public.addon_definitions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmins can manage addon definitions"
  ON public.addon_definitions FOR ALL
  USING (is_superadmin());

CREATE TRIGGER update_addon_definitions_updated_at
  BEFORE UPDATE ON public.addon_definitions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Restaurant add-ons (which add-ons a restaurant has)
CREATE TYPE public.addon_status AS ENUM ('trial', 'active', 'cancelled');

CREATE TABLE public.restaurant_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  addon_id uuid NOT NULL REFERENCES public.addon_definitions(id) ON DELETE CASCADE,
  status addon_status NOT NULL DEFAULT 'trial',
  trial_start date,
  trial_end date,
  activated_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  current_period_end date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(restaurant_id, addon_id)
);

ALTER TABLE public.restaurant_addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can view own addons"
  ON public.restaurant_addons FOR SELECT
  USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Restaurant owners can manage own addons"
  ON public.restaurant_addons FOR INSERT
  WITH CHECK (is_restaurant_owner(restaurant_id));

CREATE POLICY "Restaurant owners can update own addons"
  ON public.restaurant_addons FOR UPDATE
  USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Superadmins can manage all restaurant addons"
  ON public.restaurant_addons FOR ALL
  USING (is_superadmin());

CREATE TRIGGER update_restaurant_addons_updated_at
  BEFORE UPDATE ON public.restaurant_addons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Billing history
CREATE TABLE public.billing_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  amount_cents integer NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'paid',
  billing_date date NOT NULL DEFAULT CURRENT_DATE,
  period_start date,
  period_end date,
  breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Restaurant owners can view own billing"
  ON public.billing_history FOR SELECT
  USING (is_restaurant_owner(restaurant_id));

CREATE POLICY "Superadmins can manage all billing"
  ON public.billing_history FOR ALL
  USING (is_superadmin());

-- Auto-create subscription when restaurant is approved
CREATE OR REPLACE FUNCTION public.auto_create_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'approved' AND (OLD.status IS NULL OR OLD.status != 'approved') THEN
    INSERT INTO public.subscriptions (restaurant_id)
    VALUES (NEW.id)
    ON CONFLICT (restaurant_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_auto_create_subscription
  AFTER UPDATE ON public.restaurants
  FOR EACH ROW EXECUTE FUNCTION auto_create_subscription();
