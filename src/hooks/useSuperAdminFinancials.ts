import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { subDays, differenceInDays, startOfMonth, subMonths, format } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type Restaurant = Tables<"restaurants">;

interface AddonDef {
  id: string;
  name: string;
  slug: string;
  price_cents: number;
  trial_days: number;
}

interface Subscription {
  id: string;
  restaurant_id: string;
  status: string;
  base_price_cents: number;
  trial_start: string;
  trial_end: string;
  current_period_end: string | null;
  cancelled_at: string | null;
  created_at: string;
  stripe_subscription_id: string | null;
}

interface RestaurantAddon {
  id: string;
  restaurant_id: string;
  addon_id: string;
  status: string;
  activated_at: string;
  cancelled_at: string | null;
  trial_end: string | null;
}

export interface FinancialKPIs {
  mrrTotal: number;
  mrrBase: number;
  mrrAddons: number;
  mrrGrowthPercent: number | null;
  arpu: number;
  trialToActivePercent: number;
  revenueByAddon: { name: string; revenue: number; count: number }[];
  churnMonthlyPercent: number;
  churnMonthlyAbsolute: number;
  churnRevenueLost: number;
  avgDaysToChurn: number | null;
  foundersCount: number;
  foundersRetention: number;
  nonFoundersRetention: number;
  trialsEndingSoon: { restaurant: Restaurant; daysLeft: number }[];
  paymentFailures: number;
}

export interface AdoptionKPIs {
  activeRestaurantsPercent: number;
  activeRestaurantsCount: number;
  avgReservationsPerRestaurant: number;
  addonAdoption: { name: string; adoptionPercent: number; activeCount: number; totalEligible: number }[];
  avgLoginsPerRestaurant: number;
}

