import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Store, Zap, CalendarDays, Heart } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import type { StrategicKPIsData } from "@/hooks/useSuperAdminIntelligence";

const Trend = ({ value }: { value: number | null }) => {
  if (value === null) return <span className="text-[10px] text-muted-foreground">—</span>;
  const pos = value >= 0;
  return (
    <span className={`flex items-center gap-0.5 text-xs font-semibold ${pos ? "text-accent" : "text-destructive"}`}>
      {pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {pos ? "+" : ""}{value}%
    </span>
  );
};

const StrategicKPIs = ({ kpis }: { kpis: StrategicKPIsData }) => {
  const { activeRestaurants, activationRate, reservationGrowthWoW, avgHealthScore } = kpis;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Active Restaurants */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <Store className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Restaurantes Ativos</p>
                <p className="text-2xl font-bold">{activeRestaurants.count}</p>
              </div>
            </div>
            <Trend value={activeRestaurants.wowChange} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {activeRestaurants.percent}% da base ({activeRestaurants.total} total)
          </p>
        </CardContent>
      </Card>

      {/* Activation Rate */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
                <Zap className="h-4 w-4 text-accent" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Taxa de Ativação</p>
                <p className="text-2xl font-bold">{activationRate.percent}%</p>
              </div>
            </div>
            <Trend value={activationRate.wowChange} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            1ª reserva em até 7 dias após cadastro
          </p>
        </CardContent>
      </Card>

      {/* Reservation Growth WoW */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <CalendarDays className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Crescimento Reservas</p>
                <p className="text-2xl font-bold">
                  {reservationGrowthWoW.percent !== null
                    ? `${reservationGrowthWoW.percent >= 0 ? "+" : ""}${reservationGrowthWoW.percent}%`
                    : "—"}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-2 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={reservationGrowthWoW.weeklyTotals}>
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="hsl(var(--primary))"
                  fill="hsl(var(--primary) / 0.15)"
                  strokeWidth={1.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Avg Health Score */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
                <Heart className="h-4 w-4 text-accent" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Health Score Médio</p>
                <p className="text-2xl font-bold">{avgHealthScore.score}</p>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-accent" />
              {avgHealthScore.healthy} saudáveis
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-warning" />
              {avgHealthScore.atRisk} risco
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-destructive" />
              {avgHealthScore.inactive} inativos
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default StrategicKPIs;
