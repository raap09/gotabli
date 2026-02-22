import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Activity, CalendarDays, Puzzle, LogIn } from "lucide-react";
import type { RestaurantIntel, AnalyticsEvent } from "@/hooks/useSuperAdminIntelligence";

interface Props {
  restaurantIntel: RestaurantIntel[];
  events: AnalyticsEvent[];
  addonAdoption: { name: string; adoptionPercent: number; activeCount: number; totalEligible: number }[];
}

const AdoptionMetrics = ({ restaurantIntel, events, addonAdoption }: Props) => {
  const totalApproved = restaurantIntel.length || 1;

  // % active (last 30 days - has login or reservation)
  const activeLast30d = restaurantIntel.filter(r =>
    r.daysSinceLastActivity !== null && r.daysSinceLastActivity <= 30
  ).length;
  const activePercent = Math.round((activeLast30d / totalApproved) * 100);

  // Avg reservations per restaurant (last 30 days)
  const avgReservations = restaurantIntel.length > 0
    ? Math.round((restaurantIntel.reduce((s, r) => s + r.totalReservations, 0) / totalApproved) * 10) / 10
    : 0;

  // Avg logins per restaurant (from events)
  const loginEvents = useMemo(() => {
    const ownerIds = new Set(restaurantIntel.map(r => r.restaurant.owner_user_id));
    return events.filter(e => e.event_type === "page_view" && ownerIds.has(e.user_id));
  }, [events, restaurantIntel]);

  const avgLogins = totalApproved > 0
    ? Math.round((loginEvents.length / totalApproved) * 10) / 10
    : 0;

  return (
    <div className="space-y-4">
      <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
        <Activity className="h-5 w-5 text-accent" /> Adoção
      </h3>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 text-center">
            <Activity className="h-5 w-5 text-accent mx-auto mb-1" />
            <p className="text-2xl font-bold">{activePercent}%</p>
            <p className="text-xs text-muted-foreground">Ativos (últimos 30d)</p>
            <p className="text-[10px] text-muted-foreground">{activeLast30d} de {totalApproved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CalendarDays className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{avgReservations}</p>
            <p className="text-xs text-muted-foreground">Reservas / Restaurante</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <LogIn className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{avgLogins}</p>
            <p className="text-xs text-muted-foreground">Page views / Restaurante</p>
          </CardContent>
        </Card>
      </div>

      {/* Addon Adoption */}
      {addonAdoption.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-serif flex items-center gap-2">
              <Puzzle className="h-4 w-4" /> Adoção por Add-on
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {addonAdoption.map(a => (
              <div key={a.name}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-medium">{a.name}</span>
                  <span className="text-xs text-muted-foreground">{a.activeCount}/{a.totalEligible} ({a.adoptionPercent}%)</span>
                </div>
                <Progress value={a.adoptionPercent} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AdoptionMetrics;
