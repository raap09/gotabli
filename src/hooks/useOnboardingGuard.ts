import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

export const useOnboardingGuard = () => {
  const { user, loading: authLoading, userRole } = useAuth();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);

  const isApproved = restaurant?.status === "approved";

  useEffect(() => {
    // Superadmins and clients skip onboarding check
    if (userRole === "superadmin" || userRole === "client" || !restaurant) {
      setCheckingOnboarding(false);
      if (userRole === "superadmin") setIsOnboarded(true);
      return;
    }

    if (!isApproved) {
      setCheckingOnboarding(false);
      return;
    }

    const checkOnboarding = async () => {
      try {
        // Check onboarding_sessions for completed status
        const { data: session } = await supabase
          .from("onboarding_sessions")
          .select("id")
          .eq("establishment_id", restaurant.id)
          .eq("status", "completed")
          .limit(1)
          .maybeSingle();

        if (session) {
          setIsOnboarded(true);
          setCheckingOnboarding(false);
          return;
        }

        // Check establishment_config for onboarding_completed
        const { data: config } = await supabase
          .from("establishment_config")
          .select("onboarding_completed")
          .eq("establishment_id", restaurant.id)
          .eq("onboarding_completed", true)
          .limit(1)
          .maybeSingle();

        setIsOnboarded(!!config);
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