export const useSuperAdminFinancials = (restaurants: Restaurant[]) => {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [addons, setAddons] = useState<AddonDef[]>([]);
  const [restaurantAddons, setRestaurantAddons] = useState<RestaurantAddon[]>([]);
  const [billingHistory, setBillingHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const [s, a, ra, bh] = await Promise.all([
        supabase.from("subscriptions").select("*") as any,
        supabase.from("addon_definitions").select("id, name, slug, price_cents, trial_days") as any,
        supabase.from("restaurant_addons").select("*") as any,
        supabase.from("billing_history").select("*").order("billing_date", { ascending: false }).limit(500) as any,
      ]);
      setSubscriptions(s.data ?? []);
      setAddons(a.data ?? []);
      setRestaurantAddons(ra.data ?? []);
      setBillingHistory(bh.data ?? []);
      setLoading(false);
    };
    fetch();
  }, []);

  const financialKPIs = useMemo<FinancialKPIs>(() => {
    const approved = restaurants.filter(r => r.status === "approved");
    const now = new Date();

    // Active subscriptions (non-founder)
    const activeSubs = subscriptions.filter(s => s.status === "active");
    const founders = restaurants.filter(r => r.is_founder);
    const founderIds = new Set(founders.map(r => r.id));

    // MRR Base (exclude founders)
    const mrrBase = activeSubs.reduce((sum, s) => {
      if (founderIds.has(s.restaurant_id)) return sum;
      return sum + s.base_price_cents;
    }, 0);

    // MRR Add-ons
    const activeRA = restaurantAddons.filter(ra => ra.status === "active");
    const mrrAddons = activeRA.reduce((sum, ra) => {
      const def = addons.find(a => a.id === ra.addon_id);
      return sum + (def?.price_cents ?? 0);
    }, 0);

    const mrrTotal = mrrBase + mrrAddons;

    // ARPU
    const payingCount = activeSubs.filter(s => !founderIds.has(s.restaurant_id)).length || 1;
    const arpu = Math.round(mrrTotal / payingCount);

    // Trial → Active conversion
    const totalSubs = subscriptions.length || 1;
    const trialToActivePercent = Math.round((activeSubs.length / totalSubs) * 100);

    // Revenue by addon
    const revenueByAddon = addons.map(a => {
      const activeCount = activeRA.filter(ra => ra.addon_id === a.id).length;
      return { name: a.name, revenue: activeCount * a.price_cents, count: activeCount };
    }).filter(a => a.count > 0).sort((a, b) => b.revenue - a.revenue);

    // Churn (last 30 days)
    const d30 = subDays(now, 30);
    const cancelledRecent = subscriptions.filter(s =>
      s.cancelled_at && new Date(s.cancelled_at) >= d30
    );
    const churnMonthlyAbsolute = cancelledRecent.length;
    const totalAtStartOfPeriod = subscriptions.filter(s => new Date(s.created_at) < d30).length || 1;
    const churnMonthlyPercent = Math.round((churnMonthlyAbsolute / totalAtStartOfPeriod) * 100);

    // Revenue lost by churn
    const churnRevenueLost = cancelledRecent.reduce((sum, s) => sum + s.base_price_cents, 0);

    // Average days to churn
    const cancelledWithDates = subscriptions.filter(s => s.cancelled_at);
    let avgDaysToChurn: number | null = null;
    if (cancelledWithDates.length > 0) {
      const totalDays = cancelledWithDates.reduce((sum, s) => {
        return sum + differenceInDays(new Date(s.cancelled_at!), new Date(s.created_at));
      }, 0);
      avgDaysToChurn = Math.round(totalDays / cancelledWithDates.length);
    }

    // Founders vs non-founders retention (active ratio)
    const founderSubs = subscriptions.filter(s => founderIds.has(s.restaurant_id));
    const nonFounderSubs = subscriptions.filter(s => !founderIds.has(s.restaurant_id));
    const foundersRetention = founderSubs.length > 0
      ? Math.round((founderSubs.filter(s => s.status !== "cancelled" && s.status !== "expired").length / founderSubs.length) * 100)
      : 100;
    const nonFoundersRetention = nonFounderSubs.length > 0
      ? Math.round((nonFounderSubs.filter(s => s.status !== "cancelled" && s.status !== "expired").length / nonFounderSubs.length) * 100)
      : 100;

    // Trials ending in next 7 days
    const d7Future = subDays(now, -7);
    const trialsEndingSoon = subscriptions
      .filter(s => s.status === "trial" && s.trial_end)
      .map(s => {
        const daysLeft = differenceInDays(new Date(s.trial_end), now);
        const restaurant = restaurants.find(r => r.id === s.restaurant_id);
        return { restaurant, daysLeft };
      })
      .filter(t => t.restaurant && t.daysLeft >= 0 && t.daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft) as { restaurant: Restaurant; daysLeft: number }[];

    // MRR growth (compare with billing history of prev month)
    // Simplified: compare current vs last month's billing
    const thisMonth = startOfMonth(now);
    const lastMonth = subMonths(thisMonth, 1);
    const lastMonthBilling = billingHistory.filter(bh => {
      const d = new Date(bh.billing_date);
      return d >= lastMonth && d < thisMonth;
    });
    const lastMonthRevenue = lastMonthBilling.reduce((s: number, bh: any) => s + bh.amount_cents, 0);
    const mrrGrowthPercent = lastMonthRevenue > 0
      ? Math.round(((mrrTotal - lastMonthRevenue) / lastMonthRevenue) * 100)
      : null;

    // Payment failures (billing with status failed)
    const paymentFailures = billingHistory.filter(bh => bh.status === "failed").length;

    return {
      mrrTotal,
      mrrBase,
      mrrAddons,
      mrrGrowthPercent,
      arpu,
      trialToActivePercent,
      revenueByAddon,
      churnMonthlyPercent,
      churnMonthlyAbsolute,
      churnRevenueLost,
      avgDaysToChurn,
      foundersCount: founders.length,
      foundersRetention,
      nonFoundersRetention,
      trialsEndingSoon,
      paymentFailures,
    };
  }, [restaurants, subscriptions, addons, restaurantAddons, billingHistory]);

  return { loading, financialKPIs, subscriptions, addons, restaurantAddons, billingHistory };
};
