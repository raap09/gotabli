import { useMemo, useState } from "react";
import { format, subDays, startOfMonth, parseISO, differenceInDays, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  CalendarCheck, CalendarX, CheckCircle2, TrendingUp, TrendingDown,
  Minus, AlertTriangle, Zap, BarChart3, Clock,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import type { Tables } from "@/integrations/supabase/types";

type Reservation = Tables<"reservations">;

interface ReservationAnalyticsProps {
  reservations: Reservation[];
  restaurantCreatedAt: string;
}

type PeriodKey = "7" | "30" | "month" | "90" | "180";

function getPeriodRange(key: PeriodKey): { start: Date; end: Date; prevStart: Date; prevEnd: Date; label: string } {
  const now = new Date();
  const end = now;
  let start: Date;
  let label: string;

  if (key === "month") {
    start = startOfMonth(now);
    label = "Mês atual";
  } else {
    const days = parseInt(key);
    start = subDays(now, days);
    label = `Últimos ${days} dias`;
  }

  const durationMs = end.getTime() - start.getTime();
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - durationMs);

  return { start, end, prevStart, prevEnd, label };
}

function classifyBehavior(growth: number, avgDaily: number, zeroDays: number, totalDays: number): {
  label: string; icon: React.ElementType; color: string;
} {
  if (avgDaily === 0) return { label: "Inativo", icon: Clock, color: "text-muted-foreground" };
  const zeroRatio = zeroDays / totalDays;
  if (growth >= 15) return { label: "Crescendo", icon: TrendingUp, color: "text-emerald-600" };
  if (growth <= -20) return { label: "Em queda", icon: TrendingDown, color: "text-destructive" };
  if (zeroRatio > 0.5) return { label: "Oscilando", icon: AlertTriangle, color: "text-amber-600" };
  return { label: "Estável", icon: Minus, color: "text-blue-600" };
}

