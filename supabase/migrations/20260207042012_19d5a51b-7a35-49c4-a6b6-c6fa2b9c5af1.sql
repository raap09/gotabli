
-- Add phone column to profiles for reuse in reservations
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;
