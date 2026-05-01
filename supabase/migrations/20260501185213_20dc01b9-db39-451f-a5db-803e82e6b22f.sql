
-- 1. Relaxar table_id e adicionar colunas novas
ALTER TABLE public.waitlist_match_logs
  ALTER COLUMN table_id DROP NOT NULL;

ALTER TABLE public.waitlist_match_logs
  ADD COLUMN IF NOT EXISTS environment_id uuid NULL
    REFERENCES public.environments(id) ON DELETE CASCADE;

ALTER TABLE public.waitlist_match_logs
  ADD COLUMN IF NOT EXISTS algorithm_used text NULL;

-- 2. Garantir que pelo menos um alvo esteja presente
ALTER TABLE public.waitlist_match_logs
  DROP CONSTRAINT IF EXISTS chk_match_target;

ALTER TABLE public.waitlist_match_logs
  ADD CONSTRAINT chk_match_target
    CHECK (table_id IS NOT NULL OR environment_id IS NOT NULL);

-- 3. Índice
CREATE INDEX IF NOT EXISTS idx_waitlist_match_logs_environment_id
  ON public.waitlist_match_logs(environment_id);

-- 4. Nova RPC de sugestão por ambiente
CREATE OR REPLACE FUNCTION public.suggest_waitlist_match_by_environment(
  _environment_id uuid,
  _limit int DEFAULT 5
)
RETURNS TABLE (
  waitlist_entry_id uuid,
  guest_name text,
  people_count integer,
  wait_minutes numeric,
  score numeric,
  match_reason text,
  prefers_this_environment boolean
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _restaurant_id uuid;
  _max_capacity  integer;
  _committed     integer;
  _remaining     integer;
  _priority_mode text;
BEGIN
  -- Derivar restaurant_id e capacidade do ambiente (escopo seguro: nunca via parâmetro)
  SELECT e.restaurant_id, e.max_capacity
    INTO _restaurant_id, _max_capacity
    FROM public.environments e
    WHERE e.id = _environment_id
      AND e.is_active = true;

  IF _restaurant_id IS NULL THEN
    RETURN;
  END IF;

  -- Modo de prioridade do restaurante
  SELECT COALESCE(r.waitlist_priority_mode, 'balanced')
    INTO _priority_mode
    FROM public.restaurants r
    WHERE r.id = _restaurant_id;

  _priority_mode := COALESCE(_priority_mode, 'balanced');

  -- Capacidade já comprometida pelo próprio ambiente (entradas em espera que pediram este ambiente)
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
    -- Score por modo
    CASE _priority_mode
      WHEN 'fifo' THEN
        -- Tempo domina; preferência declarada vira pequeno tiebreaker
        (EXTRACT(EPOCH FROM (now() - w.joined_at)) / 60.0)::numeric
        + CASE WHEN w.preferred_environment_id = _environment_id THEN 1 ELSE 0 END

      WHEN 'max_occupancy' THEN
        -- Capacidade domina, preferência ganha bônus alto, tempo só destrava empates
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

      ELSE -- balanced (default)
        -- Capacidade média + preferência alta + tempo de espera médio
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
    -- Motivo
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
$$;
