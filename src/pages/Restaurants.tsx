import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Search, Star } from "lucide-react";
import { Link } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

const Restaurants = () => {
  const [restaurants, setRestaurants] = useState<Tables<"restaurants">[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRestaurants = async () => {
      const { data } = await supabase
        .from("restaurants")
        .select("*")
        .eq("status", "approved")
        .order("name");
      setRestaurants(data ?? []);
      setLoading(false);
    };
    fetchRestaurants();
  }, []);

  const filtered = restaurants.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    r.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold">Restaurantes</h1>
        <p className="mt-2 text-muted-foreground">Encontre e reserve nos melhores restaurantes</p>
      </div>

      <div className="relative mb-8 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome ou localização..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          Nenhum restaurante encontrado.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((restaurant) => (
            <Link key={restaurant.id} to={`/restaurants/${restaurant.id}`}>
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
                  <h3 className="font-serif text-lg font-semibold group-hover:text-primary">
                    {restaurant.name}
                  </h3>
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
          ))}
        </div>
      )}
    </div>
  );
};

export default Restaurants;
