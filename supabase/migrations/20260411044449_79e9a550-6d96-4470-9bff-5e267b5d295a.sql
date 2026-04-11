CREATE OR REPLACE FUNCTION sync_restaurant_capacity()
RETURNS trigger AS $$
DECLARE
  _rid  uuid;
  _mode text;
  _cap  integer;
BEGIN
  FOR _rid IN (
    SELECT DISTINCT restaurant_id FROM environments
    UNION
    SELECT DISTINCT restaurant_id FROM tables
  )
  LOOP
    SELECT COALESCE(config->>'operating_mode', 'establishment') INTO _mode
    FROM establishment_config
    WHERE establishment_id = _rid;

    IF _mode = 'environments' THEN
      SELECT COALESCE(SUM(max_capacity), 0) INTO _cap
      FROM environments
      WHERE restaurant_id = _rid AND is_active = true;
      UPDATE restaurants SET max_capacity_per_slot = _cap WHERE id = _rid;

    ELSIF _mode = 'tables' THEN
      SELECT COALESCE(SUM(capacity), 0) INTO _cap
      FROM tables
      WHERE restaurant_id = _rid AND is_available = true;
      UPDATE restaurants SET max_capacity_per_slot = _cap WHERE id = _rid;
    END IF;
  END LOOP;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trg_sync_env_cap
  AFTER INSERT OR UPDATE OR DELETE ON environments
  FOR EACH STATEMENT EXECUTE FUNCTION sync_restaurant_capacity();

CREATE TRIGGER trg_sync_table_cap
  AFTER INSERT OR UPDATE OR DELETE ON tables
  FOR EACH STATEMENT EXECUTE FUNCTION sync_restaurant_capacity();