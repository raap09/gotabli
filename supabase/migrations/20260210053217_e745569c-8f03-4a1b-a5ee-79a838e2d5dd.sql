
-- Add slug column
ALTER TABLE public.restaurants ADD COLUMN IF NOT EXISTS slug text;

-- Create unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurants_slug ON public.restaurants (slug) WHERE slug IS NOT NULL;