const ReservationAnalytics = ({ reservations, restaurantCreatedAt }: ReservationAnalyticsProps) => {
  const [periodKey, setPeriodKey] = useState<PeriodKey>("30");
  const range = useMemo(() => getPeriodRange(periodKey), [periodKey]);

  const current = useMemo(
    () => reservations.filter(r => {
      const d = new Date(r.created_at);
      return d >= range.start && d <= range.end;
    }),
    [reservations, range],
  );

  const previous = useMemo(
    () => reservations.filter(r => {
      const d = new Date(r.created_at);
      return d >= range.prevStart && d <= range.prevEnd;
    }),
    [reservations, range],
  );

  // KPIs
  const total = current.length;
  const confirmed = current.filter(r => r.status === "confirmed" || r.status === "checked_in").length;
  const cancelled = current.filter(r => r.status === "cancelled").length;
  const noShows = current.filter(r => r.status === "no_show").length;
  const cancelRate = total > 0 ? (cancelled / total) * 100 : 0;
  const confirmAutoRate = total > 0 ? (confirmed / total) * 100 : 0;

  const totalDays = Math.max(1, Math.ceil((range.end.getTime() - range.start.getTime()) / 86400000));
  const avgDaily = total / totalDays;

  // Daily breakdown
  const dailyData = useMemo(() => {
    const days = eachDayOfInterval({ start: range.start, end: range.end });
    return days.map(day => {
      const key = format(day, "yyyy-MM-dd");
      const dayRes = current.filter(r => r.created_at.slice(0, 10) === key);
      return {
        date: format(day, "dd/MM", { locale: ptBR }),
        fullDate: key,
        total: dayRes.length,
        confirmed: dayRes.filter(r => r.status === "confirmed" || r.status === "checked_in").length,
        cancelled: dayRes.filter(r => r.status === "cancelled").length,
      };
    });
  }, [current, range]);

  const peakDay = dailyData.reduce((max, d) => d.total > max.total ? d : max, dailyData[0] || { total: 0, date: "-" });
  const zeroDays = dailyData.filter(d => d.total === 0).length;

  // Growth
  const prevTotal = previous.length;
  const growth = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : total > 0 ? 100 : 0;

  const behavior = classifyBehavior(growth, avgDaily, zeroDays, totalDays);
  const BehaviorIcon = behavior.icon;

  // Auto-insights
  const insights = useMemo(() => {
    const msgs: { text: string; severity: "info" | "warning" | "critical" }[] = [];
    const daysSinceCreation = differenceInDays(new Date(), new Date(restaurantCreatedAt));

    if (total === 0 && daysSinceCreation <= 14) {
      msgs.push({ text: "Restaurante em fase inicial — ainda sem reservas neste período", severity: "info" });
      return msgs;
    }

    if (total === 0) {
      msgs.push({ text: `Sem reservas nos últimos ${totalDays} dias`, severity: "critical" });
      return msgs;
    }

    if (growth <= -40 && prevTotal >= 3) {
      msgs.push({ text: `Queda de ${Math.abs(Math.round(growth))}% nas reservas vs período anterior`, severity: "critical" });
    } else if (growth <= -15 && prevTotal >= 3) {
      msgs.push({ text: `Redução de ${Math.abs(Math.round(growth))}% nas reservas vs período anterior`, severity: "warning" });
    } else if (growth >= 20 && prevTotal >= 2) {
      msgs.push({ text: `Crescimento de ${Math.round(growth)}% nas reservas vs período anterior`, severity: "info" });
    }

    if (cancelRate > 25 && total >= 5) {
      msgs.push({ text: `Alta taxa de cancelamento: ${cancelRate.toFixed(0)}% acima da média`, severity: "critical" });
    }

    if (noShows > 2) {
      msgs.push({ text: `${noShows} no-shows no período`, severity: "warning" });
    }

    const lastReservation = current.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
    if (lastReservation) {
      const daysSinceLast = differenceInDays(new Date(), new Date(lastReservation.created_at));
      if (daysSinceLast >= 5 && total > 0) {
        msgs.push({ text: `Sem reservas nos últimos ${daysSinceLast} dias`, severity: "warning" });
      }
    }

    if (zeroDays > totalDays * 0.7 && total >= 3) {
      msgs.push({ text: `${zeroDays} dias sem nenhuma reserva — uso irregular`, severity: "warning" });
    }

    if (msgs.length === 0 && total >= 5) {
      msgs.push({ text: `Uso consistente com média de ${avgDaily.toFixed(1)} reservas/dia`, severity: "info" });
    }

    return msgs;
  }, [total, prevTotal, growth, cancelRate, noShows, zeroDays, totalDays, avgDaily, current, restaurantCreatedAt]);

  const severityColor: Record<string, string> = {
    info: "bg-blue-50 border-blue-200 text-blue-800",
    warning: "bg-amber-50 border-amber-200 text-amber-800",
    critical: "bg-red-50 border-red-200 text-red-800",
  };

  const lowVolume = total < 5;

  return (
    <div className="space-y-4">
      {/* Period filter + behavior badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold font-serif">Reservas</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className={`gap-1 text-xs ${behavior.color}`}>
            <BehaviorIcon className="h-3 w-3" />
            {behavior.label}
          </Badge>
          <Select value={periodKey} onValueChange={(v) => setPeriodKey(v as PeriodKey)}>
            <SelectTrigger className="h-8 w-[130px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 dias</SelectItem>
              <SelectItem value="30">30 dias</SelectItem>
              <SelectItem value="month">Mês atual</SelectItem>
              <SelectItem value="90">90 dias</SelectItem>
              <SelectItem value="180">180 dias</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <div className="space-y-1.5">
          {insights.map((ins, i) => (
            <div key={i} className={`rounded-md border px-3 py-2 text-xs ${severityColor[ins.severity]}`}>
              {ins.severity === "critical" && "🔴 "}
              {ins.severity === "warning" && "🟡 "}
              {ins.severity === "info" && "🔵 "}
              {ins.text}
            </div>
          ))}
        </div>
      )}

      {lowVolume && total > 0 && (
        <div className="rounded-md border border-dashed border-muted-foreground/30 px-3 py-2 text-xs text-muted-foreground">
          ⓘ Volume baixo ({total} reservas) — percentuais podem não refletir tendências reais.
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card className="p-3">
          <div className="flex items-center gap-1.5">
            <CalendarCheck className="h-3.5 w-3.5 text-primary" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</p>
          </div>
          <p className="text-lg font-bold">{total}</p>
          <GrowthBadge current={total} previous={prevTotal} />
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Confirmadas</p>
          </div>
          <p className="text-lg font-bold">{confirmed}</p>
          <p className="text-[10px] text-muted-foreground">{confirmAutoRate.toFixed(0)}% do total</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-1.5">
            <CalendarX className="h-3.5 w-3.5 text-destructive" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Canceladas</p>
          </div>
          <p className="text-lg font-bold">{cancelled}</p>
          <p className="text-[10px] text-muted-foreground">{cancelRate.toFixed(0)}% do total</p>
        </Card>
        <Card className="p-3">
          <div className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Média/dia</p>
          </div>
          <p className="text-lg font-bold">{avgDaily.toFixed(1)}</p>
          <p className="text-[10px] text-muted-foreground">Pico: {peakDay?.total ?? 0} ({peakDay?.date ?? "-"})</p>
        </Card>
      </div>

      {/* Volume chart */}
      {dailyData.length > 0 && total > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Evolução diária — {range.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="h-[180px] px-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} barSize={dailyData.length > 60 ? 4 : dailyData.length > 30 ? 6 : 10}>
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 9 }}
                  interval={dailyData.length > 30 ? Math.floor(dailyData.length / 10) : "preserveStartEnd"}
                />
                <YAxis tick={{ fontSize: 9 }} allowDecimals={false} width={24} />
                <Tooltip
                  contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  formatter={(value: number) => [value, "Reservas"]}
                />
                <Bar dataKey="total" radius={[2, 2, 0, 0]}>
                  {dailyData.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.total === 0 ? "hsl(var(--muted))" : "hsl(var(--primary))"}
                      opacity={entry.total === 0 ? 0.3 : 0.85}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

// Growth badge component
function GrowthBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 && current === 0) return null;
  const pct = previous > 0 ? ((current - previous) / previous) * 100 : 100;

  if (Math.abs(pct) < 1) return <p className="text-[10px] text-muted-foreground">= período anterior</p>;

  return (
    <p className={`text-[10px] flex items-center gap-0.5 ${pct > 0 ? "text-emerald-600" : "text-destructive"}`}>
      {pct > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : <TrendingDown className="h-2.5 w-2.5" />}
      {pct > 0 ? "+" : ""}{pct.toFixed(0)}% vs anterior
    </p>
  );
}

export default ReservationAnalytics;
