import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

const getFlag = (restaurantId: string) => `onboarding_completed_${restaurantId}`;

export const markOnboardingComplete = (restaurantId?: string) => {
  if (restaurantId) {
    localStorage.setItem(getFlag(restaurantId), "true");
  }
  // Keep legacy flag for backward compat
  localStorage.setItem("onboarding_completed", "true");
};

export const useOnboardingGuard = () => {
  const { user, loading: authLoading, userRole } = useAuth();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();

  const [isOnboarded, setIsOnboarded] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  const isApproved = restaurant?.status === "approved";

  useEffect(() => {
    if (userRole === "superadmin") {
      setIsOnboarded(true);
      setCheckingOnboarding(false);
      return;
    }

    if (userRole === "client" || !restaurant) {
      setCheckingOnboarding(false);
      return;
    }

    if (!isApproved) {
      setCheckingOnboarding(false);
      return;
    }

    // Check restaurant-specific flag first
    if (localStorage.getItem(getFlag(restaurant.id)) === "true") {
      setIsOnboarded(true);
      setCheckingOnboarding(false);
      return;
    }

    const checkOnboarding = async () => {
      try {
        const { data: session } = await supabase
          .from("onboarding_sessions")
          .select("id")
          .eq("establishment_id", restaurant.id)
          .in("status", ["completed", "skipped"])
          .limit(1)
          .maybeSingle();

        if (session) {
          setIsOnboarded(true);
          localStorage.setItem(getFlag(restaurant.id), "true");
          setCheckingOnboarding(false);
          return;
        }

        const { data: config } = await supabase
          .from("establishment_config")
          .select("onboarding_completed")
          .eq("establishment_id", restaurant.id)
          .eq("onboarding_completed", true)
          .limit(1)
          .maybeSingle();

        if (config) {
          setIsOnboarded(true);
          localStorage.setItem(getFlag(restaurant.id), "true");
        } else {
          setIsOnboarded(false);
        }
      } catch (err) {
        console.error("Error checking onboarding status:", err);
        setIsOnboarded(false);
      } finally {
        setCheckingOnboarding(false);
      }
    };

    checkOnboarding();
  }, [restaurant, isApproved, userRole]);

  const isLoading = authLoading || restaurantLoading || checkingOnboarding;

  return { isLoading, isApproved, isOnboarded, userRole, user, restaurant };
};
