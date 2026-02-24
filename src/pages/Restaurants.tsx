import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useFavorites } from "@/hooks/useFavorites";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Search, Heart, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

const Restaurants = () => {
  const { user } = useAuth();
  const { isFavorite, toggle } = useFavorites();
  const [restaurants, setRestaurants] = useState<Tables<"restaurants">[]>([]);
  const [search, setSearch] = useState("");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reservationCounts, setReservationCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    const fetchRestaurants = async () => {
      const { data: restData } = await supabase
        .from("restaurants")
        .select("*")
        .eq("status", "approved");

      if (!restData || restData.length === 0) {
        setRestaurants([]);
        setLoading(false);
        return;
      }

      // Count reservations per restaurant for relevance sorting
      const { data: countData } = await supabase
        .rpc("get_restaurant_reservation_counts");

      const countMap: Record<string, number> = {};
      (countData ?? []).forEach((r: { restaurant_id: string; reservation_count: number }) => {
        countMap[r.restaurant_id] = r.reservation_count;
      });

      // Sort: founders first, then by reservation count descending, then name
      const sorted = restData.sort((a, b) => {
        const aFounder = (a as any).is_founder ? 1 : 0;
        const bFounder = (b as any).is_founder ? 1 : 0;
        if (bFounder !== aFounder) return bFounder - aFounder;
        const diff = (countMap[b.id] || 0) - (countMap[a.id] || 0);
        return diff !== 0 ? diff : a.name.localeCompare(b.name);
      });

      setReservationCounts(countMap);
      setRestaurants(sorted);
      setLoading(false);
    };
    fetchRestaurants();
  }, []);

  const filtered = restaurants.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.location.toLowerCase().includes(search.toLowerCase());
    if (showFavoritesOnly) return matchesSearch && isFavorite(r.id);
    return matchesSearch;
  });

  return (
    <div className="container py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold">Restaurantes</h1>
        <p className="mt-2 text-muted-foreground">Encontre e reserve nos melhores restaurantes</p>
      </div>

      <div className="mb-8 flex items-center gap-3">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou localização..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        {user && (
          <Button
            variant={showFavoritesOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
            className="gap-1"
          >
            <Heart className={`h-4 w-4 ${showFavoritesOnly ? "fill-current" : ""}`} />
            Favoritos
          </Button>
        )}
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          {showFavoritesOnly ? "Nenhum favorito encontrado." : "Nenhum restaurante encontrado."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((restaurant) => (
            <div key={restaurant.id} className="relative">
              {user && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggle(restaurant.id);
                  }}
                  className="absolute right-3 top-3 z-10 rounded-full bg-background/80 p-2 backdrop-blur-sm transition-colors hover:bg-background"
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isFavorite(restaurant.id)
                        ? "fill-red-500 text-red-500"
                        : "text-muted-foreground"
                    }`}
                  />
                </button>
              )}
              <Link to={`/restaurants/${restaurant.id}`}>
                <Card className="group overflow-hidden transition-shadow hover:shadow-lg">
                  {restaurant.images && restaurant.images.length > 0 ? (
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={restaurant.images[0]}
                        alt={restaurant.name}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/10] bg-gradient-to-br from-primary/20 to-accent/20" />
                  )}
                  <CardContent className="p-5">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif text-lg font-semibold group-hover:text-primary">
                        {restaurant.name}
                      </h3>
                      {(reservationCounts[restaurant.id] || 0) > 0 && (
                        <Badge variant="secondary" className="gap-1 text-xs">
                          <TrendingUp className="h-3 w-3" />
                          Popular
                        </Badge>
                      )}
                    </div>
                    <div className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      {restaurant.location || "Sem localização"}
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                      {restaurant.description || "Sem descrição"}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Restaurants;
