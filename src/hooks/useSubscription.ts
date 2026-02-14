import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Subscription {
  id: string;
  restaurant_id: string;
  status: string;
  trial_start: string;
  trial_end: string;
  current_period_start: string | null;
  current_period_end: string | null;
  base_price_cents: number;
  cancelled_at: string | null;
}

export interface AddonDefinition {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  trial_days: number;
  is_available: boolean;
  is_coming_soon: boolean;
  icon: string;
  sort_order: number;
}

export interface RestaurantAddon {
  id: string;
  restaurant_id: string;
  addon_id: string;
  status: string;
  trial_start: string | null;
  trial_end: string | null;
  activated_at: string;
  cancelled_at: string | null;
  cancel_at_period_end: boolean;
  current_period_end: string | null;
}

export const useSubscription = (restaurantId: string | null) => {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [addons, setAddons] = useState<AddonDefinition[]>([]);
  const [restaurantAddons, setRestaurantAddons] = useState<RestaurantAddon[]>([]);
  const [billingHistory, setBillingHistory] = useState<any[]>([]);
  const [isFounder, setIsFounder] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    if (!restaurantId) { setLoading(false); return; }
    setLoading(true);

    const [subRes, addonsRes, raRes, billRes, restRes] = await Promise.all([
      supabase.from("subscriptions").select("*").eq("restaurant_id", restaurantId).maybeSingle() as any,
      supabase.from("addon_definitions").select("*").order("sort_order") as any,
      supabase.from("restaurant_addons").select("*").eq("restaurant_id", restaurantId) as any,
      supabase.from("billing_history").select("*").eq("restaurant_id", restaurantId).order("billing_date", { ascending: false }).limit(20) as any,
      supabase.from("restaurants").select("is_founder").eq("id", restaurantId).single() as any,
    ]);

    setSubscription(subRes.data);
    setAddons(addonsRes.data ?? []);
    setRestaurantAddons(raRes.data ?? []);
    setBillingHistory(billRes.data ?? []);
    setIsFounder(restRes.data?.is_founder ?? false);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, [restaurantId]);

  const activateAddon = async (addonId: string, trialDays: number) => {
    if (!restaurantId) return;
    const now = new Date();
    const insert: any = {
      restaurant_id: restaurantId,
      addon_id: addonId,
      status: trialDays > 0 ? "trial" : "active",
      trial_start: trialDays > 0 ? now.toISOString().split("T")[0] : null,
      trial_end: trialDays > 0 ? new Date(now.getTime() + trialDays * 86400000).toISOString().split("T")[0] : null,
    };
    const { error } = await supabase.from("restaurant_addons").insert(insert) as any;
    if (error) throw error;
    await fetchAll();
  };

  const cancelAddon = async (addonId: string) => {
    if (!restaurantId) return;
    const { error } = await supabase
      .from("restaurant_addons")
      .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_at_period_end: true } as any)
      .eq("restaurant_id", restaurantId)
      .eq("addon_id", addonId) as any;
    if (error) throw error;
    await fetchAll();
  };

  const activateSubscription = async () => {
    if (!restaurantId || !subscription) return;
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 86400000);
    const { error } = await supabase
      .from("subscriptions")
      .update({
        status: "active",
        current_period_start: now.toISOString().split("T")[0],
        current_period_end: periodEnd.toISOString().split("T")[0],
      } as any)
      .eq("id", subscription.id) as any;
    if (error) throw error;
    await fetchAll();
  };

  const getTrialDaysRemaining = () => {
    if (!subscription) return 0;
    if (subscription.status !== "trial") return 0;
    const end = new Date(subscription.trial_end);
    const now = new Date();
    return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86400000));
  };

  const getMonthlyTotal = () => {
    const baseCents = isFounder ? 0 : (subscription?.base_price_cents ?? 19700);
    const addonsCents = restaurantAddons
      .filter(ra => ra.status !== "cancelled")
      .reduce((sum, ra) => {
        const def = addons.find(a => a.id === ra.addon_id);
        if (!def) return sum;
        if (ra.status === "trial") return sum;
        return sum + def.price_cents;
      }, 0);
    return baseCents + addonsCents;
  };

  return {
    subscription,
    addons,
    restaurantAddons,
    billingHistory,
    isFounder,
    loading,
    activateAddon,
    cancelAddon,
    activateSubscription,
    getTrialDaysRemaining,
    getMonthlyTotal,
    refetch: fetchAll,
  };
};
