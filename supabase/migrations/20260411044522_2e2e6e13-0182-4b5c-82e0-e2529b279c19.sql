CREATE OR REPLACE FUNCTION create_reservation_safe(
  _restaurant_id    uuid,
  _date             date,
  _time_slot        text,
  _people_count     int,
  _guest_name       text,
  _guest_phone      text,
  _guest_email      text,
  _notes            text,
  _preferred_env_id uuid,
  _table_id         uuid,
  _user_id          uuid,
  _source           text
) RETURNS jsonb AS $$
DECLARE
  _mode         text;
  _duration     int;
  _occupied     int;
  _cap          int;
  _slot_start   int;
  _slot_end     int;
  _new_id       uuid;
  _new_status   text;
BEGIN
  -- Lock restaurant row to serialize concurrent reservations
  SELECT table_duration_minutes
  INTO _duration
  FROM restaurants
  WHERE id = _restaurant_id
  FOR UPDATE;

  IF _duration IS NULL THEN
    RETURN jsonb_build_object(
      'error',   'CONFIG_ERROR',
      'message', 'Restaurante não encontrado.'
    );
  END IF;

  -- Read operating mode with explicit fallback
  SELECT COALESCE(config->>'operating_mode', 'establishment') INTO _mode
  FROM establishment_config
  WHERE establishment_id = _restaurant_id;

  _mode := COALESCE(_mode, 'establishment');

  -- Slot window in minutes since midnight
  _slot_start := split_part(_time_slot, ':', 1)::int * 60
               + split_part(_time_slot, ':', 2)::int;
  _slot_end   := _slot_start + _duration;

  -- ── MODO ESTABLISHMENT ──
  IF _mode = 'establishment' THEN

    SELECT max_capacity_per_slot INTO _cap
    FROM restaurants WHERE id = _restaurant_id;

    IF _cap IS NULL THEN
      RETURN jsonb_build_object(
        'error',   'CONFIG_ERROR',
        'message', 'Capacidade global não configurada. Acesse as configurações do restaurante antes de aceitar reservas.'
      );
    END IF;

    SELECT COALESCE(SUM(people_count), 0) INTO _occupied
    FROM reservations
    WHERE restaurant_id = _restaurant_id
      AND date = _date
      AND status IN ('pending', 'confirmed', 'checked_in')
      AND (split_part(time_slot,':',1)::int * 60 + split_part(time_slot,':',2)::int) < _slot_end
      AND (split_part(time_slot,':',1)::int * 60 + split_part(time_slot,':',2)::int + _duration) > _slot_start;

    IF _occupied + _people_count > _cap THEN
      RETURN jsonb_build_object(
        'error',   'NO_AVAILABILITY',
        'message', format(
          'Capacidade total do restaurante esgotada neste horário (%s/%s pessoas).',
          _occupied, _cap
        )
      );
    END IF;

  -- ── MODO ENVIRONMENTS ──
  ELSIF _mode = 'environments' THEN

    IF _preferred_env_id IS NOT NULL THEN
      SELECT max_capacity INTO _cap
      FROM environments WHERE id = _preferred_env_id;

      SELECT COALESCE(SUM(people_count), 0) INTO _occupied
      FROM reservations
      WHERE restaurant_id = _restaurant_id
        AND date = _date
        AND preferred_environment_id = _preferred_env_id
        AND status IN ('pending', 'confirmed', 'checked_in')
        AND (split_part(time_slot,':',1)::int * 60 + split_part(time_slot,':',2)::int) < _slot_end
        AND (split_part(time_slot,':',1)::int * 60 + split_part(time_slot,':',2)::int + _duration) > _slot_start;

      IF _occupied + _people_count > _cap THEN
        RETURN jsonb_build_object(
          'error',   'NO_AVAILABILITY',
          'message', format(
            'O ambiente está lotado neste horário (%s/%s pessoas). Outros ambientes podem ter disponibilidade.',
            _occupied, _cap
          )
        );
      END IF;

    ELSE
      -- Auto-assign: best fit (smallest environment with space)
      SELECT e.id INTO _preferred_env_id
      FROM environments e
      WHERE e.restaurant_id = _restaurant_id
        AND e.is_active = true
        AND e.max_capacity - COALESCE((
          SELECT SUM(r.people_count)
          FROM reservations r
          WHERE r.restaurant_id = _restaurant_id
            AND r.date = _date
            AND r.preferred_environment_id = e.id
            AND r.status IN ('pending', 'confirmed', 'checked_in')
            AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int) < _slot_end
            AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int + _duration) > _slot_start
        ), 0) >= _people_count
      ORDER BY e.max_capacity ASC
      LIMIT 1;

      IF _preferred_env_id IS NULL THEN
        RETURN jsonb_build_object(
          'error',   'NO_AVAILABILITY',
          'message', 'Todos os ambientes estão lotados neste horário.'
        );
      END IF;
    END IF;

  -- ── MODO TABLES ──
  ELSIF _mode = 'tables' THEN

    IF _table_id IS NULL THEN
      SELECT id INTO _table_id
      FROM tables t
      WHERE t.restaurant_id = _restaurant_id
        AND t.is_available = true
        AND t.capacity >= _people_count
        AND (_preferred_env_id IS NULL OR t.environment_id = _preferred_env_id)
        AND NOT EXISTS (
          SELECT 1 FROM reservations r
          WHERE r.table_id = t.id
            AND r.date = _date
            AND r.status IN ('pending', 'confirmed', 'checked_in')
            AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int) < _slot_end
            AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int + _duration) > _slot_start
        )
      ORDER BY t.capacity ASC
      LIMIT 1;

      IF _table_id IS NULL THEN
        RETURN jsonb_build_object(
          'error',   'NO_AVAILABILITY',
          'message', format(
            'Nenhuma mesa disponível comporta um grupo de %s pessoas neste horário.',
            _people_count
          )
        );
      END IF;
    END IF;

  END IF;

  -- ── INSERT ──
  INSERT INTO reservations (
    restaurant_id, date, time_slot, people_count,
    guest_name, guest_phone, guest_email, notes,
    preferred_environment_id, table_id, user_id, source
  ) VALUES (
    _restaurant_id, _date, _time_slot, _people_count,
    _guest_name, _guest_phone, _guest_email, _notes,
    _preferred_env_id, _table_id, _user_id, _source::reservation_source
  )
  RETURNING id, status INTO _new_id, _new_status;

  RETURN jsonb_build_object(
    'id',             _new_id,
    'status',         _new_status,
    'environment_id', _preferred_env_id,
    'table_id',       _table_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;