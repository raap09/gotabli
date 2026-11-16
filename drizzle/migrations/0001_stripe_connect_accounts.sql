CREATE TABLE public.restaurant_payment_accounts (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants(id) ON DELETE CASCADE,
  stripe_account_id text NOT NULL UNIQUE,
  charges_enabled boolean NOT NULL DEFAULT false,
  details_submitted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.restaurant_payment_accounts TO authenticated;
GRANT ALL ON public.restaurant_payment_accounts TO service_role;
ALTER TABLE public.restaurant_payment_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners view payment account" ON public.restaurant_payment_accounts FOR SELECT TO authenticated USING (public.is_admin_of_restaurant(restaurant_id));
CREATE TRIGGER update_restaurant_payment_accounts_updated_at BEFORE UPDATE ON public.restaurant_payment_accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
ALTER TABLE public.experience_bookings ADD COLUMN stripe_account_id text, ADD COLUMN refunded_amount_cents integer NOT NULL DEFAULT 0;