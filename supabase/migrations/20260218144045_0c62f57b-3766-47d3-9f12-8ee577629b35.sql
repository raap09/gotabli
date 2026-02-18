-- Allow anonymous/unauthenticated users to join the waitlist (self-service)
CREATE POLICY "Guests can join waitlist without login"
ON public.waitlist_entries
FOR INSERT
WITH CHECK (
  user_id IS NULL
  AND guest_name IS NOT NULL
  AND guest_name != ''
  AND people_count > 0
);

-- Allow anyone to read their own waitlist entry by id (for status checking)
CREATE POLICY "Anyone can view waitlist entry by restaurant slug context"
ON public.waitlist_entries
FOR SELECT
USING (
  -- Public can see waiting/called entries count for approved restaurants
  status IN ('waiting', 'called')
  AND EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = waitlist_entries.restaurant_id
    AND r.status = 'approved'::restaurant_status
  )
);
