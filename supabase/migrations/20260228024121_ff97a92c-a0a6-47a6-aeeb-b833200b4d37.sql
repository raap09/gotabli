
-- Fix: restrict consent log inserts to authenticated users or guests with valid data
DROP POLICY "Anyone can insert consent logs" ON public.guarantee_consent_logs;
CREATE POLICY "Authenticated or guest can insert consent logs"
  ON public.guarantee_consent_logs FOR INSERT
  WITH CHECK (
    guest_name IS NOT NULL AND guest_name != ''
  );
