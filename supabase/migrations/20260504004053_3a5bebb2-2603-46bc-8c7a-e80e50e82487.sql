
ALTER TABLE public.waitlist_entries
  ADD COLUMN IF NOT EXISTS public_token uuid NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS waitlist_entries_public_token_key
  ON public.waitlist_entries (public_token);

DROP POLICY IF EXISTS "Public can view waitlist entry by token" ON public.waitlist_entries;
CREATE POLICY "Public can view waitlist entry by token"
  ON public.waitlist_entries
  FOR SELECT
  TO anon, authenticated
  USING (public_token IS NOT NULL);
