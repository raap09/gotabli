-- Menu Digital MVP
CREATE TABLE public.digital_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subtitle text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  cover_image_url text,
  pdf_url text,
  is_active boolean NOT NULL DEFAULT false,
  show_prices boolean NOT NULL DEFAULT true,
  enable_preorder boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id)
);

CREATE TABLE public.digital_menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id uuid NOT NULL REFERENCES public.digital_menus(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.digital_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.digital_menu_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price_cents integer,
  image_url text,
  badge text NOT NULL DEFAULT '',
  pairing_suggestion text NOT NULL DEFAULT '',
  upsell_text text NOT NULL DEFAULT '',
  is_featured boolean NOT NULL DEFAULT false,
  is_best_seller boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.digital_menu_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_id uuid NOT NULL REFERENCES public.digital_menus(id) ON DELETE CASCADE,
  item_id uuid REFERENCES public.digital_menu_items(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  event_source text NOT NULL DEFAULT 'public_link',
  reservation_id uuid REFERENCES public.reservations(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.digital_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_menu_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active digital menus of approved restaurants"
ON public.digital_menus
FOR SELECT
USING (
  is_active = true
  AND EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = digital_menus.restaurant_id
      AND r.status = 'approved'
  )
);

CREATE POLICY "Restaurant admins can manage own digital menus"
ON public.digital_menus
FOR ALL
USING (public.is_admin_of_restaurant(restaurant_id))
WITH CHECK (public.is_admin_of_restaurant(restaurant_id));

CREATE POLICY "Public can view active digital menu categories"
ON public.digital_menu_categories
FOR SELECT
USING (
  is_active = true
  AND EXISTS (
    SELECT 1
    FROM public.digital_menus dm
    JOIN public.restaurants r ON r.id = dm.restaurant_id
    WHERE dm.id = digital_menu_categories.menu_id
      AND dm.is_active = true
      AND r.status = 'approved'
  )
);

CREATE POLICY "Restaurant admins can manage own digital menu categories"
ON public.digital_menu_categories
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.digital_menus dm
    WHERE dm.id = digital_menu_categories.menu_id
      AND public.is_admin_of_restaurant(dm.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.digital_menus dm
    WHERE dm.id = digital_menu_categories.menu_id
      AND public.is_admin_of_restaurant(dm.restaurant_id)
  )
);

CREATE POLICY "Public can view active digital menu items"
ON public.digital_menu_items
FOR SELECT
USING (
  is_active = true
  AND EXISTS (
    SELECT 1
    FROM public.digital_menu_categories c
    JOIN public.digital_menus dm ON dm.id = c.menu_id
    JOIN public.restaurants r ON r.id = dm.restaurant_id
    WHERE c.id = digital_menu_items.category_id
      AND c.is_active = true
      AND dm.is_active = true
      AND r.status = 'approved'
  )
);

CREATE POLICY "Restaurant admins can manage own digital menu items"
ON public.digital_menu_items
FOR ALL
USING (
  EXISTS (
    SELECT 1
    FROM public.digital_menu_categories c
    JOIN public.digital_menus dm ON dm.id = c.menu_id
    WHERE c.id = digital_menu_items.category_id
      AND public.is_admin_of_restaurant(dm.restaurant_id)
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.digital_menu_categories c
    JOIN public.digital_menus dm ON dm.id = c.menu_id
    WHERE c.id = digital_menu_items.category_id
      AND public.is_admin_of_restaurant(dm.restaurant_id)
  )
);

CREATE POLICY "Restaurant admins can view own digital menu analytics"
ON public.digital_menu_analytics
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.digital_menus dm
    WHERE dm.id = digital_menu_analytics.menu_id
      AND public.is_admin_of_restaurant(dm.restaurant_id)
  )
);

CREATE POLICY "Anyone can insert digital menu analytics"
ON public.digital_menu_analytics
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.digital_menus dm
    JOIN public.restaurants r ON r.id = dm.restaurant_id
    WHERE dm.id = digital_menu_analytics.menu_id
      AND dm.is_active = true
      AND r.status = 'approved'
  )
);

CREATE INDEX idx_digital_menus_restaurant_id ON public.digital_menus(restaurant_id);
CREATE INDEX idx_digital_menu_categories_menu_id_sort ON public.digital_menu_categories(menu_id, sort_order);
CREATE INDEX idx_digital_menu_items_category_id_sort ON public.digital_menu_items(category_id, sort_order);
CREATE INDEX idx_digital_menu_analytics_menu_id_event_type ON public.digital_menu_analytics(menu_id, event_type);

CREATE OR REPLACE FUNCTION public.ensure_digital_menu_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  restaurant_name text;
  base_slug text;
  final_slug text;
  counter integer := 0;
BEGIN
  IF NEW.slug IS NOT NULL AND btrim(NEW.slug) <> '' THEN
    NEW.slug := lower(regexp_replace(NEW.slug, '[^a-zA-Z0-9-]', '-', 'g'));
    RETURN NEW;
  END IF;

  SELECT name INTO restaurant_name
  FROM public.restaurants
  WHERE id = NEW.restaurant_id;

  base_slug := lower(regexp_replace(coalesce(restaurant_name, 'menu-digital'), '[^a-zA-Z0-9\s-]', '', 'g'));
  base_slug := regexp_replace(base_slug, '\s+', '-', 'g');
  base_slug := trim(both '-' from base_slug) || '-menu';
  final_slug := base_slug;

  WHILE EXISTS (
    SELECT 1 FROM public.digital_menus dm
    WHERE dm.slug = final_slug AND dm.id <> NEW.id
  ) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;

  NEW.slug := final_slug;
  RETURN NEW;
END;
$$;

CREATE TRIGGER ensure_digital_menu_slug_trigger
BEFORE INSERT OR UPDATE ON public.digital_menus
FOR EACH ROW
EXECUTE FUNCTION public.ensure_digital_menu_slug();

CREATE TRIGGER update_digital_menus_updated_at
BEFORE UPDATE ON public.digital_menus
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_digital_menu_categories_updated_at
BEFORE UPDATE ON public.digital_menu_categories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_digital_menu_items_updated_at
BEFORE UPDATE ON public.digital_menu_items
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.addon_definitions (name, slug, description, price_cents, trial_days, is_available, is_coming_soon, icon, sort_order)
VALUES ('Menu Digital', 'digital-menu', 'Cardápio digital com menu estruturado, PDF, link público e QR code.', 7900, 7, true, false, 'QrCode', 50)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  price_cents = EXCLUDED.price_cents,
  trial_days = EXCLUDED.trial_days,
  is_available = EXCLUDED.is_available,
  is_coming_soon = EXCLUDED.is_coming_soon,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();