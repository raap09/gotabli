import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, Clock, Users } from "lucide-react";
import { toast } from "sonner";
import { format, differenceInHours, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import ReviewForm from "@/components/ReviewForm";
import { sendReservationEmail } from "@/lib/email";

type ReservationWithRestaurant = {
  id: string;
  date: string;
  time_slot: string;
  people_count: number;
  status: string;
  guest_name: string;
  notes: string | null;
  created_at: string;
  restaurant_id: string;
  restaurants: { name: string; location: string; cancellation_hours: number } | null;
};

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pendente", variant: "secondary" },
  confirmed: { label: "Confirmada", variant: "default" },
  cancelled: { label: "Cancelada", variant: "destructive" },
  no_show: { label: "No-show", variant: "destructive" },
  checked_in: { label: "Check-in", variant: "outline" },
};

const MyReservations = () => {
  const { user } = useAuth();
  const [reservations, setReservations] = useState<ReservationWithRestaurant[]>([]);
  const [reviews, setReviews] = useState<Set<string>>(new Set());
  const [showReviewFor, setShowReviewFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!user) return;
    const [{ data: res }, { data: rev }] = await Promise.all([
      supabase
        .from("reservations")
        .select("id, date, time_slot, people_count, status, guest_name, notes, created_at, restaurant_id, restaurants(name, location, cancellation_hours)")
        .eq("user_id", user.id)
        .order("date", { ascending: false }),
      supabase
        .from("reviews")
        .select("reservation_id")
        .eq("user_id", user.id),
    ]);
    setReservations((res as unknown as ReservationWithRestaurant[]) ?? []);
    setReviews(new Set((rev ?? []).map((r) => r.reservation_id)));
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user]);

  const canCancel = (r: ReservationWithRestaurant) => {
    if (r.status !== "pending" && r.status !== "confirmed") return false;
    const cancellationHours = r.restaurants?.cancellation_hours ?? 2;
    const reservationDateTime = parseISO(`${r.date}T${r.time_slot}`);
    return differenceInHours(reservationDateTime, new Date()) >= cancellationHours;
  };

  const handleCancel = async (r: ReservationWithRestaurant) => {
    if (!canCancel(r)) {
      const hours = r.restaurants?.cancellation_hours ?? 2;
      toast.error(`Cancelamento permitido até ${hours}h antes da reserva`);
      return;
    }
    const { error } = await supabase
      .from("reservations")
      .update({ status: "cancelled" as const })
      .eq("id", r.id);
    if (error) {
      toast.error("Erro ao cancelar reserva");
    } else {
      sendReservationEmail("cancellation", r.id);
      toast.success("Reserva cancelada");
      fetchData();
    }
  };

  const canReview = (r: ReservationWithRestaurant) => {
    return r.status === "checked_in" && !reviews.has(r.id);
  };

  if (loading) {
    return (
      <div className="container py-12">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-12">
      <h1 className="mb-8 font-serif text-3xl font-bold">Minhas Reservas</h1>

      {reservations.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          Você ainda não tem reservas.
        </div>
      ) : (
        <div className="space-y-4">
          {reservations.map((r) => {
            const status = statusMap[r.status] ?? { label: r.status, variant: "secondary" as const };
            return (
              <Card key={r.id}>
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif font-semibold">
                          {r.restaurants?.name ?? "Restaurante"}
                        </h3>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {format(new Date(r.date + "T00:00:00"), "dd 'de' MMMM, yyyy", { locale: ptBR })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />{r.time_slot}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />{r.people_count} pessoas
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {canCancel(r) && (
                        <Button variant="destructive" size="sm" onClick={() => handleCancel(r)}>
                          Cancelar
                        </Button>
                      )}
                      {canReview(r) && (
                        <Button variant="outline" size="sm" onClick={() => setShowReviewFor(showReviewFor === r.id ? null : r.id)}>
                          Avaliar
                        </Button>
                      )}
                    </div>
                  </div>
                  {showReviewFor === r.id && user && (
                    <ReviewForm
                      reservationId={r.id}
                      restaurantId={r.restaurant_id}
                      userId={user.id}
                      onSubmitted={() => {
                        setShowReviewFor(null);
                        fetchData();
                      }}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyReservations;
