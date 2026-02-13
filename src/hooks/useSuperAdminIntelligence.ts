import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { subDays, subWeeks, differenceInDays } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type Restaurant = Tables<"restaurants">;
type Reservation = Tables<"reservations">;
type Profile = Tables<"profiles">;

export interface AnalyticsEvent {
  id: string;
  user_id: string;
  event_type: string;
  created_at: string;
  restaurant_id: string | null;
  page_path: string | null;
  event_category: string;
  metadata: Record<string, unknown>;
}

export interface RestaurantIntel {
  restaurant: Restaurant;
  healthScore: number;
  healthStatus: "healthy" | "at_risk" | "inactive";
  onboardingScore: number;
  onboardingStage: "new" | "activating" | "almost_active" | "active";
  onboardingGaps: string[];
  hasLoginLast7d: boolean;
  hasReservationLast7d: boolean;
  hasAgenda: boolean;
  hasTables: boolean;
  hasAutoConfirm: boolean;
  hasNotificationChannel: boolean;
  hasAnyReservation: boolean;
  reservations7d: number;
  reservationsPrev7d: number;
  totalReservations: number;
  cancelRate: number;
  noShowRate: number;
  lastActivity: string | null;
  daysSinceLastActivity: number | null;
}

export interface CriticalAlert {
  restaurantId: string;
  restaurantName: string;
  reason: string;
  type: string;
}

export interface StrategicKPIsData {
  activeRestaurants: { count: number; total: number; percent: number; wowChange: number | null };
  activationRate: { percent: number; wowChange: number | null };
  reservationGrowthWoW: { percent: number | null; weeklyTotals: { week: string; count: number }[] };
  avgHealthScore: { score: number; healthy: number; atRisk: number; inactive: number };
}

export interface RetentionData {
  active: { count: number; percent: number };
  dormant: { count: number; percent: number };
  inactive: { count: number; percent: number };
  reservationsPerActive: number;
}

