import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, AreaChart, Area,
} from "recharts";
import {
  CreditCard, Crown, CalendarDays, TrendingDown, TrendingUp,
  AlertTriangle, Clock, Users, Activity, Puzzle, XCircle,
  CheckCircle, Store, BarChart3, LogIn, CalendarX
} from "lucide-react";
import { format, subDays, differenceInDays, getDay, getHours, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";
import type { RestaurantIntel, AnalyticsEvent } from "@/hooks/useSuperAdminIntelligence";
import ReservationHeatmap from "./ReservationHeatmap";

type Restaurant = Tables<"restaurants">;
type Reservation = Tables<"reservations">;

interface Subscription {
  id: string;
  restaurant_id: string;
  status: string;
  base_price_cents: number;
  trial_start: string;
  trial_end: string;
  current_period_end: string | null;
  cancelled_at: string | null;
  stripe_subscription_id: string | null;
}

interface AddonDef {
  id: string;
  name: string;
  slug: string;
  price_cents: number;
}

interface RestaurantAddon {
  id: string;
  restaurant_id: string;
  addon_id: string;
  status: string;
  activated_at: string;
  cancelled_at: string | null;
}

interface BillingEntry {
  id: string;
  restaurant_id: string;
  amount_cents: number;
  billing_date: string;
  description: string;
  status: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restaurant: Restaurant | null;
  intel: RestaurantIntel | null;
  reservations: Reservation[];
  events: AnalyticsEvent[];
  subscriptions: Subscription[];
  addons: AddonDef[];
  restaurantAddons: RestaurantAddon[];
  billingHistory: BillingEntry[];
}

const fmt = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const RestaurantDetailModal = ({
  open, onOpenChange, restaurant, intel,
  reservations, events, subscriptions, addons, restaurantAddons, billingHistory,
}: Props) => {
  const rId = restaurant?.id ?? "";

  // --- Subscription Data ---
  const subscription = restaurant ? subscriptions.find(s => s.restaurant_id === rId) : undefined;
  const rAddons = restaurantAddons.filter(ra => ra.restaurant_id === rId);
  const rBilling = billingHistory.filter(bh => bh.restaurant_id === rId).slice(0, 10);

  const rRes = useMemo(() => reservations.filter(r => r.restaurant_id === rId), [reservations, rId]);
  const now = new Date();
  const d30 = subDays(now, 30);
  const d60 = subDays(now, 60);

  const res30d = rRes.filter(r => new Date(r.created_at) >= d30);
  const resPrev30d = rRes.filter(r => new Date(r.created_at) >= d60 && new Date(r.created_at) < d30);

  const dayDistribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    res30d.forEach(r => {
      try { counts[getDay(parseISO(r.date))]++; } catch {}
    });
    return dayNames.map((name, i) => ({ day: name, count: counts[i] }));
  }, [res30d]);

  const hourDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    res30d.forEach(r => {
      const hour = r.time_slot?.split(":")[0] ?? "?";
      counts[hour] = (counts[hour] ?? 0) + 1;
    });
    return Object.entries(counts)
      .map(([hour, count]) => ({ hour: `${hour}h`, count }))
      .sort((a, b) => a.hour.localeCompare(b.hour));
  }, [res30d]);

  const avgLeadTime = useMemo(() => {
    const valid = rRes.filter(r => r.date && r.created_at);
    if (valid.length === 0) return null;
    const total = valid.reduce((s, r) => {
      const lead = differenceInDays(parseISO(r.date), new Date(r.created_at));
      return s + Math.max(0, lead);
    }, 0);
    return Math.round((total / valid.length) * 10) / 10;
  }, [rRes]);

  const weeklyTrend = useMemo(() => {
    const weeks: { week: string; count: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const ws = subDays(now, (i + 1) * 7);
      const we = subDays(now, i * 7);
      const count = rRes.filter(r => {
        const d = new Date(r.created_at);
        return d >= ws && d < we;
      }).length;
      weeks.push({ week: `S-${i}`, count });
    }
    return weeks;
  }, [rRes]);

  const ownerEvents = useMemo(() =>
    events.filter(e => e.user_id === (restaurant?.owner_user_id ?? "")),
    [events, restaurant?.owner_user_id]
  );
  const ownerEvents30d = ownerEvents.filter(e => new Date(e.created_at) >= d30);

  const topFeatures = useMemo(() => {
    const map = new Map<string, number>();
    ownerEvents30d
      .filter(e => e.event_type !== "page_view")
      .forEach(e => map.set(e.event_type, (map.get(e.event_type) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([feature, count]) => ({ feature, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [ownerEvents30d]);

  if (!restaurant) return null;

  const subStatus = restaurant.is_founder
    ? "Founder"
    : subscription?.status === "active"
      ? "Ativo"
      : subscription?.status === "trial"
        ? "Trial"
        : subscription?.status === "expired"
          ? "Vencido"
          : subscription?.status === "cancelled"
            ? "Cancelado"
            : "Sem assinatura";

  const subStatusVariant: "default" | "secondary" | "destructive" | "outline" =
    subStatus === "Ativo" || subStatus === "Founder" ? "default"
      : subStatus === "Trial" ? "secondary"
        : subStatus === "Vencido" || subStatus === "Cancelado" ? "destructive"
          : "outline";

  const totalRevenue = rBilling.reduce((s: number, bh: any) => bh.status === "paid" ? s + bh.amount_cents : s, 0);

  const activeAddons = rAddons
    .filter(ra => ra.status !== "cancelled")
    .map(ra => {
      const def = addons.find(a => a.id === ra.addon_id);
      return { ...ra, name: def?.name ?? "Add-on", price: def?.price_cents ?? 0 };
    });

  const completed = rRes.filter(r => ["confirmed", "checked_in", "no_show"].includes(r.status));
  const noShows = rRes.filter(r => r.status === "no_show").length;
  const noShowRate = completed.length > 0 ? Math.round((noShows / completed.length) * 100) : 0;
  const cancelled = rRes.filter(r => r.status === "cancelled").length;
  const cancelRate = rRes.length > 0 ? Math.round((cancelled / rRes.length) * 100) : 0;

  const maxCap = restaurant.max_capacity_per_slot;
  const confirmedToday = rRes.filter(r => r.date === format(now, "yyyy-MM-dd") && ["confirmed", "checked_in"].includes(r.status));
  const todayPeople = confirmedToday.reduce((s, r) => s + r.people_count, 0);
  const occupancy = maxCap ? Math.round((todayPeople / maxCap) * 100) : null;

  const loginCount = ownerEvents30d.filter(e => e.event_type === "page_view").length;

  // --- Risk Indicators ---
  const reservationDrop = resPrev30d.length > 0
    ? Math.round(((res30d.length - resPrev30d.length) / resPrev30d.length) * 100)
    : null;

  const usageDrop = (() => {
    const prevEvents = ownerEvents.filter(e => new Date(e.created_at) >= d60 && new Date(e.created_at) < d30).length;
    if (prevEvents === 0) return null;
    return Math.round(((ownerEvents30d.length - prevEvents) / prevEvents) * 100);
  })();

  const recentAddonCancellations = rAddons.filter(ra =>
    ra.status === "cancelled" && ra.cancelled_at && new Date(ra.cancelled_at) >= d30
  );

  const risks: { label: string; severity: "critical" | "warning" | "ok" }[] = [];
  if (reservationDrop !== null && reservationDrop < -20) {
    risks.push({ label: `Queda de ${Math.abs(reservationDrop)}% nas reservas (vs mês anterior)`, severity: "critical" });
  }
  if (usageDrop !== null && usageDrop < -30) {
    risks.push({ label: `Redução de ${Math.abs(usageDrop)}% no uso da plataforma`, severity: "warning" });
  }
  if (recentAddonCancellations.length > 0) {
    risks.push({ label: `${recentAddonCancellations.length} add-on(s) cancelado(s) recentemente`, severity: "warning" });
  }
  if (intel?.daysSinceLastActivity !== null && (intel?.daysSinceLastActivity ?? 0) > 14) {
    risks.push({ label: `Inativo há ${intel?.daysSinceLastActivity} dias`, severity: "critical" });
  }
  if (risks.length === 0) {
    risks.push({ label: "Nenhum indicador de risco detectado", severity: "ok" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-0">
        {/* Header */}
        <DialogHeader className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <div className="flex items-center gap-3">
            {restaurant.images && restaurant.images.length > 0 ? (
              <img src={restaurant.images[0]} alt={restaurant.name} className="h-10 w-10 rounded-lg object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted">
                <Store className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div>
              <DialogTitle className="font-serif text-xl">{restaurant.name}</DialogTitle>
              <p className="text-sm text-muted-foreground">{restaurant.location}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant={subStatusVariant}>{subStatus}</Badge>
              {intel && (
                <Badge variant={intel.healthStatus === "healthy" ? "default" : intel.healthStatus === "at_risk" ? "secondary" : "destructive"}>
                  Score: {intel.healthScore}
                </Badge>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 px-6 py-6">
          {/* ═══ 1. ASSINATURA ═══ */}
          <section>
            <h3 className="font-serif text-base font-semibold flex items-center gap-2 mb-3">
              <CreditCard className="h-4 w-4 text-primary" /> Assinatura
            </h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge variant={subStatusVariant} className="mt-1">{subStatus}</Badge>
                  {subscription?.status === "trial" && (
                    <p className="text-[10px] text-muted-foreground mt-1">até {subscription.trial_end}</p>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">Receita Gerada</p>
                  <p className="text-lg font-bold mt-1">{fmt(totalRevenue)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">Add-ons Ativos</p>
                  <p className="text-lg font-bold mt-1">{activeAddons.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">MRR Restaurante</p>
                  <p className="text-lg font-bold mt-1">
                    {restaurant.is_founder ? "R$ 0" : fmt(
                      (subscription?.status === "active" ? subscription.base_price_cents : 0)
                      + activeAddons.reduce((s, a) => s + a.price, 0)
                    )}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Active addons */}
            {activeAddons.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {activeAddons.map(a => (
                  <Badge key={a.id} variant="outline" className="text-xs gap-1">
                    <Puzzle className="h-3 w-3" /> {a.name} · {fmt(a.price)}/mês
                  </Badge>
                ))}
              </div>
            )}

            {/* Billing history */}
            {rBilling.length > 0 && (
              <div className="mt-3 text-xs border rounded-lg overflow-hidden">
                <div className="grid grid-cols-4 gap-2 bg-muted p-2 font-medium">
                  <span>Data</span><span>Descrição</span><span className="text-right">Valor</span><span className="text-right">Status</span>
                </div>
                {rBilling.map(bh => (
                  <div key={bh.id} className="grid grid-cols-4 gap-2 p-2 border-t">
                    <span>{bh.billing_date}</span>
                    <span className="truncate">{bh.description}</span>
                    <span className="text-right">{fmt(bh.amount_cents)}</span>
                    <span className="text-right">
                      <Badge variant={bh.status === "paid" ? "default" : "destructive"} className="text-[9px]">
                        {bh.status === "paid" ? "Pago" : "Falhou"}
                      </Badge>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <Separator />

          {/* ═══ 2. MÉTRICAS OPERACIONAIS ═══ */}
          <section>
            <h3 className="font-serif text-base font-semibold flex items-center gap-2 mb-3">
              <BarChart3 className="h-4 w-4 text-primary" /> Métricas Operacionais
            </h3>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">Reservas (30d)</p>
                  <p className="text-lg font-bold">{res30d.length}</p>
                  {reservationDrop !== null && (
                    <span className={`text-[10px] font-semibold ${reservationDrop >= 0 ? "text-accent" : "text-destructive"}`}>
                      {reservationDrop >= 0 ? "+" : ""}{reservationDrop}% vs anterior
                    </span>
                  )}
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">No-show</p>
                  <p className="text-lg font-bold">{noShowRate}%</p>
                  <p className="text-[10px] text-muted-foreground">{noShows} de {completed.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">Cancelamento</p>
                  <p className="text-lg font-bold">{cancelRate}%</p>
                  <p className="text-[10px] text-muted-foreground">{cancelled} de {rRes.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-muted-foreground">{occupancy !== null ? "Ocupação Hoje" : "Antecedência Média"}</p>
                  <p className="text-lg font-bold">{occupancy !== null ? `${occupancy}%` : avgLeadTime !== null ? `${avgLeadTime}d` : "—"}</p>
                </CardContent>
              </Card>
            </div>

            {/* Trend + Day/Hour charts */}
            <div className="grid gap-4 mt-4 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader className="pb-1 pt-3 px-3">
                  <CardTitle className="text-xs">Tendência Semanal</CardTitle>
                </CardHeader>
                <CardContent className="px-3 pb-3">
                  <ResponsiveContainer width="100%" height={120}>
                    <AreaChart data={weeklyTrend}>
                      <Area type="monotone" dataKey="count" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.15)" strokeWidth={1.5} />
                      <Tooltip />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-1 pt-3 px-3">
                  <CardTitle className="text-xs">Dias Mais Fortes</CardTitle>
                </CardHeader>
                <CardContent className="px-3 pb-3">
                  <ResponsiveContainer width="100%" height={120}>
                    <BarChart data={dayDistribution}>
                      <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={20} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        {dayDistribution.map((d, i) => (
                          <Cell key={i} fill={d.count === Math.max(...dayDistribution.map(x => x.count)) ? "hsl(var(--primary))" : "hsl(var(--muted-foreground) / 0.3)"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-1 pt-3 px-3">
                  <CardTitle className="text-xs">Horários Demandados</CardTitle>
                </CardHeader>
                <CardContent className="px-3 pb-3">
                  <ResponsiveContainer width="100%" height={120}>
                    <BarChart data={hourDistribution}>
                      <XAxis dataKey="hour" tick={{ fontSize: 10 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} width={20} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                        {hourDistribution.map((d, i) => (
                          <Cell key={i} fill={d.count === Math.max(...hourDistribution.map(x => x.count)) ? "hsl(var(--accent))" : "hsl(var(--muted-foreground) / 0.3)"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            <ReservationHeatmap reservations={res30d} />
          </section>

          <Separator />

          {/* ═══ 3. ADOÇÃO DE PLATAFORMA ═══ */}
          <section>
            <h3 className="font-serif text-base font-semibold flex items-center gap-2 mb-3">
              <Activity className="h-4 w-4 text-accent" /> Adoção de Plataforma
            </h3>

            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <CardContent className="p-3 text-center">
                  <LogIn className="h-4 w-4 text-primary mx-auto mb-1" />
                  <p className="text-lg font-bold">{loginCount}</p>
                  <p className="text-xs text-muted-foreground">Page views (30d)</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <Clock className="h-4 w-4 text-primary mx-auto mb-1" />
                  <p className="text-lg font-bold">
                    {intel?.daysSinceLastActivity !== null ? `${intel?.daysSinceLastActivity}d` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">Desde última atividade</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-3 text-center">
                  <Puzzle className="h-4 w-4 text-accent mx-auto mb-1" />
                  <p className="text-lg font-bold">{activeAddons.length}</p>
                  <p className="text-xs text-muted-foreground">Add-ons em uso</p>
                </CardContent>
              </Card>
            </div>

            {topFeatures.length > 0 && (
              <Card className="mt-3">
                <CardHeader className="pb-1 pt-3 px-4">
                  <CardTitle className="text-xs">Funcionalidades Mais Utilizadas (30d)</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  <div className="space-y-2">
                    {topFeatures.map(f => {
                      const maxCount = topFeatures[0]?.count ?? 1;
                      return (
                        <div key={f.feature}>
                          <div className="flex items-center justify-between text-xs mb-0.5">
                            <span className="truncate">{f.feature}</span>
                            <span className="text-muted-foreground">{f.count}x</span>
                          </div>
                          <Progress value={(f.count / maxCount) * 100} className="h-1.5" />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
          </section>

          <Separator />

          {/* ═══ 4. INDICADORES DE RISCO ═══ */}
          <section>
            <h3 className="font-serif text-base font-semibold flex items-center gap-2 mb-3">
              <AlertTriangle className="h-4 w-4 text-destructive" /> Indicadores de Risco
            </h3>

            <div className="space-y-2">
              {risks.map((risk, i) => {
                const colors = {
                  critical: "border-destructive/20 bg-destructive/5 text-destructive",
                  warning: "border-warning/20 bg-warning/5 text-warning",
                  ok: "border-accent/20 bg-accent/5 text-accent",
                };
                const icons = {
                  critical: <XCircle className="h-4 w-4" />,
                  warning: <AlertTriangle className="h-4 w-4" />,
                  ok: <CheckCircle className="h-4 w-4" />,
                };
                return (
                  <div key={i} className={`flex items-center gap-3 rounded-lg border p-3 ${colors[risk.severity]}`}>
                    {icons[risk.severity]}
                    <span className="text-sm font-medium">{risk.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RestaurantDetailModal;
