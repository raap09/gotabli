ALTER TABLE public.communication_logs DROP CONSTRAINT IF EXISTS communication_logs_status_check;

ALTER TABLE public.communication_logs ADD CONSTRAINT communication_logs_status_check CHECK (status = ANY (ARRAY['sent','failed','skipped']::text[]));