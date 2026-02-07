import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Tables } from "@/integrations/supabase/types";

export const useUserRestaurant = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const fetch = async () => {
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
      setLoading(false);
    };

    fetch();
  }, [user, userRole]);

  return { restaurant, loading, hasRestaurant: !!restaurant };
};
