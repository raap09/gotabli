import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useFavorites() {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setFavoriteIds(new Set());
      setLoading(false);
      return;
    }
    const fetch = async () => {
      const { data } = await supabase
        .from("favorites")
        .select("restaurant_id")
        .eq("user_id", user.id);
      setFavoriteIds(new Set((data ?? []).map((f) => f.restaurant_id)));
      setLoading(false);
    };
    fetch();
  }, [user]);

  const toggle = useCallback(
    async (restaurantId: string) => {
      if (!user) return;
      const isFav = favoriteIds.has(restaurantId);
      if (isFav) {
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(restaurantId);
          return next;
        });
        await supabase
          .from("favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("restaurant_id", restaurantId);
      } else {
        setFavoriteIds((prev) => new Set(prev).add(restaurantId));
        await supabase
          .from("favorites")
          .insert({ user_id: user.id, restaurant_id: restaurantId });
      }
    },
    [user, favoriteIds]
  );

  const isFavorite = useCallback(
    (restaurantId: string) => favoriteIds.has(restaurantId),
    [favoriteIds]
  );

  return { favoriteIds, isFavorite, toggle, loading };
}
