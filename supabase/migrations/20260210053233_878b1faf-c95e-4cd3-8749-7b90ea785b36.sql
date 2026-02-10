
-- Update trigger function without unaccent
CREATE OR REPLACE FUNCTION public.generate_restaurant_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  base_slug text;
  final_slug text;
  counter integer := 0;
BEGIN
  IF NEW.slug IS NOT NULL AND NEW.slug != '' THEN
    RETURN NEW;
  END IF;

  base_slug := lower(regexp_replace(
    regexp_replace(NEW.name, '[^a-zA-Z0-9\s-]', '', 'g'),
    '\s+', '-', 'g'
  ));
  base_slug := trim(both '-' from base_slug);
  IF base_slug = '' THEN base_slug := 'restaurante'; END IF;
  
  final_slug := base_slug;
  
  WHILE EXISTS (SELECT 1 FROM public.restaurants WHERE slug = final_slug AND id != NEW.id) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  
  NEW.slug := final_slug;
  RETURN NEW;
END;
$$;

-- Drop existing trigger if any and recreate
DROP TRIGGER IF EXISTS set_restaurant_slug ON public.restaurants;
CREATE TRIGGER set_restaurant_slug
BEFORE INSERT OR UPDATE OF name ON public.restaurants
FOR EACH ROW
EXECUTE FUNCTION public.generate_restaurant_slug();

-- Generate slugs for existing restaurants without unaccent
DO $$
DECLARE
  r RECORD;
  base_slug text;
  final_slug text;
  counter integer;
BEGIN
  FOR r IN SELECT id, name FROM public.restaurants WHERE slug IS NULL LOOP
    base_slug := lower(regexp_replace(
      regexp_replace(r.name, '[^a-zA-Z0-9\s-]', '', 'g'),
      '\s+', '-', 'g'
    ));
    base_slug := trim(both '-' from base_slug);
    IF base_slug = '' THEN base_slug := 'restaurante'; END IF;
    final_slug := base_slug;
    counter := 0;
    
    WHILE EXISTS (SELECT 1 FROM public.restaurants WHERE slug = final_slug AND id != r.id) LOOP
      counter := counter + 1;
      final_slug := base_slug || '-' || counter;
    END LOOP;
    
    UPDATE public.restaurants SET slug = final_slug WHERE id = r.id;
  END LOOP;
END;
$$;
