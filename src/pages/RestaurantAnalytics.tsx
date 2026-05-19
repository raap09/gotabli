import { useEffect, useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { trackEvent } from "@/lib/analytics";
import { parseLocalDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  ArrowLeft, CalendarDays, Users, XCircle, UserX, UserCheck,
  ChevronLeft, ChevronRight, Info, Percent, TrendingUp, TrendingDown, Minus, Filter,
} from "lucide-react";
import {
  BarChart, Bar, ComposedChart, LineChart, Line, XAxis, YAxis,
  Tooltip as RechartsTooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, subDays,
  subWeeks, subMonths, addDays, addWeeks, addMonths, eachDayOfInterval,
  startOfDay, endOfDay, isAfter,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { useOccupancyAnalytics } from "@/hooks/useOccupancyAnalytics";
import GuaranteeFinancialReport from "@/components/GuaranteeFinancialReport";
import GuaranteeMetricsPanel from "@/components/GuaranteeMetricsPanel";
import ExperienceAnalytics from "@/components/ExperienceAnalytics";
import ReservationHeatmap from "@/components/superadmin/ReservationHeatmap";
import { useSubscription } from "@/hooks/useSubscription";
import { Shield, Lock } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;
type PeriodMode = "daily" | "weekly" | "monthly" | "custom";

const dayLabels: Record<string, string> = {
  "0": "Dom", "1": "Seg", "2": "Ter", "3": "Qua", "4": "Qui", "5": "Sex", "6": "Sáb",
};

const MODE_LABELS: Record<string, { label: string; description: string }> = {
  tables: { label: "Controle por mesas", description: "Ocupação medida por mesa." },
  environments: { label: "Controle por ambientes", description: "Ocupação medida por ambiente." },
  establishment: { label: "Controle global", description: "Ocupação medida pelo limite total por horário." },
};

const getPeriodRange = (mode: PeriodMode, anchor: Date, customRange?: { start: Date; end: Date }): { start: Date; end: Date } => {
  switch (mode) {
    case "daily":
      return { start: startOfDay(anchor), end: endOfDay(anchor) };
    case "weekly":
      return { start: startOfWeek(anchor, { weekStartsOn: 1 }), end: endOfWeek(anchor, { weekStartsOn: 1 }) };
    case "monthly":
      return { start: startOfMonth(anchor), end: endOfMonth(anchor) };
    case "custom":
      return customRange ?? { start: startOfDay(anchor), end: endOfDay(anchor) };
  }
};

const getPeriodLabel = (mode: PeriodMode, anchor: Date, customRange?: { start: Date; end: Date }): string => {
  switch (mode) {
    case "daily":
      return format(anchor, "EEEE, dd 'de' MMMM", { locale: ptBR });
    case "weekly": {
      const { start, end } = getPeriodRange(mode, anchor);
      return `${format(start, "dd/MM")} — ${format(end, "dd/MM/yyyy")}`;
    }
    case "monthly":
      return format(anchor, "MMMM 'de' yyyy", { locale: ptBR });
    case "custom":
      if (customRange) return `${format(customRange.start, "dd/MM/yyyy")} — ${format(customRange.end, "dd/MM/yyyy")}`;
      return "Selecione um período";
  }
};

const navigatePeriod = (mode: PeriodMode, anchor: Date, direction: -1 | 1): Date => {
  switch (mode) {
    case "daily": return direction === -1 ? subDays(anchor, 1) : addDays(anchor, 1);
    case "weekly": return direction === -1 ? subWeeks(anchor, 1) : addWeeks(anchor, 1);
    case "monthly": return direction === -1 ? subMonths(anchor, 1) : addMonths(anchor, 1);
    case "custom": return anchor; // no navigation for custom
  }
};

const RestaurantAnalytics = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [prevReservations, setPrevReservations] = useState<ReservationRow[]>([]);
  const [tables, setTables] = useState<Tables<"tables">[]>([]);
  const [environments, setEnvironments] = useState<(Tables<"environments"> & { max_capacity?: number | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
  const [anchor, setAnchor] = useState<Date>(new Date());
  const [customStart, setCustomStart] = useState<Date | undefined>(undefined);
  const [customEnd, setCustomEnd] = useState<Date | undefined>(undefined);
  const [hasGuaranteeHistory, setHasGuaranteeHistory] = useState(false);
  const { addons, restaurantAddons } = useSubscription(restaurant?.id ?? null);
  const guaranteeAddonActive = restaurantAddons.some(
    (ra) => ra.status !== "cancelled" && addons.find((a) => a.id === ra.addon_id)?.slug === "guarantee-fee",
  );

  useEffect(() => {
    if (!restaurant?.id) return;
    supabase
      .from("guarantee_transactions")
      .select("id", { count: "exact", head: true })
      .eq("restaurant_id", restaurant.id)
      .then(({ count }) => setHasGuaranteeHistory((count ?? 0) > 0));
  }, [restaurant?.id]);

  const customRange = useMemo(() => {
    if (customStart && customEnd) return { start: startOfDay(customStart), end: endOfDay(customEnd) };
    return undefined;
  }, [customStart, customEnd]);

  const { start: startDate, end: endDate } = useMemo(() => getPeriodRange(periodMode, anchor, customRange), [periodMode, anchor, customRange]);
  const prevRange = useMemo(() => {
    if (periodMode === "custom" && customRange) {
      const diff = Math.ceil((customRange.end.getTime() - customRange.start.getTime()) / (1000 * 60 * 60 * 24));
      return { start: subDays(customRange.start, diff), end: subDays(customRange.start, 1) };
    }
    const prevAnchor = navigatePeriod(periodMode, anchor, -1);
    return getPeriodRange(periodMode, prevAnchor);
  }, [periodMode, anchor, customRange]);

  useEffect(() => {
    if (!user) return;
    trackEvent({ eventType: "analytics_accessed", category: "navigation" });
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
    const s = format(startDate, "yyyy-MM-dd");
    const e = format(endDate, "yyyy-MM-dd");
    const ps = format(prevRange.start, "yyyy-MM-dd");
    const pe = format(prevRange.end, "yyyy-MM-dd");
    Promise.all([
      supabase.from("reservations").select("*").eq("restaurant_id", restaurant.id).gte("date", s).lte("date", e),
      supabase.from("reservations").select("*").eq("restaurant_id", restaurant.id).gte("date", ps).lte("date", pe),
    ]).then(([{ data: curr }, { data: prev }]) => {
      setReservations(curr ?? []);
      setPrevReservations(prev ?? []);
    });
  }, [restaurant, startDate, endDate, prevRange]);

  const occupancy = useOccupancyAnalytics({
    reservations,
    tables,
    environments,
    maxCapacityPerSlot: (restaurant as any)?.max_capacity_per_slot ?? null,
    tableDurationMinutes: restaurant?.table_duration_minutes ?? 120,
  });

  const handlePeriodChange = useCallback((mode: PeriodMode) => {
    setPeriodMode(mode);
    if (mode !== "custom") {
      setAnchor(new Date());
      setCustomStart(undefined);
      setCustomEnd(undefined);
    } else {
      // Default custom range: last 30 days
      setCustomStart(subDays(new Date(), 30));
      setCustomEnd(new Date());
    }
  }, []);

  const canGoForward = !isAfter(startDate, new Date());

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }
  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Restaurante não encontrado.</div>;
  }

  const total = reservations.length;
  const confirmed = reservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length;
  const cancelled = reservations.filter((r) => r.status === "cancelled").length;
  const noShows = reservations.filter((r) => r.status === "no_show").length;
  const checkedIn = reservations.filter((r) => r.status === "checked_in").length;

  const prevTotal = prevReservations.length;
  const prevConfirmed = prevReservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length;
  const prevCancelled = prevReservations.filter((r) => r.status === "cancelled").length;
  const prevNoShows = prevReservations.filter((r) => r.status === "no_show").length;

  const pctChange = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 100);
  };

  const TrendBadge = ({ curr, prev, invertColor = false }: { curr: number; prev: number; invertColor?: boolean }) => {
    const change = pctChange(curr, prev);
    if (change === 0) return <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"><Minus className="h-3 w-3" /> 0%</span>;
    const isPositive = change > 0;
    const color = invertColor
      ? (isPositive ? "text-destructive" : "text-green-600")
      : (isPositive ? "text-green-600" : "text-destructive");
    const Icon = isPositive ? TrendingUp : TrendingDown;
    return <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${color}`}><Icon className="h-3 w-3" />{Math.abs(change)}%</span>;
  };

  // Charts
  const activeRes = reservations.filter((r) => r.status !== "cancelled");

  const dayData = Object.keys(dayLabels).map((d) => ({
    name: dayLabels[d],
    reservas: activeRes.filter((r) => parseLocalDate(r.date).getDay().toString() === d).length,
  }));

  const hourData = (() => {
    const counts: Record<string, number> = {};
    activeRes.forEach((r) => {
      const hour = r.time_slot?.split(":")[0] ?? "?";
      counts[hour] = (counts[hour] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([hour, count]) => ({ hour: `${hour}h`, count }))
      .sort((a, b) => a.hour.localeCompare(b.hour));
  })();

  const dailyTrend = eachDayOfInterval({ start: startDate, end: endDate }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const count = reservations.filter((r) => r.date === key && r.status !== "cancelled").length;
    return { name: (periodMode === "monthly" || periodMode === "custom") ? format(day, "dd/MM") : format(day, "EEE dd", { locale: ptBR }), reservas: count };
  });

  const statusData = [
    { name: "Confirmadas", value: confirmed, color: "hsl(var(--primary))" },
    { name: "Canceladas", value: cancelled, color: "hsl(var(--destructive))" },
    { name: "No-show", value: noShows, color: "hsl(30, 90%, 50%)" },
    { name: "Check-in", value: checkedIn, color: "hsl(142, 71%, 45%)" },
  ].filter((d) => d.value > 0);

  const barColor = "hsl(var(--primary))";
  const modeInfo = MODE_LABELS[occupancy.mode];

  const slotChartData = occupancy.slotOccupancy.map((s) => ({
    name: s.slot,
    ocupação: s.occupied,
    capacidade: s.capacity,
    taxa: s.rate,
  }));

  return (
    <div className="container py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1C1C1C]">Analytics e Relatórios</h1>
        </div>
        <div className="flex items-center gap-2">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="gap-1 text-xs">
                  <Info className="h-3 w-3" />{modeInfo.label}
                </Badge>
              </TooltipTrigger>
              <TooltipContent><p className="max-w-xs text-xs">{modeInfo.description}</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Section tabs */}
      <Tabs defaultValue="geral" className="mb-6">
        <TabsList>
          <TabsTrigger value="geral">Visão geral</TabsTrigger>
          <TabsTrigger value="garantia" className="gap-1.5">
            Garantia
            {!guaranteeAddonActive && !hasGuaranteeHistory && (
              <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[10px]">Add-on</Badge>
            )}
            {!guaranteeAddonActive && hasGuaranteeHistory && (
              <Badge variant="outline" className="ml-1 h-4 px-1.5 text-[10px]">Histórico</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="mt-6 space-y-0">
       {/* Period selector */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={periodMode} onValueChange={(v) => handlePeriodChange(v as PeriodMode)}>
          <TabsList>
            <TabsTrigger value="daily">Diário</TabsTrigger>
            <TabsTrigger value="weekly">Semanal</TabsTrigger>
            <TabsTrigger value="monthly">Mensal</TabsTrigger>
            <TabsTrigger value="custom" className="gap-1">
              <Filter className="h-3 w-3" /> Personalizado
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {periodMode !== "custom" ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => setAnchor(navigatePeriod(periodMode, anchor, -1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[180px] text-center text-sm font-medium capitalize">
              {getPeriodLabel(periodMode, anchor)}
            </span>
            <Button variant="outline" size="icon" className="h-8 w-8" disabled={!canGoForward} onClick={() => setAnchor(navigatePeriod(periodMode, anchor, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => setAnchor(new Date())}>Hoje</Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="text-xs gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {customStart ? format(customStart, "dd/MM/yyyy") : "Início"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={customStart}
                  onSelect={(d) => d && setCustomStart(d)}
                  disabled={(d) => d > new Date() || (customEnd ? d > customEnd : false)}
                  locale={ptBR}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <span className="text-sm text-muted-foreground">até</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="text-xs gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {customEnd ? format(customEnd, "dd/MM/yyyy") : "Fim"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={customEnd}
                  onSelect={(d) => d && setCustomEnd(d)}
                  disabled={(d) => d > new Date() || (customStart ? d < customStart : false)}
                  locale={ptBR}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          { icon: CalendarDays, label: "Total", value: total, prev: prevTotal, iconColor: "text-primary" },
          { icon: UserCheck, label: "Confirmadas", value: confirmed, prev: prevConfirmed, iconColor: "text-primary" },
          { icon: Users, label: "Check-ins", value: checkedIn, prev: prevReservations.filter((r) => r.status === "checked_in").length, iconColor: "text-primary" },
          { icon: XCircle, label: "Canceladas", value: cancelled, prev: prevCancelled, iconColor: "text-destructive", invertColor: true },
          { icon: UserX, label: "No-shows", value: noShows, prev: prevNoShows, iconColor: "text-destructive", invertColor: true },
          { icon: Percent, label: "Ocupação", value: occupancy.overallRate != null ? occupancy.overallRate : null, isPercent: true, iconColor: "text-primary" },
        ].map((card, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <card.icon className={`h-4 w-4 ${card.iconColor}`} />
                {card.prev != null && card.value != null && !('isPercent' in card) && (
                  <TrendBadge curr={card.value as number} prev={card.prev as number} invertColor={!!card.invertColor} />
                )}
              </div>
              <p className="mt-2 text-2xl font-bold">{card.value != null ? ('isPercent' in card ? `${card.value}%` : card.value) : "—"}</p>
              <p className="text-xs text-muted-foreground">{card.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* People served + occupancy info row */}
      <div className="mb-6 grid gap-3 lg:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="text-xl font-bold">{occupancy.totalPeopleServed}</p>
              <p className="text-xs text-muted-foreground">Pessoas atendidas no período</p>
            </div>
          </CardContent>
        </Card>
        {statusData.length > 0 && (
          <Card>
            <CardContent className="flex flex-wrap items-center gap-4 p-4">
              {statusData.map((s) => (
                <div key={s.name} className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                  <span className="text-sm font-medium">{s.value}</span>
                  <span className="text-xs text-muted-foreground">{s.name}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {total === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <CalendarDays className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="text-muted-foreground">Nenhuma reserva neste período</p>
            <p className="mt-1 text-xs text-muted-foreground">Selecione outro período ou aguarde novas reservas.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Charts grid */}
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            {/* Trend */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  {periodMode === "daily" ? "Reservas por horário" : "Tendência de reservas"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={dailyTrend}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={periodMode === "monthly" ? 2 : 0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                    <RechartsTooltip />
                    <Line type="monotone" dataKey="reservas" stroke={barColor} strokeWidth={2} dot={dailyTrend.length <= 14} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Day of week */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Reservas por dia da semana</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={dayData}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                    <RechartsTooltip />
                    <Bar dataKey="reservas" radius={[4, 4, 0, 0]}>
                      {dayData.map((_, i) => <Cell key={i} fill={barColor} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Hour distribution + Heatmap */}
          <div className="mb-6 grid gap-4 lg:grid-cols-2">
            {hourData.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Horários mais demandados</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={hourData}>
                      <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                      <RechartsTooltip />
                      <Bar dataKey="count" name="Reservas" radius={[4, 4, 0, 0]}>
                        {hourData.map((d, i) => (
                          <Cell key={i} fill={d.count === Math.max(...hourData.map(x => x.count)) ? "hsl(var(--accent))" : barColor} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
            <ReservationHeatmap reservations={activeRes} />
          </div>


          {slotChartData.length > 0 && (
            <Card className="mb-6">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">
                  Ocupação por horário
                  <span className="ml-2 font-normal text-muted-foreground">
                    ({occupancy.mode === "tables" ? "mesas" : occupancy.mode === "environments" ? "pessoas" : "global"})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <ComposedChart data={slotChartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={30} />
                    <RechartsTooltip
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
                      <Line type="monotone" dataKey="capacidade" stroke="hsl(var(--destructive))" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Detail tables in compact grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Table occupancy */}
            {occupancy.mode === "tables" && occupancy.tableOccupancy.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Ocupação por mesa</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-[280px] overflow-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-left text-muted-foreground">
                          <th className="pb-2 pr-3">Mesa</th>
                          {environments.length > 0 && <th className="pb-2 pr-3">Ambiente</th>}
                          <th className="pb-2 pr-3">Cap.</th>
                          <th className="pb-2 pr-3">Reservas</th>
                          <th className="pb-2">Pessoas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {occupancy.tableOccupancy.map((t) => (
                          <tr key={t.tableId} className="border-b last:border-0">
                            <td className="py-1.5 pr-3 font-medium">{t.tableNumber}</td>
                            {environments.length > 0 && (
                              <td className="py-1.5 pr-3">{environments.find((e) => e.id === t.environmentId)?.name ?? "—"}</td>
                            )}
                            <td className="py-1.5 pr-3">{t.capacity}</td>
                            <td className="py-1.5 pr-3">{t.reservationCount}</td>
                            <td className="py-1.5">{t.totalPeople}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Environment occupancy */}
            {occupancy.environmentOccupancy.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Ocupação por ambiente</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="max-h-[280px] overflow-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b text-left text-muted-foreground">
                          <th className="pb-2 pr-3">Ambiente</th>
                          <th className="pb-2 pr-3">Cap.</th>
                          <th className="pb-2 pr-3">Reservas</th>
                          <th className="pb-2 pr-3">Pessoas</th>
                          <th className="pb-2">Taxa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {occupancy.environmentOccupancy.map((e) => (
                          <tr key={e.envId} className="border-b last:border-0">
                            <td className="py-1.5 pr-3 font-medium">{e.name}</td>
                            <td className="py-1.5 pr-3">{e.maxCapacity ?? "—"}</td>
                            <td className="py-1.5 pr-3">{e.reservationCount}</td>
                            <td className="py-1.5 pr-3">{e.totalPeople}</td>
                            <td className="py-1.5">{e.rate != null ? `${e.rate}%` : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </>
      )}

      {/* Experience Analytics */}
      <div className="mt-6">
        <ExperienceAnalytics restaurantId={restaurant.id} />
      </div>
        </TabsContent>

        <TabsContent value="garantia" className="mt-6">
          {guaranteeAddonActive || hasGuaranteeHistory ? (
            <div className="space-y-6">
              {!guaranteeAddonActive && hasGuaranteeHistory && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900/40 dark:bg-amber-950/20">
                  <Lock className="h-4 w-4 text-amber-700" />
                  <span className="font-medium text-amber-900 dark:text-amber-200">Modo histórico</span>
                  <span className="text-amber-800/80 dark:text-amber-300/80">
                    Add-on inativo. Dados preservados, somente leitura.
                  </span>
                </div>
              )}
              <GuaranteeMetricsPanel restaurantId={restaurant.id} />
              <GuaranteeFinancialReport restaurantId={restaurant.id} />
            </div>
          ) : (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15">
                    <Shield className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">Taxa Garantida</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      A Taxa Garantida reduz no-shows em até 80%. Ative o add-on por R$ 67/mês.
                    </p>
                  </div>
                </div>
                <Link to="/admin/guarantee">
                  <Button>Ativar add-on</Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default RestaurantAnalytics;
