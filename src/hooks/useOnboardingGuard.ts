import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

const ONBOARDED_FLAG = "onboarding_completed";

export const markOnboardingComplete = () => {
  localStorage.setItem(ONBOARDED_FLAG, "true");
};

export const useOnboardingGuard = () => {
  const { user, loading: authLoading, userRole } = useAuth();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();

  // Initialize from localStorage to prevent redirect loops
  const [isOnboarded, setIsOnboarded] = useState(() => localStorage.getItem(ONBOARDED_FLAG) === "true");
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  const isApproved = restaurant?.status === "approved";

  useEffect(() => {
    if (userRole === "superadmin" || userRole === "client" || !restaurant) {
      setCheckingOnboarding(false);
      if (userRole === "superadmin") setIsOnboarded(true);
      return;
    }

    if (!isApproved) {
      setCheckingOnboarding(false);
      return;
    }

    // If localStorage already says completed, trust it immediately
    if (localStorage.getItem(ONBOARDED_FLAG) === "true") {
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
          .eq("status", "completed")
          .limit(1)
          .maybeSingle();

        if (session) {
          setIsOnboarded(true);
          localStorage.setItem(ONBOARDED_FLAG, "true");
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
          localStorage.setItem(ONBOARDED_FLAG, "true");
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
