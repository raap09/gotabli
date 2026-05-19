
-- 1. Drop overly-broad waitlist policies (PII leak)
DROP POLICY IF EXISTS "Public can view waitlist entry by token" ON public.waitlist_entries;
DROP POLICY IF EXISTS "Anyone can view waitlist entry by restaurant slug context" ON public.waitlist_entries;

-- 2. Storage: restrict INSERT on restaurant-images to caller's own folder
DROP POLICY IF EXISTS "Authenticated users can upload restaurant images" ON storage.objects;
CREATE POLICY "Authenticated users can upload own restaurant images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'restaurant-images'
    AND (auth.uid())::text = (storage.foldername(name))[1]
  );

-- 3. Restrict get_restaurant_reservation_counts to caller's restaurants
CREATE OR REPLACE FUNCTION public.get_restaurant_reservation_counts()
 RETURNS TABLE(restaurant_id uuid, reservation_count bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT r.restaurant_id, COUNT(*) as reservation_count
  FROM public.reservations r
  WHERE public.is_superadmin()
     OR EXISTS (
       SELECT 1 FROM public.restaurants rst
       WHERE rst.id = r.restaurant_id AND rst.owner_user_id = auth.uid()
     )
  GROUP BY r.restaurant_id;
$function$;

-- 4. Revoke execute on internal helpers from anon/authenticated where not appropriate
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trigger_daily_briefing() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.claim_guest_reservations(uuid, text) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_config_change(uuid, uuid, text, jsonb, jsonb, text) FROM anon, authenticated;
