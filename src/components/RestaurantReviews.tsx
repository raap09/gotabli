import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Star } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profiles: { name: string } | null;
}

interface RestaurantReviewsProps {
  restaurantId: string;
}

const RestaurantReviews = ({ restaurantId }: RestaurantReviewsProps) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("reviews")
        .select("id, rating, comment, created_at, user_id")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!data || data.length === 0) {
        setReviews([]);
        setLoading(false);
        return;
      }

      // Fetch profile names separately (profiles RLS restricts to own profile)
      // We'll show initials or "Cliente" as fallback
      const userIds = [...new Set(data.map((r) => r.user_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, name")
        .in("id", userIds);

      const profileMap = new Map((profiles ?? []).map((p) => [p.id, p.name]));

      setReviews(
        data.map((r) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          created_at: r.created_at,
          profiles: { name: profileMap.get(r.user_id) ?? "Cliente" },
        }))
      );
      setLoading(false);
    };
    fetch();
  }, [restaurantId]);

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (reviews.length === 0) return null;

  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;

  return (
    <div className="mt-8 space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="font-serif text-xl font-semibold">Avaliações</h2>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
          <span className="font-medium">{avg.toFixed(1)}</span>
          <span>({reviews.length})</span>
        </div>
      </div>

      <div className="space-y-3">
        {reviews.map((r) => (
          <div key={r.id} className="rounded-lg border p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {(r.profiles?.name ?? "C")[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium">{r.profiles?.name ?? "Cliente"}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(r.created_at), "dd MMM yyyy", { locale: ptBR })}
                  </p>
                </div>
              </div>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-3.5 w-3.5 ${s <= r.rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`}
                  />
                ))}
              </div>
            </div>
            {r.comment && (
              <p className="mt-2 text-sm text-muted-foreground">{r.comment}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default RestaurantReviews;
