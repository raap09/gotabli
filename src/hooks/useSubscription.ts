import { useState, useEffect, useCallback } from "react";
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
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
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
  stripe_price_id: string | null;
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
  stripe_subscription_id: string | null;
}

export interface StripeSubscription {
  id: string;
  status: string;
  product_id: string;
  price_id: string;
  current_period_end: string;
  trial_end: string | null;
}

export const useSubscription = (restaurantId: string | null) => {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [addons, setAddons] = useState<AddonDefinition[]>([]);
  const [restaurantAddons, setRestaurantAddons] = useState<RestaurantAddon[]>([]);
  const [billingHistory, setBillingHistory] = useState<any[]>([]);
  const [isFounder, setIsFounder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stripeLoading, setStripeLoading] = useState(true);
  const [stripeSubscriptions, setStripeSubscriptions] = useState<StripeSubscription[]>([]);
  const [stripeCustomerId, setStripeCustomerId] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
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
  }, [restaurantId]);

  // Check Stripe subscription status
  const checkStripeStatus = useCallback(async () => {
    setStripeLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-subscription");
      if (error) {
        console.error("Error checking Stripe subscription:", error);
        return;
      }
      setStripeSubscriptions(data?.subscriptions ?? []);
      setStripeCustomerId(data?.customer_id ?? null);
    } catch (err) {
      console.error("Failed to check Stripe status:", err);
    } finally {
      setStripeLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
    checkStripeStatus();
  }, [fetchAll, checkStripeStatus]);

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

  const createCheckout = async (priceId?: string, mode: string = "subscription") => {
    const { data, error } = await supabase.functions.invoke("create-checkout", {
      body: { price_id: priceId, mode, restaurant_id: restaurantId },
    });
    if (error) throw error;
    if (data?.url) {
      window.location.href = data.url;
    }
  };

  const openCustomerPortal = async () => {
    const { data, error } = await supabase.functions.invoke("customer-portal");
    if (error) throw error;
    if (data?.url) {
      window.open(data.url, "_blank");
    }
  };

  const activateSubscription = async () => {
    // Redirect to Stripe Checkout for the core plan
    await createCheckout();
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
    loading: loading || stripeLoading,
    stripeSubscriptions,
    stripeCustomerId,
    activateAddon,
    cancelAddon,
    activateSubscription,
    createCheckout,
    openCustomerPortal,
    checkStripeStatus,
    getTrialDaysRemaining,
    getMonthlyTotal,
    refetch: fetchAll,
  };
};
