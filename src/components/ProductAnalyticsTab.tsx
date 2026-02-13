import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import {
  Activity, Users, Clock, AlertTriangle, Search, BarChart3,
  Eye, MousePointer, TrendingUp, UserX, Filter,
} from "lucide-react";
import { format, subDays, subMonths, isAfter } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;
type Restaurant = Tables<"restaurants">;

interface AnalyticsEvent {
  id: string;
  user_id: string;
  restaurant_id: string | null;
  event_type: string;
  event_category: string;
  metadata: Record<string, unknown>;
  page_path: string | null;
  created_at: string;
}

interface Props {
  profiles: Profile[];
  restaurants: Restaurant[];
}

const eventTypeLabels: Record<string, string> = {
  page_view: "Visualização de página",
  login: "Login",
  reservation_created: "Reserva criada",
  reservation_confirmed: "Reserva confirmada",
  reservation_cancelled: "Reserva cancelada",
  reservation_edited: "Reserva editada",
  reservation_checkin: "Check-in",
  reservation_noshow: "No-show registrado",
  auto_confirm_toggled: "Confirmação automática",
  settings_accessed: "Configurações acessadas",
  analytics_accessed: "Relatórios acessados",
  link_copied: "Link público copiado",
};

const ProductAnalyticsTab = ({ profiles, restaurants }: Props) => {
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30d");
  const [restaurantFilter, setRestaurantFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const periodStart = useMemo(() => {
    if (period === "7d") return subDays(new Date(), 7);
    if (period === "30d") return subDays(new Date(), 30);
    if (period === "90d") return subDays(new Date(), 90);
    return subMonths(new Date(), 12);
  }, [period]);

  useEffect(() => {
    const fetchEvents = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("analytics_events" as any)
        .select("*")
        .gte("created_at", periodStart.toISOString())
        .order("created_at", { ascending: false })
        .limit(5000);
      setEvents((data as unknown as AnalyticsEvent[] | null) ?? []);
      setLoading(false);
    };
    fetchEvents();
  }, [periodStart]);

  // ─── Derived data ───
  const profileMap = useMemo(() => {
    const m = new Map<string, Profile>();
    profiles.forEach((p) => m.set(p.id, p));
    return m;
  }, [profiles]);

  const restaurantMap = useMemo(() => {
    const m = new Map<string, Restaurant>();
    restaurants.forEach((r) => m.set(r.id, r));
    return m;
  }, [restaurants]);

  // Per-user aggregates
  const userStats = useMemo(() => {
    const map = new Map<string, {
      userId: string;
      totalEvents: number;
      lastActivity: string;
      eventTypes: Map<string, number>;
      pages: Map<string, number>;
      restaurants: Set<string>;
    }>();

    events.forEach((e) => {
      if (!map.has(e.user_id)) {
        map.set(e.user_id, {
          userId: e.user_id,
          totalEvents: 0,
          lastActivity: e.created_at,
          eventTypes: new Map(),
          pages: new Map(),
          restaurants: new Set(),
        });
      }
      const u = map.get(e.user_id)!;
      u.totalEvents++;
      if (e.created_at > u.lastActivity) u.lastActivity = e.created_at;
      u.eventTypes.set(e.event_type, (u.eventTypes.get(e.event_type) ?? 0) + 1);
      if (e.page_path) u.pages.set(e.page_path, (u.pages.get(e.page_path) ?? 0) + 1);
      if (e.restaurant_id) u.restaurants.add(e.restaurant_id);
    });

    return map;
  }, [events]);

  // Activity classification
  const classifyActivity = (totalEvents: number, lastActivity: string) => {
    const daysSinceLast = Math.floor((Date.now() - new Date(lastActivity).getTime()) / 86400000);
    if (daysSinceLast > 30) return "inactive";
    if (totalEvents < 5) return "low";
    return "active";
  };

  // Filtered user list
  const filteredUsers = useMemo(() => {
    let users = Array.from(userStats.values());

    if (restaurantFilter !== "all") {
      users = users.filter((u) => u.restaurants.has(restaurantFilter));
    }

    if (activityFilter !== "all") {
      users = users.filter((u) => classifyActivity(u.totalEvents, u.lastActivity) === activityFilter);
    }

    if (search) {
      const q = search.toLowerCase();
      users = users.filter((u) => {
        const profile = profileMap.get(u.userId);
        return profile?.name?.toLowerCase().includes(q) || profile?.email?.toLowerCase().includes(q);
      });
    }

    return users.sort((a, b) => b.totalEvents - a.totalEvents);
  }, [userStats, restaurantFilter, activityFilter, search, profileMap]);

  // ─── Top pages ───
  const topPages = useMemo(() => {
    const map = new Map<string, number>();
    events.filter((e) => e.event_type === "page_view" && e.page_path).forEach((e) => {
      map.set(e.page_path!, (map.get(e.page_path!) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([page, count]) => ({ page, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [events]);

  // ─── Top features ───
  const topFeatures = useMemo(() => {
    const map = new Map<string, number>();
    events.filter((e) => e.event_type !== "page_view").forEach((e) => {
      map.set(e.event_type, (map.get(e.event_type) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([feature, count]) => ({ feature, label: eventTypeLabels[feature] ?? feature, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [events]);

  // ─── Onboarding gaps ───
  const onboardingGaps = useMemo(() => {
    // Users who are admins/owners but missing key actions
    const adminProfiles = profiles.filter((p) => {
      const restaurant = restaurants.find((r) => r.owner_user_id === p.id);
      return !!restaurant;
    });

    return adminProfiles.map((p) => {
      const stats = userStats.get(p.id);
      const restaurant = restaurants.find((r) => r.owner_user_id === p.id);
      const types = stats?.eventTypes ?? new Map();

      const hasReservations = types.has("reservation_created") || types.has("reservation_confirmed");
      const hasSettings = types.has("settings_accessed");
      const hasLinkCopied = types.has("link_copied");
      const hasAnalytics = types.has("analytics_accessed");

      const missingSteps: string[] = [];
      if (!hasReservations) missingSteps.push("Nenhuma reserva gerenciada");
      if (!hasSettings) missingSteps.push("Não acessou configurações");
      if (!hasLinkCopied) missingSteps.push("Não copiou link público");
      if (!hasAnalytics) missingSteps.push("Não visualizou relatórios");

      return {
        profile: p,
        restaurant,
        missingSteps,
        completionPercent: Math.round(((4 - missingSteps.length) / 4) * 100),
      };
    }).filter((g) => g.missingSteps.length > 0)
      .sort((a, b) => a.completionPercent - b.completionPercent);
  }, [profiles, restaurants, userStats]);

  const activeUsers = useMemo(
    () => filteredUsers.filter((u) => classifyActivity(u.totalEvents, u.lastActivity) === "active").length,
    [filteredUsers]
  );

  const inactiveUsers = useMemo(
    () => filteredUsers.filter((u) => classifyActivity(u.totalEvents, u.lastActivity) === "inactive").length,
    [filteredUsers]
  );

  const barColor = "hsl(var(--primary))";

  if (loading) {
    return <div className="space-y-4">
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>;
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Activity className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{events.length}</p>
              <p className="text-xs text-muted-foreground">Eventos no período</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <Users className="h-5 w-5 text-primary" />
            <div>
              <p className="text-2xl font-bold">{userStats.size}</p>
              <p className="text-xs text-muted-foreground">Usuários ativos</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <TrendingUp className="h-5 w-5 text-emerald-600" />
            <div>
              <p className="text-2xl font-bold">{activeUsers}</p>
              <p className="text-xs text-muted-foreground">Engajados</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <UserX className="h-5 w-5 text-destructive" />
            <div>
              <p className="text-2xl font-bold">{inactiveUsers}</p>
              <p className="text-xs text-muted-foreground">Inativos (+30d)</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[130px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">7 dias</SelectItem>
            <SelectItem value="30d">30 dias</SelectItem>
            <SelectItem value="90d">90 dias</SelectItem>
            <SelectItem value="1y">1 ano</SelectItem>
          </SelectContent>
        </Select>

        <Select value={restaurantFilter} onValueChange={setRestaurantFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Estabelecimento" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos estabelecimentos</SelectItem>
            {restaurants.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={activityFilter} onValueChange={setActivityFilter}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Atividade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="active">Ativos</SelectItem>
            <SelectItem value="low">Pouco ativos</SelectItem>
            <SelectItem value="inactive">Inativos</SelectItem>
          </SelectContent>
        </Select>

        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top pages */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-serif">
              <Eye className="h-4 w-4" /> Páginas mais acessadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topPages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Sem dados de navegação</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={topPages} layout="vertical">
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="page" type="category" width={140} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Acessos" radius={[0, 4, 4, 0]}>
                    {topPages.map((_, i) => <Cell key={i} fill={barColor} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Top features */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-serif">
              <MousePointer className="h-4 w-4" /> Funcionalidades mais usadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topFeatures.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Sem dados de uso</p>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={topFeatures} layout="vertical">
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="label" type="category" width={160} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Usos" radius={[0, 4, 4, 0]}>
                    {topFeatures.map((_, i) => <Cell key={i} fill="hsl(var(--chart-2))" />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Onboarding gaps */}
      {onboardingGaps.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-serif">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Onboarding incompleto
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {onboardingGaps.slice(0, 10).map((g) => (
                <div key={g.profile.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{g.profile.name}</span>
                      <Badge variant="outline" className="text-amber-700 border-amber-400/50 text-[10px]">
                        {g.completionPercent}% completo
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{g.profile.email}</p>
                    {g.restaurant && <p className="text-xs text-primary mt-0.5">{g.restaurant.name}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {g.missingSteps.map((step) => (
                      <Badge key={step} variant="secondary" className="text-[10px]">{step}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* User activity table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-serif">
            <BarChart3 className="h-4 w-4" /> Atividade por usuário
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredUsers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nenhum usuário encontrado</p>
          ) : (
            <div className="space-y-2">
              {filteredUsers.slice(0, 30).map((u) => {
                const profile = profileMap.get(u.userId);
                const activity = classifyActivity(u.totalEvents, u.lastActivity);
                const topAction = Array.from(u.eventTypes.entries())
                  .filter(([t]) => t !== "page_view")
                  .sort((a, b) => b[1] - a[1])[0];

                return (
                  <div key={u.userId} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{profile?.name ?? "Usuário"}</span>
                        <Badge
                          variant={activity === "active" ? "default" : activity === "low" ? "secondary" : "outline"}
                          className={`text-[10px] ${activity === "inactive" ? "text-destructive border-destructive/30" : ""}`}
                        >
                          {activity === "active" ? "Ativo" : activity === "low" ? "Pouco ativo" : "Inativo"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{profile?.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Activity className="h-3 w-3" />
                        {u.totalEvents} eventos
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(u.lastActivity), "dd/MM HH:mm", { locale: ptBR })}
                      </span>
                      {topAction && (
                        <Badge variant="secondary" className="text-[10px]">
                          {eventTypeLabels[topAction[0]] ?? topAction[0]} ({topAction[1]}x)
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredUsers.length > 30 && (
                <p className="pt-2 text-center text-xs text-muted-foreground">
                  Mostrando 30 de {filteredUsers.length} usuários
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ProductAnalyticsTab;
