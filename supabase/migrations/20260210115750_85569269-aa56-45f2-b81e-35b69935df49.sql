
ALTER TABLE public.reservations
ADD COLUMN guest_email text NOT NULL DEFAULT '';
