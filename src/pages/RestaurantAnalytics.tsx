import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ArrowLeft, CalendarDays, Users, XCircle, UserX, UserCheck, CalendarIcon, Info, Percent } from "lucide-react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { format, startOfMonth, endOfMonth, subDays, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { useOccupancyAnalytics } from "@/hooks/useOccupancyAnalytics";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;

const dayLabels: Record<string, string> = {
  "0": "Dom", "1": "Seg", "2": "Ter", "3": "Qua", "4": "Qui", "5": "Sex", "6": "Sáb",
};

const MODE_LABELS: Record<string, { label: string; description: string }> = {
  tables: { label: "Controle por mesas", description: "Ocupação medida por mesa. Cada reserva está associada a uma mesa específica." },
  environments: { label: "Controle por ambientes", description: "Ocupação medida por ambiente. Capacidade controlada pelo limite máximo de cada ambiente." },
  establishment: { label: "Controle global", description: "Ocupação medida pelo limite total do estabelecimento por horário." },
};

const RestaurantAnalytics = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [tables, setTables] = useState<Tables<"tables">[]>([]);
  const [environments, setEnvironments] = useState<(Tables<"environments"> & { max_capacity?: number | null })[]>([]);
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
      if (r) {
        const [{ data: tbl }, { data: env }] = await Promise.all([
          supabase.from("tables").select("*").eq("restaurant_id", r.id).eq("is_available", true).order("table_number"),
          supabase.from("environments").select("*").eq("restaurant_id", r.id).eq("is_active", true).order("name"),
        ]);
        setTables(tbl ?? []);
        setEnvironments(env ?? []);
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

  const occupancy = useOccupancyAnalytics({
    reservations,
    tables,
    environments,
    maxCapacityPerSlot: (restaurant as any)?.max_capacity_per_slot ?? null,
    tableDurationMinutes: restaurant?.table_duration_minutes ?? 120,
  });

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Restaurante não encontrado.</div>;
  }

  // Summary stats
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

  const dailyTrend = eachDayOfInterval({ start: startDate, end: endDate }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const count = reservations.filter((r) => r.date === key && r.status !== "cancelled").length;
    return { name: format(day, "dd/MM"), reservas: count };
  });

  const barColor = "hsl(var(--primary))";
  const modeInfo = MODE_LABELS[occupancy.mode];

  const presets = [
    { label: "Este mês", fn: () => { setStartDate(startOfMonth(new Date())); setEndDate(endOfMonth(new Date())); } },
    { label: "Últimos 7 dias", fn: () => { setStartDate(subDays(new Date(), 6)); setEndDate(new Date()); } },
    { label: "Últimos 30 dias", fn: () => { setStartDate(subDays(new Date(), 29)); setEndDate(new Date()); } },
  ];

  // Slot occupancy chart data
  const slotChartData = occupancy.slotOccupancy.map((s) => ({
    name: s.slot,
    ocupação: s.occupied,
    capacidade: s.capacity,
    taxa: s.rate,
  }));

  return (
    <div className="container py-12">
      {/* Header */}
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
              <Button variant="outline" size="sm"><CalendarIcon className="mr-2 h-4 w-4" />Início</Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar mode="single" selected={startDate} onSelect={(d) => d && setStartDate(d)} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm"><CalendarIcon className="mr-2 h-4 w-4" />Fim</Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar mode="single" selected={endDate} onSelect={(d) => d && setEndDate(d)} initialFocus className="p-3 pointer-events-auto" locale={ptBR} />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Mode indicator */}
      <Card className="mb-6 border-primary/20 bg-primary/5">
        <CardContent className="flex items-start gap-3 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold">
              Modo de ocupação: <Badge variant="secondary">{modeInfo.label}</Badge>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{modeInfo.description}</p>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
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
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Percent className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{occupancy.overallRate != null ? `${occupancy.overallRate}%` : "—"}</p>
              <p className="text-xs text-muted-foreground">Ocupação geral</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* People served */}
      <Card className="mb-8">
        <CardContent className="flex items-center gap-3 p-5">
          <Users className="h-5 w-5 text-primary" />
          <div>
            <p className="text-2xl font-bold">{occupancy.totalPeopleServed}</p>
            <p className="text-xs text-muted-foreground">Total de pessoas atendidas no período (reservas confirmadas/check-in)</p>
          </div>
        </CardContent>
      </Card>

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

      {/* Occupancy by slot */}
      {slotChartData.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="font-serif text-lg">
              Ocupação por horário
              {occupancy.mode === "tables" && <span className="ml-2 text-sm font-normal text-muted-foreground">(mesas ocupadas)</span>}
              {occupancy.mode === "environments" && <span className="ml-2 text-sm font-normal text-muted-foreground">(pessoas)</span>}
              {occupancy.mode === "establishment" && <span className="ml-2 text-sm font-normal text-muted-foreground">(ocupação global)</span>}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={slotChartData}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value: number, name: string) => {
                    if (name === "ocupação") return [value, occupancy.mode === "tables" ? "Mesas ocupadas" : "Pessoas"];
                    if (name === "capacidade") return [value, "Capacidade"];
                    return [value, name];
                  }}
                />
                <Bar dataKey="ocupação" radius={[4, 4, 0, 0]}>
                  {slotChartData.map((_, i) => <Cell key={i} fill={barColor} />)}
                </Bar>
                {slotChartData.some((d) => d.capacidade != null) && (
                  <Bar dataKey="capacidade" radius={[4, 4, 0, 0]} opacity={0.2}>
                    {slotChartData.map((_, i) => <Cell key={i} fill={barColor} />)}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* MODE-SPECIFIC: Table occupancy */}
      {occupancy.mode === "tables" && occupancy.tableOccupancy.length > 0 && (
        <Card className="mb-8">
          <CardHeader><CardTitle className="font-serif text-lg">Ocupação por mesa</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4">Mesa</th>
                    {environments.length > 0 && <th className="pb-2 pr-4">Ambiente</th>}
                    <th className="pb-2 pr-4">Capacidade</th>
                    <th className="pb-2 pr-4">Reservas</th>
                    <th className="pb-2">Pessoas atendidas</th>
                  </tr>
                </thead>
                <tbody>
                  {occupancy.tableOccupancy.map((t) => (
                    <tr key={t.tableId} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{t.tableNumber}</td>
                      {environments.length > 0 && (
                        <td className="py-2 pr-4">{environments.find((e) => e.id === t.environmentId)?.name ?? "—"}</td>
                      )}
                      <td className="py-2 pr-4">{t.capacity}</td>
                      <td className="py-2 pr-4">{t.reservationCount}</td>
                      <td className="py-2">{t.totalPeople}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* MODE-SPECIFIC: Environment occupancy (both tables+env and pure env modes) */}
      {occupancy.environmentOccupancy.length > 0 && (
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="font-serif text-lg">Ocupação por ambiente</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 pr-4">Ambiente</th>
                    <th className="pb-2 pr-4">{occupancy.mode === "tables" ? "Capacidade (mesas)" : "Capacidade máx."}</th>
                    <th className="pb-2 pr-4">Reservas</th>
                    <th className="pb-2 pr-4">Pessoas</th>
                    <th className="pb-2">Taxa</th>
                  </tr>
                </thead>
                <tbody>
                  {occupancy.environmentOccupancy.map((e) => (
                    <tr key={e.envId} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-medium">{e.name}</td>
                      <td className="py-2 pr-4">{e.maxCapacity ?? "Sem limite"}</td>
                      <td className="py-2 pr-4">{e.reservationCount}</td>
                      <td className="py-2 pr-4">{e.totalPeople}</td>
                      <td className="py-2">{e.rate != null ? `${e.rate}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Day of week chart */}
      <div className="grid gap-8 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="font-serif text-lg">Reservas por dia da semana</CardTitle></CardHeader>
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

        {/* Info card about mode */}
        <Card>
          <CardHeader><CardTitle className="font-serif text-lg">Sobre as métricas</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p><strong className="text-foreground">Modo ativo:</strong> {modeInfo.label}</p>
            <p>{modeInfo.description}</p>
            <ul className="list-inside list-disc space-y-1">
              <li>Apenas reservas confirmadas e check-ins são contabilizadas na ocupação</li>
              <li>Reservas canceladas e no-shows não entram no cálculo de ocupação</li>
              {occupancy.mode === "tables" && <li>A taxa de ocupação reflete mesas utilizadas vs. disponíveis por horário</li>}
              {occupancy.mode === "environments" && <li>A taxa reflete pessoas reservadas vs. capacidade máxima dos ambientes</li>}
              {occupancy.mode === "establishment" && (
                occupancy.overallRate != null
                  ? <li>A taxa reflete pessoas reservadas vs. capacidade total configurada ({(restaurant as any)?.max_capacity_per_slot}/horário)</li>
                  : <li>Configure a capacidade máxima por horário nas configurações para ver a taxa de ocupação</li>
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RestaurantAnalytics;
