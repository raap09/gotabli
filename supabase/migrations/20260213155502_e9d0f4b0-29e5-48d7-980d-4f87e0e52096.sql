
-- Analytics events table for product usage tracking
CREATE TABLE public.analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  restaurant_id uuid,
  event_type text NOT NULL,
  event_category text NOT NULL DEFAULT 'interaction',
  metadata jsonb DEFAULT '{}',
  page_path text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for efficient querying
CREATE INDEX idx_analytics_events_user_id ON public.analytics_events(user_id);
CREATE INDEX idx_analytics_events_restaurant_id ON public.analytics_events(restaurant_id);
CREATE INDEX idx_analytics_events_event_type ON public.analytics_events(event_type);
CREATE INDEX idx_analytics_events_created_at ON public.analytics_events(created_at DESC);
CREATE INDEX idx_analytics_events_category ON public.analytics_events(event_category);

-- Enable RLS - only superadmin can read, authenticated can insert own events
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- Users can insert their own events
CREATE POLICY "Users can insert own analytics events"
ON public.analytics_events
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Only superadmins can read all events
CREATE POLICY "Superadmins can read all analytics events"
ON public.analytics_events
FOR SELECT
TO authenticated
USING (public.is_superadmin());

-- Only superadmins can delete (for data cleanup)
CREATE POLICY "Superadmins can delete analytics events"
ON public.analytics_events
FOR DELETE
TO authenticated
USING (public.is_superadmin());
