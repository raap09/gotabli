CREATE TABLE public.abrasel_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  restaurant_name text NOT NULL,
  whatsapp text NOT NULL,
  city text NOT NULL,
  plan_variant text NOT NULL DEFAULT 'default',
  status text NOT NULL DEFAULT 'new',
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.abrasel_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anon can insert leads" ON public.abrasel_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Superadmins can manage all leads" ON public.abrasel_leads
  FOR ALL TO authenticated
  USING (public.is_superadmin());
