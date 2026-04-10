import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Tables } from "@/integrations/supabase/types";

export const useUserRestaurant = () => {
  const { user, userRole, loading: authLoading } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);
  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    // Still waiting for auth or role to resolve
    if (authLoading || (!!user && userRole === null)) {
      setLoading(true);
      return;
    }

    // No user → clear and stop
    if (!user) {
      setRestaurant(null);
      setLoading(false);
      prevUserIdRef.current = null;
      return;
    }

    // User changed → clear stale data and set loading together
    if (prevUserIdRef.current !== user.id) {
      setRestaurant(null);
      setLoading(true);
      prevUserIdRef.current = user.id;
    }

    const fetchRestaurant = async () => {
      setLoading(true);
      try {
        if (userRole === "superadmin") {
          const { data } = await supabase
            .from("restaurants")
            .select("*")
            .limit(1)
            .maybeSingle();
          setRestaurant(data);
        } else {
          const { data } = await supabase
            .from("restaurants")
            .select("*")
            .eq("owner_user_id", user.id)
            .maybeSingle();
          setRestaurant(data);
        }
      } catch (err) {
        console.error("Error fetching restaurant:", err);
        setRestaurant(null);
      } finally {
        setLoading(false);
      }
    };

    fetchRestaurant();
  }, [user, userRole, authLoading]);

  return { restaurant, loading, hasRestaurant: !!restaurant };
};
