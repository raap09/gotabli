ALTER TABLE public.environments
  ADD COLUMN IF NOT EXISTS min_people integer,
  ADD COLUMN IF NOT EXISTS is_exclusive boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS exclusive_blocks_full_shift boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS exclusive_block_duration_minutes integer,
  ADD COLUMN IF NOT EXISTS booking_message text;

CREATE OR REPLACE FUNCTION public.create_reservation_safe(_restaurant_id uuid, _date date, _time_slot text, _people_count integer, _guest_name text, _guest_phone text, _guest_email text, _notes text, _preferred_env_id uuid, _table_id uuid, _user_id uuid, _source text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _mode         text;
  _duration     int;
  _occupied     int;
  _cap          int;
  _slot_start   int;
  _slot_end     int;
  _new_id       uuid;
  _new_status   text;
  _min_people   int;
  _is_excl      boolean;
  _full_shift   boolean;
  _excl_minutes int;
  _blk_start    int;
  _blk_end      int;
  _span         int;
  _od           jsonb;
  _day          jsonb;
  _o1 int; _c1 int; _o2 int; _c2 int;
BEGIN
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

  SELECT COALESCE(config->>'operating_mode', 'establishment') INTO _mode
  FROM establishment_config
  WHERE establishment_id = _restaurant_id;

  _mode := COALESCE(_mode, 'establishment');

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
      SELECT max_capacity, min_people, is_exclusive,
             exclusive_blocks_full_shift, exclusive_block_duration_minutes
        INTO _cap, _min_people, _is_excl, _full_shift, _excl_minutes
      FROM environments WHERE id = _preferred_env_id;

      IF _min_people IS NOT NULL AND _people_count < _min_people THEN
        RETURN jsonb_build_object(
          'error',   'BELOW_MINIMUM',
          'message', format('Este ambiente exige no mínimo %s pessoas.', _min_people)
        );
      END IF;

      IF COALESCE(_is_excl, false) THEN

        IF COALESCE(_full_shift, false) THEN
          SELECT operating_days INTO _od FROM restaurants WHERE id = _restaurant_id;
          _day := _od -> (
            CASE EXTRACT(DOW FROM _date)::int
              WHEN 0 THEN 'sunday' WHEN 1 THEN 'monday' WHEN 2 THEN 'tuesday'
              WHEN 3 THEN 'wednesday' WHEN 4 THEN 'thursday' WHEN 5 THEN 'friday'
              ELSE 'saturday' END
          );

          _blk_start := NULL;

          IF _day IS NOT NULL AND _day ? 'open' AND _day ? 'close' THEN
            _o1 := split_part(_day->>'open', ':', 1)::int * 60 + split_part(_day->>'open', ':', 2)::int;
            _c1 := split_part(_day->>'close', ':', 1)::int * 60 + split_part(_day->>'close', ':', 2)::int;
            IF _c1 <= _o1 THEN _c1 := _c1 + 1440; END IF;

            IF _slot_start >= _o1 AND _slot_start < _c1 THEN
              _blk_start := _o1; _blk_end := _c1;
            END IF;

            IF _blk_start IS NULL AND _day ? 'open2' AND _day ? 'close2'
               AND _day->>'open2' IS NOT NULL AND _day->>'close2' IS NOT NULL THEN
              _o2 := split_part(_day->>'open2', ':', 1)::int * 60 + split_part(_day->>'open2', ':', 2)::int;
              _c2 := split_part(_day->>'close2', ':', 1)::int * 60 + split_part(_day->>'close2', ':', 2)::int;
              IF _c2 <= _o2 THEN _c2 := _c2 + 1440; END IF;
              IF _slot_start >= _o2 AND _slot_start < _c2 THEN
                _blk_start := _o2; _blk_end := _c2;
              END IF;
            END IF;
          END IF;

          IF _blk_start IS NULL THEN
            _blk_start := 0; _blk_end := 1440;
          END IF;

          IF EXISTS (
            SELECT 1 FROM reservations r
            WHERE r.restaurant_id = _restaurant_id
              AND r.date = _date
              AND r.preferred_environment_id = _preferred_env_id
              AND r.status IN ('pending', 'confirmed', 'checked_in')
              AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int) >= _blk_start
              AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int) < _blk_end
          ) THEN
            RETURN jsonb_build_object(
              'error',   'NO_AVAILABILITY',
              'message', 'Este ambiente já está reservado neste horário.'
            );
          END IF;

        ELSE
          _span := COALESCE(_excl_minutes, _duration);

          IF EXISTS (
            SELECT 1 FROM reservations r
            WHERE r.restaurant_id = _restaurant_id
              AND r.date = _date
              AND r.preferred_environment_id = _preferred_env_id
              AND r.status IN ('pending', 'confirmed', 'checked_in')
              AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int) < _slot_start + _span
              AND (split_part(r.time_slot,':',1)::int * 60 + split_part(r.time_slot,':',2)::int + _span) > _slot_start
          ) THEN
            RETURN jsonb_build_object(
              'error',   'NO_AVAILABILITY',
              'message', 'Este ambiente já está reservado neste horário.'
            );
          END IF;
        END IF;

      ELSE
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
      END IF;

    ELSE
      SELECT e.id INTO _preferred_env_id
      FROM environments e
      WHERE e.restaurant_id = _restaurant_id
        AND e.is_active = true
        AND e.is_exclusive = false
        AND (e.min_people IS NULL OR _people_count >= e.min_people)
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
$function$;

