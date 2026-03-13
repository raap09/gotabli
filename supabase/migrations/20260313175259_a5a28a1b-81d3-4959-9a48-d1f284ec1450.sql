
ALTER TABLE public.abrasel_leads ADD COLUMN email text;
ALTER TABLE public.abrasel_leads ALTER COLUMN city SET DEFAULT '';
ALTER TABLE public.abrasel_leads ALTER COLUMN city DROP NOT NULL;
