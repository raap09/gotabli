import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Phone, Clock, MessageCircle, CalendarCheck } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

const RestaurantPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState<(Tables<"restaurants"> & { slug?: string }) | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    const fetchBySlug = async () => {
      // slug column exists but isn't in generated types yet — use raw filter
      const { data } = await (supabase
        .from("restaurants")
        .select("*") as any)
        .eq("slug", slug)
        .eq("status", "approved")
        .maybeSingle();
      setRestaurant(data);
      setLoading(false);
    };
    fetchBySlug();
  }, [slug]);

  if (loading) {
    return (
      <div className="container py-12">
        <div className="mx-auto max-w-lg">
          <div className="h-48 animate-pulse rounded-xl bg-muted" />
          <div className="mt-6 h-8 w-2/3 animate-pulse rounded bg-muted" />
          <div className="mt-8 space-y-4">
            <div className="h-16 animate-pulse rounded-xl bg-muted" />
            <div className="h-16 animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center text-muted-foreground">
        Restaurante não encontrado.
      </div>
    );
  }

  const whatsappNumber = restaurant.phone.replace(/\D/g, "");
  const whatsappMessage = encodeURIComponent(
    `Olá! Gostaria de fazer uma reserva no ${restaurant.name}. Pode me ajudar?`
  );
  const whatsappUrl = `https://wa.me/55${whatsappNumber}?text=${whatsappMessage}`;

  return (
    <div className="container py-12">
      <div className="mx-auto max-w-lg">
        {/* Restaurant header */}
        {restaurant.images && restaurant.images.length > 0 ? (
          <div className="aspect-[16/9] overflow-hidden rounded-xl">
            <img
              src={restaurant.images[0]}
              alt={restaurant.name}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="aspect-[16/9] rounded-xl bg-gradient-to-br from-primary/20 to-accent/20" />
        )}

        <div className="mt-6 text-center">
          <h1 className="font-serif text-2xl font-bold">{restaurant.name}</h1>
          <div className="mt-2 flex flex-wrap justify-center gap-3 text-sm text-muted-foreground">
            {restaurant.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {restaurant.location}
              </span>
            )}
            {restaurant.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {restaurant.phone}
              </span>
            )}
          </div>
          {restaurant.description && (
            <p className="mt-3 text-sm text-muted-foreground">{restaurant.description}</p>
          )}
        </div>

        {/* Channel choice */}
        <div className="mt-8 space-y-3">
          <p className="text-center text-sm font-medium text-muted-foreground">
            Como você prefere reservar?
          </p>

          <Card
            className="cursor-pointer transition-shadow hover:shadow-md"
            onClick={() => navigate(`/restaurants/${restaurant.id}`)}
          >
            <CardContent className="flex items-center gap-4 p-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
                <CalendarCheck className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-semibold">Reservar pelo app</p>
                <p className="text-sm text-muted-foreground">
                  Escolha data, horário e confirme na hora
                </p>
              </div>
            </CardContent>
          </Card>

          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
            <Card className="cursor-pointer transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/10">
                  <MessageCircle className="h-6 w-6 text-accent-foreground" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold">Reservar pelo WhatsApp</p>
                  <p className="text-sm text-muted-foreground">
                    Converse diretamente com o restaurante
                  </p>
                </div>
              </CardContent>
            </Card>
          </a>

          <p className="text-center text-xs text-muted-foreground">
            Pelo WhatsApp, a reserva só é confirmada após resposta do restaurante.
          </p>
        </div>
      </div>
    </div>
  );
};

export default RestaurantPublic;
