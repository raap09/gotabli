import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ArrowLeft, CalendarDays, Users, XCircle, UserX, UserCheck, CalendarIcon } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { format, startOfMonth, endOfMonth, subDays, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;

const dayLabels: Record<string, string> = {
  "0": "Dom", "1": "Seg", "2": "Ter", "3": "Qua", "4": "Qui", "5": "Sex", "6": "Sáb",
};

const hourSlots = Array.from({ length: 15 }, (_, i) => {
  const h = i + 8;
  return `${h.toString().padStart(2, "0")}:00`;
});

const RestaurantAnalytics = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState<Date>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date>(endOfMonth(new Date()));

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
    const start = format(startDate, "yyyy-MM-dd");
    const end = format(endDate, "yyyy-MM-dd");

    supabase
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .gte("date", start)
      .lte("date", end)
      .then(({ data }) => setReservations(data ?? []));
  }, [restaurant, startDate, endDate]);

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Restaurante não encontrado.</div>;
  }

  // Summary
  const total = reservations.length;
  const confirmed = reservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length;
  const cancelled = reservations.filter((r) => r.status === "cancelled").length;
  const noShows = reservations.filter((r) => r.status === "no_show").length;
  const checkedIn = reservations.filter((r) => r.status === "checked_in").length;

  // Charts data
  const dayData = Object.keys(dayLabels).map((d) => {
    const count = reservations.filter((r) => new Date(r.date + "T00:00:00").getDay().toString() === d && r.status !== "cancelled").length;
    return { name: dayLabels[d], reservas: count };
  });

  const hourData = hourSlots.map((slot) => {
    const hour = slot.split(":")[0];
    const count = reservations.filter((r) => r.time_slot.startsWith(hour) && r.status !== "cancelled").length;
    return { name: slot, reservas: count };
  });

  const barColor = "hsl(var(--primary))";

  // Daily trend
  const dailyTrend = eachDayOfInterval({ start: startDate, end: endDate }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const count = reservations.filter((r) => r.date === key && r.status !== "cancelled").length;
    return { name: format(day, "dd/MM"), reservas: count };
  });

  const presets = [
    { label: "Este mês", fn: () => { setStartDate(startOfMonth(new Date())); setEndDate(endOfMonth(new Date())); } },
    { label: "Últimos 7 dias", fn: () => { setStartDate(subDays(new Date(), 6)); setEndDate(new Date()); } },
    { label: "Últimos 30 dias", fn: () => { setStartDate(subDays(new Date(), 29)); setEndDate(new Date()); } },
  ];

  return (
    <div className="container py-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link to="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Voltar ao painel
          </Link>
          <h1 className="font-serif text-3xl font-bold">Relatórios — {restaurant.name}</h1>
          <p className="text-muted-foreground">
            {format(startDate, "dd/MM/yyyy")} — {format(endDate, "dd/MM/yyyy")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {presets.map((p) => (
            <Button key={p.label} variant="outline" size="sm" onClick={p.fn}>{p.label}</Button>
          ))}

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("justify-start text-left font-normal")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                Início
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={startDate}
                onSelect={(d) => d && setStartDate(d)}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
                locale={ptBR}
              />
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("justify-start text-left font-normal")}>
                <CalendarIcon className="mr-2 h-4 w-4" />
                Fim
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="single"
                selected={endDate}
                onSelect={(d) => d && setEndDate(d)}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
                locale={ptBR}
              />
            </PopoverContent>
          </Popover>
        </div>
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
            <UserCheck className="h-5 w-5 text-primary" />
            <div><p className="text-2xl font-bold">{confirmed}</p><p className="text-xs text-muted-foreground">Confirmadas</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Users className="h-5 w-5 text-primary" />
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
            <UserX className="h-5 w-5 text-destructive" />
            <div><p className="text-2xl font-bold">{noShows}</p><p className="text-xs text-muted-foreground">No-shows</p></div>
          </CardContent>
        </Card>
      </div>

      {/* Daily trend */}
      <Card className="mb-8">
        <CardHeader><CardTitle className="font-serif text-lg">Tendência diária de reservas</CardTitle></CardHeader>
        <CardContent>
          {total === 0 ? (
            <p className="py-12 text-center text-muted-foreground">Sem dados para este período</p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={dailyTrend}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={Math.max(0, Math.floor(dailyTrend.length / 10))} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="reservas" stroke={barColor} strokeWidth={2} dot={dailyTrend.length <= 31} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="font-serif text-lg">Ocupação por dia da semana</CardTitle></CardHeader>
          <CardContent>
            {total === 0 ? (
              <p className="py-12 text-center text-muted-foreground">Sem dados para este período</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dayData}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="reservas" radius={[4, 4, 0, 0]}>
                    {dayData.map((_, i) => <Cell key={i} fill={barColor} />)}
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
              <p className="py-12 text-center text-muted-foreground">Sem dados para este período</p>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={hourData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={1} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="reservas" radius={[4, 4, 0, 0]}>
                    {hourData.map((_, i) => <Cell key={i} fill={barColor} />)}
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