export const useSuperAdminIntelligence = () => {
  const [loading, setLoading] = useState(true);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [restaurantTableIds, setRestaurantTableIds] = useState<Set<string>>(new Set());
  const [ncIds, setNcIds] = useState<Set<string>>(new Set());
  const [reviews, setReviews] = useState<{ restaurant_id: string; rating: number }[]>([]);

  useEffect(() => {
    const fetchAll = async () => {
      const [rRes, resRes, evRes, pRes, tRes, ncRes, revRes] = await Promise.all([
        supabase.from("restaurants").select("*").order("created_at", { ascending: false }),
        supabase.from("reservations").select("*").order("created_at", { ascending: false }),
        supabase.from("analytics_events").select("*").order("created_at", { ascending: false }).limit(5000),
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("tables").select("restaurant_id"),
        supabase.from("notification_channels").select("restaurant_id"),
        supabase.from("reviews").select("restaurant_id, rating"),
      ]);
      setRestaurants(rRes.data ?? []);
      setReservations(resRes.data ?? []);
      setEvents((evRes.data as unknown as AnalyticsEvent[]) ?? []);
      setProfiles(pRes.data ?? []);
      setRestaurantTableIds(new Set((tRes.data ?? []).map((t) => t.restaurant_id)));
      setNcIds(new Set((ncRes.data ?? []).map((n) => n.restaurant_id)));
      setReviews(revRes.data ?? []);
      setLoading(false);
    };
    fetchAll();
  }, []);

  const restaurantIntel = useMemo<RestaurantIntel[]>(() => {
    if (loading) return [];

    const now = new Date();
    const d7 = subDays(now, 7);
    const d14 = subDays(now, 14);

    // Avg no-show rate for base comparison
    const completedAll = reservations.filter((r) =>
      ["confirmed", "checked_in", "no_show"].includes(r.status)
    );
    const avgNoShowRate =
      completedAll.length > 0
        ? reservations.filter((r) => r.status === "no_show").length / completedAll.length
        : 0;

    return restaurants
      .filter((r) => r.status === "approved")
      .map((r) => {
        const rRes = reservations.filter((res) => res.restaurant_id === r.id);
        const res7d = rRes.filter((res) => new Date(res.created_at) >= d7);
        const resPrev7d = rRes.filter(
          (res) => new Date(res.created_at) >= d14 && new Date(res.created_at) < d7
        );

        const ownerEvents = events.filter((e) => e.user_id === r.owner_user_id);
        const hasLoginLast7d = ownerEvents.some((e) => new Date(e.created_at) >= d7);
        const hasReservationLast7d = res7d.length > 0;

        const hasAgenda =
          r.operating_days &&
          typeof r.operating_days === "object" &&
          Object.keys(r.operating_days as object).length > 0;
        const hasTables = restaurantTableIds.has(r.id);
        const hasAutoConfirm = r.auto_confirm_reservations;
        const hasNotificationChannel = ncIds.has(r.id);
        const hasAnyReservation = rRes.length > 0;

        const completed = rRes.filter((res) =>
          ["confirmed", "checked_in", "no_show"].includes(res.status)
        );
        const noShows = rRes.filter((res) => res.status === "no_show").length;
        const noShowRate = completed.length > 0 ? noShows / completed.length : 0;
        const cancelled = rRes.filter((res) => res.status === "cancelled").length;
        const cancelRate = rRes.length > 0 ? cancelled / rRes.length : 0;

        // Health Score (0-100)
        let healthScore = 0;
        if (hasLoginLast7d) healthScore += 25;
        if (hasReservationLast7d) healthScore += 25;
        if (hasAgenda) healthScore += 20;
        if (hasAutoConfirm) healthScore += 15;
        if (noShowRate <= avgNoShowRate) healthScore += 15;

        const healthStatus: RestaurantIntel["healthStatus"] =
          healthScore >= 75 ? "healthy" : healthScore >= 40 ? "at_risk" : "inactive";

        // Onboarding Score (0-100%)
        let onboardingScore = 10; // cadastro básico
        if (hasAgenda) onboardingScore += 25;
        if (hasTables) onboardingScore += 15;
        if (hasAutoConfirm || hasNotificationChannel) onboardingScore += 20;
        if (hasAnyReservation) onboardingScore += 30;

        const onboardingStage: RestaurantIntel["onboardingStage"] =
          onboardingScore <= 30
            ? "new"
            : onboardingScore <= 60
              ? "activating"
              : onboardingScore <= 85
                ? "almost_active"
                : "active";

        const onboardingGaps: string[] = [];
        if (!hasAgenda) onboardingGaps.push("Sem agenda");
        if (!hasTables) onboardingGaps.push("Sem mesas");
        if (!hasAnyReservation) onboardingGaps.push("Nunca criou reserva");
        if (!hasAutoConfirm && !hasNotificationChannel) onboardingGaps.push("Sem confirmação ativa");

        const lastEvent = ownerEvents.length > 0 ? ownerEvents[0].created_at : null;
        const lastRes = rRes.length > 0 ? rRes[0].created_at : null;
        const lastActivity =
          [lastEvent, lastRes].filter(Boolean).sort().reverse()[0] ?? null;
        const daysSinceLastActivity = lastActivity
          ? differenceInDays(now, new Date(lastActivity))
          : null;

        return {
          restaurant: r,
          healthScore,
          healthStatus,
          onboardingScore,
          onboardingStage,
          onboardingGaps,
          hasLoginLast7d,
          hasReservationLast7d,
          hasAgenda,
          hasTables,
          hasAutoConfirm,
          hasNotificationChannel,
          hasAnyReservation,
          reservations7d: res7d.length,
          reservationsPrev7d: resPrev7d.length,
          totalReservations: rRes.length,
          cancelRate,
          noShowRate,
          lastActivity,
          daysSinceLastActivity,
        } as RestaurantIntel;
      });
  }, [loading, restaurants, reservations, events, restaurantTableIds, ncIds]);

  // Strategic KPIs
  const kpis = useMemo<StrategicKPIsData>(() => {
    const approved = restaurants.filter((r) => r.status === "approved");
    const total = approved.length;

    const activeCount = restaurantIntel.filter(
      (r) => r.hasLoginLast7d || r.hasReservationLast7d
    ).length;
    const activePercent = total > 0 ? Math.round((activeCount / total) * 100) : 0;

    const prevActiveCount = restaurantIntel.filter((r) => r.reservationsPrev7d > 0).length;
    const wowActive =
      prevActiveCount > 0
        ? Math.round(((activeCount - prevActiveCount) / prevActiveCount) * 100)
        : null;

    // Activation rate
    const d7 = subDays(new Date(), 7);
    const mature = approved.filter((r) => new Date(r.created_at) < d7);
    const activatedInTime = mature.filter((r) => {
      const firstRes = reservations
        .filter((res) => res.restaurant_id === r.id)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())[0];
      if (!firstRes) return false;
      return differenceInDays(new Date(firstRes.created_at), new Date(r.created_at)) <= 7;
    });
    const activationRate =
      mature.length > 0 ? Math.round((activatedInTime.length / mature.length) * 100) : 0;

    // Weekly reservation totals (sparkline)
    const now = new Date();
    const weeklyTotals: { week: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const ws = subWeeks(now, i + 1);
      const we = subWeeks(now, i);
      const count = reservations.filter((r) => {
        const d = new Date(r.created_at);
        return d >= ws && d < we;
      }).length;
      weeklyTotals.push({ week: `S-${i + 1}`, count });
    }
    const currentWeekStart = subWeeks(now, 1);
    const currentWeekCount = reservations.filter(
      (r) => new Date(r.created_at) >= currentWeekStart
    ).length;
    const prevWeekCount = weeklyTotals[weeklyTotals.length - 1]?.count ?? 0;
    weeklyTotals.push({ week: "Atual", count: currentWeekCount });

    const resGrowth =
      prevWeekCount > 0
        ? Math.round(((currentWeekCount - prevWeekCount) / prevWeekCount) * 100)
        : null;

    const scores = restaurantIntel.map((r) => r.healthScore);
    const avgScore =
      scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

    return {
      activeRestaurants: { count: activeCount, total, percent: activePercent, wowChange: wowActive },
      activationRate: { percent: activationRate, wowChange: null },
      reservationGrowthWoW: { percent: resGrowth, weeklyTotals },
      avgHealthScore: {
        score: avgScore,
        healthy: restaurantIntel.filter((r) => r.healthStatus === "healthy").length,
        atRisk: restaurantIntel.filter((r) => r.healthStatus === "at_risk").length,
        inactive: restaurantIntel.filter((r) => r.healthStatus === "inactive").length,
      },
    };
  }, [restaurants, restaurantIntel, reservations]);

  // Critical Alerts
  const alerts = useMemo<CriticalAlert[]>(() => {
    const result: CriticalAlert[] = [];
    restaurantIntel.forEach((r) => {
      if (r.daysSinceLastActivity !== null && r.daysSinceLastActivity >= 7) {
        result.push({
          restaurantId: r.restaurant.id,
          restaurantName: r.restaurant.name,
          reason: `Sem atividade há ${r.daysSinceLastActivity} dias`,
          type: "no_login",
        });
      }
      if (r.reservationsPrev7d > 2 && r.reservations7d < r.reservationsPrev7d * 0.6) {
        const drop = Math.round((1 - r.reservations7d / r.reservationsPrev7d) * 100);
        result.push({
          restaurantId: r.restaurant.id,
          restaurantName: r.restaurant.name,
          reason: `Queda de ${drop}% nas reservas (WoW)`,
          type: "reservation_drop",
        });
      }
      if (r.totalReservations >= 5 && r.cancelRate > 0.2) {
        result.push({
          restaurantId: r.restaurant.id,
          restaurantName: r.restaurant.name,
          reason: `Taxa de cancelamento: ${Math.round(r.cancelRate * 100)}%`,
          type: "high_cancellation",
        });
      }
      if (
        !r.hasAnyReservation &&
        differenceInDays(new Date(), new Date(r.restaurant.created_at)) >= 5
      ) {
        result.push({
          restaurantId: r.restaurant.id,
          restaurantName: r.restaurant.name,
          reason: `Sem reservas ${differenceInDays(new Date(), new Date(r.restaurant.created_at))} dias após cadastro`,
          type: "no_reservation",
        });
      }
    });
    return result;
  }, [restaurantIntel]);

  // Retention
  const retention = useMemo<RetentionData>(() => {
    const total = restaurantIntel.length || 1;
    const active = restaurantIntel.filter(
      (r) => r.daysSinceLastActivity !== null && r.daysSinceLastActivity <= 7
    ).length;
    const dormant = restaurantIntel.filter(
      (r) =>
        r.daysSinceLastActivity !== null &&
        r.daysSinceLastActivity > 7 &&
        r.daysSinceLastActivity <= 30
    ).length;
    const inactive = restaurantIntel.filter(
      (r) => r.daysSinceLastActivity === null || r.daysSinceLastActivity > 30
    ).length;

    const activeDiv = active || 1;
    const totalRes7d = restaurantIntel.reduce((s, r) => s + r.reservations7d, 0);

    return {
      active: { count: active, percent: Math.round((active / total) * 100) },
      dormant: { count: dormant, percent: Math.round((dormant / total) * 100) },
      inactive: { count: inactive, percent: Math.round((inactive / total) * 100) },
      reservationsPerActive: Math.round((totalRes7d / activeDiv) * 10) / 10,
    };
  }, [restaurantIntel]);

  return {
    loading,
    restaurants,
    profiles,
    reservations,
    events,
    reviews,
    restaurantIntel,
    kpis,
    alerts,
    retention,
  };
};
