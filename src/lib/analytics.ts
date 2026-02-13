import { supabase } from "@/integrations/supabase/client";

type EventCategory = "navigation" | "interaction" | "reservation" | "settings" | "auth";

interface TrackEventParams {
  eventType: string;
  category?: EventCategory;
  restaurantId?: string | null;
  metadata?: Record<string, unknown>;
  pagePath?: string;
}

let _userId: string | null = null;
let _queue: TrackEventParams[] = [];
let _flushing = false;

export const setAnalyticsUser = (userId: string | null) => {
  _userId = userId;
  if (userId && _queue.length > 0) {
    flushQueue();
  }
};

const flushQueue = async () => {
  if (_flushing || !_userId || _queue.length === 0) return;
  _flushing = true;
  const items = [..._queue];
  _queue = [];
  for (const item of items) {
    await insertEvent(item);
  }
  _flushing = false;
};

const insertEvent = async (params: TrackEventParams) => {
  if (!_userId) return;
  try {
    await supabase.from("analytics_events" as any).insert({
      user_id: _userId,
      event_type: params.eventType,
      event_category: params.category ?? "interaction",
      restaurant_id: params.restaurantId ?? null,
      metadata: params.metadata ?? {},
      page_path: params.pagePath ?? (typeof window !== "undefined" ? window.location.pathname : null),
    });
  } catch {
    // Fail silently — analytics should never block UX
  }
};

export const trackEvent = (params: TrackEventParams) => {
  if (!_userId) {
    _queue.push(params);
    return;
  }
  // Fire-and-forget
  insertEvent(params);
};

export const trackPageView = (pagePath: string) => {
  trackEvent({ eventType: "page_view", category: "navigation", pagePath });
};
