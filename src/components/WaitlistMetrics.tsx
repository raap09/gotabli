import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3, TrendingUp, Clock, Target, Users, Percent,
  Timer, RefreshCw, ChevronDown,
} from "lucide-react";
import { useWaitlistMetrics } from "@/hooks/useWaitlistMetrics";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, Legend,
} from "recharts";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface WaitlistMetricsProps {
  restaurantId: string;
}

const WaitlistMetrics = ({ restaurantId }: WaitlistMetricsProps) => {
  const [period, setPeriod] = useState(30);
  const { metrics, loading, refresh } = useWaitlistMetrics({
    restaurantId,
    periodDays: period,
  });

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (!metrics) return null;

  const isEmpty = metrics.totalSeated === 0 && metrics.totalCancelled === 0 && metrics.totalNoShow === 0;

  const kpis = [
    {
      label: "Taxa de Conversão",
      value: `${metrics.conversionRate}%`,
      description: "Fila → Reserva",
      icon: TrendingUp,
      color: "text-emerald-600",
      bgColor: "bg-emerald-500/10",
    },
    {
      label: "Eficiência de Ocupação",
      value: `${metrics.occupancyEfficiency}%`,
      description: "Pessoas vs. capacidade da mesa",
      icon: Target,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      label: "Tempo Médio de Espera",
      value: metrics.avgWaitMinutes > 0 ? `${metrics.avgWaitMinutes} min` : "—",
      description: "Da fila ao check-in",
      icon: Clock,
      color: "text-amber-600",
      bgColor: "bg-amber-500/10",
    },
    {
      label: "Alocação Perfeita",
      value: `${metrics.perfectMatchRate}%`,
      description: "Score ≥ 80 aceitos",
      icon: Percent,
      color: "text-violet-600",
      bgColor: "bg-violet-500/10",
    },
  ];

  const summaryCards = [
    { label: "Acomodados", value: metrics.totalSeated, color: "text-emerald-600" },
    { label: "Cancelados", value: metrics.totalCancelled, color: "text-destructive" },
    { label: "No-show", value: metrics.totalNoShow, color: "text-amber-600" },
    { label: "Tempo resposta", value: metrics.avgIdleMinutes > 0 ? `${metrics.avgIdleMinutes} min` : "—", color: "text-muted-foreground" },
  ];

  const chartData = metrics.dailyData.map((d) => ({
    ...d,
    date: d.date.slice(5), // MM-DD
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          <h2 className="font-serif text-xl font-bold">Métricas da Fila</h2>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(period)} onValueChange={(v) => setPeriod(Number(v))}>
            <SelectTrigger className="h-8 w-[140px] text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Últimos 7 dias</SelectItem>
              <SelectItem value="30">Últimos 30 dias</SelectItem>
              <SelectItem value="90">Últimos 90 dias</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={refresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {isEmpty ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BarChart3 className="mx-auto mb-3 h-10 w-10 opacity-20" />
            <p className="text-muted-foreground">Ainda sem dados de fila no período selecionado.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              As métricas aparecerão automaticamente conforme clientes forem acomodados pela fila inteligente.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Main KPIs */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="flex items-center gap-3 p-4">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.bgColor}`}>
                    <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{kpi.value}</p>
                    <p className="text-xs text-muted-foreground">{kpi.label}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Summary row */}
          <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
            {summaryCards.map((s) => (
              <div key={s.label} className="rounded-lg border p-3 text-center">
                <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Daily chart */}
          {chartData.length > 1 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Fluxo diário da fila</CardTitle>
                <CardDescription>Acomodados vs. cancelamentos e no-shows</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} barGap={2}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="date" className="text-xs" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "1px solid hsl(var(--border))",
                          background: "hsl(var(--popover))",
                          color: "hsl(var(--popover-foreground))",
                          fontSize: "12px",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="seated" name="Acomodados" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="cancelled" name="Cancelados" fill="hsl(var(--destructive))" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="noShow" name="No-show" fill="hsl(var(--muted-foreground))" radius={[3, 3, 0, 0]} opacity={0.6} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Top match reasons */}
          {metrics.topReasons.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Motivos de match mais frequentes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {metrics.topReasons.map((r, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2">
                      <span className="text-sm truncate">{r.reason}</span>
                      <Badge variant="secondary" className="shrink-0 ml-2">{r.count}×</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
};

export default WaitlistMetrics;
