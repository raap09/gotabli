import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, CalendarDays, Users, XCircle, UserX, UserCheck } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;

const dayLabels: Record<string, string> = {
  "0": "Dom", "1": "Seg", "2": "Ter", "3": "Qua", "4": "Qui", "5": "Sex", "6": "Sáb",
};

const hourSlots = Array.from({ length: 15 }, (_, i) => {
  const h = i + 8; // 08:00 to 22:00
  return `${h.toString().padStart(2, "0")}:00`;
});

const RestaurantAnalytics = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState("0");

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      let r: Tables<"restaurants"> | null = null;
      if (userRole === "superadmin") {
        const { data } = await supabase.from("restaurants").select("*").limit(1).maybeSingle();
        r = data;
      } else {
        const { data } = await supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
        r = data;
      }
      setRestaurant(r);
      setLoading(false);
    };
    fetch();
  }, [user, userRole]);

  useEffect(() => {
    if (!restaurant) return;
    const offset = parseInt(monthOffset);
    const ref = subMonths(new Date(), offset);
    const start = format(startOfMonth(ref), "yyyy-MM-dd");
    const end = format(endOfMonth(ref), "yyyy-MM-dd");

    supabase
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .gte("date", start)
      .lte("date", end)
      .then(({ data }) => setReservations(data ?? []));
  }, [restaurant, monthOffset]);

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Restaurante não encontrado.</div>;
  }

  const offset = parseInt(monthOffset);
  const refDate = subMonths(new Date(), offset);
  const monthLabel = format(refDate, "MMMM yyyy", { locale: ptBR });

  // Monthly summary
  const total = reservations.length;
  const confirmed = reservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length;
  const cancelled = reservations.filter((r) => r.status === "cancelled").length;
  const noShows = reservations.filter((r) => r.status === "no_show").length;
  const checkedIn = reservations.filter((r) => r.status === "checked_in").length;

  // Occupancy by day of week
  const dayData = Object.keys(dayLabels).map((d) => {
    const count = reservations.filter((r) => new Date(r.date + "T00:00:00").getDay().toString() === d && r.status !== "cancelled").length;
    return { name: dayLabels[d], reservas: count };
  });

  // Occupancy by hour
  const hourData = hourSlots.map((slot) => {
    const hour = slot.split(":")[0];
    const count = reservations.filter((r) => r.time_slot.startsWith(hour) && r.status !== "cancelled").length;
    return { name: slot, reservas: count };
  });

  const barColor = "hsl(var(--primary))";

  return (
    <div className="container py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <Link to="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Voltar ao painel
          </Link>
          <h1 className="font-serif text-3xl font-bold">Relatórios — {restaurant.name}</h1>
          <p className="text-muted-foreground capitalize">{monthLabel}</p>
        </div>
        <Select value={monthOffset} onValueChange={setMonthOffset}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            {[0, 1, 2, 3, 4, 5].map((m) => (
              <SelectItem key={m} value={m.toString()}>
                {format(subMonths(new Date(), m), "MMMM yyyy", { locale: ptBR })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <CalendarDays className="h-5 w-5 text-primary" />
            <div><p className="text-2xl font-bold">{total}</p><p className="text-xs text-muted-foreground">Total</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <UserCheck className="h-5 w-5 text-green-600" />
            <div><p className="text-2xl font-bold">{confirmed}</p><p className="text-xs text-muted-foreground">Confirmadas</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Users className="h-5 w-5 text-blue-600" />
            <div><p className="text-2xl font-bold">{checkedIn}</p><p className="text-xs text-muted-foreground">Check-ins</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <XCircle className="h-5 w-5 text-destructive" />
            <div><p className="text-2xl font-bold">{cancelled}</p><p className="text-xs text-muted-foreground">Canceladas</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <UserX className="h-5 w-5 text-orange-600" />
            <div><p className="text-2xl font-bold">{noShows}</p><p className="text-xs text-muted-foreground">No-shows</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="font-serif text-lg">Ocupação por dia da semana</CardTitle></CardHeader>
          <CardContent>
            {total === 0 ? (
              <p className="py-12 text-center text-muted-foreground">Sem dados para este mês</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dayData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="reservas" radius={[4, 4, 0, 0]}>
                    {dayData.map((_, i) => (
                      <Cell key={i} fill={barColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="font-serif text-lg">Ocupação por faixa horária</CardTitle></CardHeader>
          <CardContent>
            {total === 0 ? (
              <p className="py-12 text-center text-muted-foreground">Sem dados para este mês</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={hourData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={1} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="reservas" radius={[4, 4, 0, 0]}>
                    {hourData.map((_, i) => (
                      <Cell key={i} fill={barColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RestaurantAnalytics;
