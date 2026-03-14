
-- Tabela de referência para origens de lead (parametrizável)
CREATE TABLE public.lead_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- RLS
ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active lead sources"
  ON public.lead_sources FOR SELECT
  USING (is_active = true);

CREATE POLICY "Superadmins can manage lead sources"
  ON public.lead_sources FOR ALL
  USING (is_superadmin());

-- Valores iniciais
INSERT INTO public.lead_sources (slug, name, description, sort_order) VALUES
  ('organic', 'Orgânico', 'Cadastro direto na plataforma', 1),
  ('abrasel', 'Abrasel', 'Via landing page parceria Abrasel', 2),
  ('referral', 'Indicação', 'Indicado por outro restaurante ou usuário', 3),
  ('ads', 'Anúncios', 'Via campanhas de anúncios pagos', 4);

-- Coluna na tabela de restaurantes
ALTER TABLE public.restaurants ADD COLUMN lead_source_id uuid REFERENCES public.lead_sources(id) DEFAULT NULL;
