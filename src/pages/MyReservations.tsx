import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, Clock, Users, MapPin } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type ReservationWithRestaurant = {
  id: string;
  date: string;
  time_slot: string;
  people_count: number;
  status: string;
  guest_name: string;
  notes: string | null;
  created_at: string;
  restaurants: { name: string; location: string } | null;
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
  const [loading, setLoading] = useState(true);

  const fetchReservations = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("reservations")
      .select("id, date, time_slot, people_count, status, guest_name, notes, created_at, restaurants(name, location)")
      .eq("user_id", user.id)
      .order("date", { ascending: false });
    setReservations((data as unknown as ReservationWithRestaurant[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    fetchReservations();
  }, [user]);

  const handleCancel = async (id: string) => {
    const { error } = await supabase
      .from("reservations")
      .update({ status: "cancelled" as const })
      .eq("id", id);
    if (error) {
      toast.error("Erro ao cancelar reserva");
    } else {
      toast.success("Reserva cancelada");
      fetchReservations();
    }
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
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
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
                  {(r.status === "pending" || r.status === "confirmed") && (
                    <Button variant="destructive" size="sm" onClick={() => handleCancel(r.id)}>
                      Cancelar
                    </Button>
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
