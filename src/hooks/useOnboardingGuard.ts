import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

export type OnboardingStatus = "loading" | "completed" | "manual" | "not_started" | "no_restaurant";

export const useOnboardingGuard = () => {
  const { user, loading: authLoading, userRole } = useAuth();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();

  const [onboardingStatus, setOnboardingStatus] = useState<OnboardingStatus>("loading");

  // Derive whether all prerequisites are ready
  const prereqsReady = !authLoading && (!!user ? userRole !== null : true) && !restaurantLoading;

  useEffect(() => {
    // If prerequisites aren't ready, stay in loading
    if (!prereqsReady) {
      setOnboardingStatus("loading");
      return;
    }

    // No user — caller handles redirect, but we're not loading
    if (!user) {
      setOnboardingStatus("no_restaurant");
      return;
    }

    // Superadmin bypasses onboarding
    if (userRole === "superadmin") {
      setOnboardingStatus("completed");
      return;
    }

    // No restaurant found
    if (!restaurant) {
      setOnboardingStatus("no_restaurant");
      return;
    }

    // Have restaurant — check onboarding sessions
    let cancelled = false;
    setOnboardingStatus("loading");

    const checkOnboarding = async () => {
      try {
        const { data: sessions } = await supabase
          .from("onboarding_sessions")
          .select("status")
          .eq("establishment_id", restaurant.id);

        if (cancelled) return;

        const list = sessions || [];
        const hasCompleted = list.some(s => s.status === "completed");
        const hasSkipped = list.some(s => s.status === "skipped");

        if (hasCompleted) {
          setOnboardingStatus("completed");
        } else if (hasSkipped) {
          setOnboardingStatus("manual");
        } else if (list.length === 0 && restaurant.status === "approved") {
          // Legacy restaurant: created before onboarding existed, treat as completed
          setOnboardingStatus("completed");
        } else {
          setOnboardingStatus("not_started");
        }
      } catch (err) {
        console.error("Error checking onboarding status:", err);
        if (!cancelled) {
          setOnboardingStatus("not_started");
        }
      }
    };

    checkOnboarding();
    return () => { cancelled = true; };
  }, [prereqsReady, user, userRole, restaurant]);

  const isLoading = onboardingStatus === "loading";
  const canAccessPanel = !!restaurant;
  const isOnboarded = onboardingStatus === "completed";
  const isManualMode = onboardingStatus === "manual";

  return {
    isLoading,
    onboardingStatus,
    canAccessPanel,
    isOnboarded,
    isManualMode,
    userRole,
    user,
    restaurant,
  };
};
