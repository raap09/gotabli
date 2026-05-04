-- Extend reservation_source enum with 'waitlist'
ALTER TYPE public.reservation_source ADD VALUE IF NOT EXISTS 'waitlist';

-- Add waitlist_entry_id to reservations for bidirectional JOIN
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS waitlist_entry_id UUID NULL
    REFERENCES public.waitlist_entries (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS reservations_waitlist_entry_id_idx
  ON public.reservations (waitlist_entry_id);
