import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

export const useOnboardingGuard = () => {
  const { user, loading: authLoading, userRole } = useAuth();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();

  const [isOnboarded, setIsOnboarded] = useState(false);
  const [isManualMode, setIsManualMode] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  const isApproved = restaurant?.status === "approved";
  const isPending = restaurant?.status === "pending";
  const isRejected = restaurant?.status === "rejected" || restaurant?.status === "suspended";
  const canAccessPanel = isApproved || isPending;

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

    if (!canAccessPanel) {
      setCheckingOnboarding(false);
      return;
    }

    const checkOnboarding = async () => {
      try {
        const { data: sessions } = await supabase
          .from("onboarding_sessions")
          .select("status")
          .eq("establishment_id", restaurant.id);

        const list = sessions || [];
        const hasCompleted = list.some(s => s.status === "completed");
        const hasSkipped = list.some(s => s.status === "skipped");

        setIsOnboarded(hasCompleted);
        setIsManualMode(!hasCompleted && hasSkipped);
      } catch (err) {
        console.error("Error checking onboarding status:", err);
        setIsOnboarded(false);
        setIsManualMode(false);
      } finally {
        setCheckingOnboarding(false);
      }
    };

    checkOnboarding();
  }, [restaurant, canAccessPanel, userRole]);

  const isLoading = authLoading || restaurantLoading || checkingOnboarding;

  return { isLoading, isApproved, isPending, isRejected, canAccessPanel, isOnboarded, isManualMode, userRole, user, restaurant };
};