CREATE OR REPLACE FUNCTION public.suggest_waitlist_match_by_environment(_environment_id uuid, _limit integer DEFAULT 5)
 RETURNS TABLE(waitlist_entry_id uuid, guest_name text, people_count integer, wait_minutes numeric, score numeric, match_reason text, prefers_this_environment boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _restaurant_id uuid;
  _max_capacity  integer;
  _committed     integer;
  _remaining     integer;
  _priority_mode text;
BEGIN
  SELECT e.restaurant_id, e.max_capacity
    INTO _restaurant_id, _max_capacity
    FROM public.environments e
    WHERE e.id = _environment_id
      AND e.is_active = true
      AND e.is_exclusive = false;

  IF _restaurant_id IS NULL THEN
    RETURN;
  END IF;

  SELECT COALESCE(r.waitlist_priority_mode, 'balanced')
    INTO _priority_mode
    FROM public.restaurants r
    WHERE r.id = _restaurant_id;

  _priority_mode := COALESCE(_priority_mode, 'balanced');

  SELECT COALESCE(SUM(w.people_count), 0)
    INTO _committed
    FROM public.waitlist_entries w
    WHERE w.restaurant_id = _restaurant_id
      AND w.preferred_environment_id = _environment_id
      AND w.status = 'waiting';

  _remaining := GREATEST(_max_capacity - _committed, 0);

  RETURN QUERY
  SELECT
    w.id AS waitlist_entry_id,
    w.guest_name,
    w.people_count,
    (EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60.0)::numeric AS wait_minutes,
    CASE _priority_mode
      WHEN 'fifo' THEN
        (EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60.0)::numeric
        + CASE WHEN w.preferred_environment_id = _environment_id THEN 1 ELSE 0 END

      WHEN 'max_occupancy' THEN
        CASE
          WHEN _remaining > 0 AND w.people_count = _remaining THEN 1000
          WHEN _remaining > 0 AND w.people_count <= _remaining THEN
            (w.people_count::numeric / _remaining::numeric) * 800
          WHEN w.people_count <= _max_capacity THEN
            (w.people_count::numeric / _max_capacity::numeric) * 200
          ELSE 0
        END
        + CASE WHEN w.preferred_environment_id = _environment_id THEN 500 ELSE 0 END
        + LEAST((EXTRACT(EPOCH FROM (now() - w.joined_at)) / 3600.0)::numeric * 5, 20)

      ELSE
        CASE
          WHEN _remaining > 0 AND w.people_count = _remaining THEN 100
          WHEN _remaining > 0 AND w.people_count <= _remaining THEN
            (w.people_count::numeric / _remaining::numeric) * 80
          WHEN w.people_count <= _max_capacity THEN
            (w.people_count::numeric / _max_capacity::numeric) * 40
          ELSE 0
        END
        + CASE WHEN w.preferred_environment_id = _environment_id THEN 500 ELSE 0 END
        + LEAST((EXTRACT(EPOCH FROM (now() - w.joined_at)) / 3600.0)::numeric * 100, 100)
    END AS score,
    (
      CASE
        WHEN w.preferred_environment_id = _environment_id THEN 'Pediu este ambiente'
        WHEN _remaining > 0 AND w.people_count = _remaining THEN 'Encaixe ideal de capacidade'
        WHEN _remaining > 0 AND w.people_count <= _remaining THEN 'Cabe no espaço restante'
        WHEN w.people_count <= _max_capacity THEN 'Compatível com o ambiente'
        ELSE 'Fora da capacidade'
      END
      || CASE
        WHEN EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60 > 30 THEN ' • Espera mais longa'
        ELSE ''
      END
    ) AS match_reason,
    (w.preferred_environment_id = _environment_id) AS prefers_this_environment
  FROM public.waitlist_entries w
  WHERE w.restaurant_id = _restaurant_id
    AND w.status = 'waiting'
    AND w.people_count <= _max_capacity
  ORDER BY score DESC, w.joined_at ASC
  LIMIT _limit;
END;
$function$;