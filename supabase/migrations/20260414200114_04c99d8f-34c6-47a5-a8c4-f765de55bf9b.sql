-- Insert config ONLY for Hocus Pocus Station
INSERT INTO establishment_config (establishment_id, config)
VALUES ('64c81703-9b11-46f1-94a1-204b2307abd0', '{"operating_mode": "environments"}'::jsonb)
ON CONFLICT (establishment_id) DO NOTHING;

-- Trigger function to auto-create establishment_config for new restaurants
CREATE OR REPLACE FUNCTION public.create_default_establishment_config()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO establishment_config (establishment_id, config)
  VALUES (NEW.id, '{"operating_mode": "establishment"}'::jsonb)
  ON CONFLICT (establishment_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Create trigger on restaurants table
DROP TRIGGER IF EXISTS trg_create_default_establishment_config ON restaurants;
CREATE TRIGGER trg_create_default_establishment_config
  AFTER INSERT ON restaurants
  FOR EACH ROW
  EXECUTE FUNCTION create_default_establishment_config();