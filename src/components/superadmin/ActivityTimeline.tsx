import { useState, useMemo } from "react";
import { format, subDays, parseISO, differenceInDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Activity, AlertTriangle, CalendarCheck, Clock, Eye, Filter,
  LogIn, MousePointerClick, Settings, TrendingDown, TrendingUp,
  Utensils, XCircle, Zap, BarChart3, Search, UserX, UserCheck,
} from "lucide-react";
import type { AnalyticsEvent, RestaurantIntel } from "@/hooks/useSuperAdminIntelligence";
import type { Tables } from "@/integrations/supabase/types";
import ReservationAnalytics from "./ReservationAnalytics";

type Reservation = Tables<"reservations">;
type Restaurant = Tables<"restaurants">;
type Profile = Tables<"profiles">;

// --- Event category config ---
const categoryConfig: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  page_view: { icon: Eye, label: "Visualização", color: "text-blue-500" },
  navigation: { icon: MousePointerClick, label: "Navegação", color: "text-indigo-500" },
  interaction: { icon: Zap, label: "Interação", color: "text-amber-500" },
  reservation: { icon: CalendarCheck, label: "Reserva", color: "text-accent" },
  settings: { icon: Settings, label: "Configuração", color: "text-purple-500" },
  login: { icon: LogIn, label: "Login", color: "text-emerald-500" },
  error: { icon: XCircle, label: "Erro", color: "text-destructive" },
};

function getCategoryConfig(event: AnalyticsEvent) {
  const type = event.event_type?.toLowerCase() ?? "";
  const category = event.event_category?.toLowerCase() ?? "";

  if (type.includes("error") || type.includes("fail")) return categoryConfig.error;
  if (type.includes("login") || type.includes("auth") || type.includes("signup")) return categoryConfig.login;
  if (type.includes("reservation") || type.includes("reserva") || type.includes("booking")) return categoryConfig.reservation;
  if (type.includes("setting") || type.includes("config")) return categoryConfig.settings;
  if (category === "page_view" || type.includes("page_view")) return categoryConfig.page_view;
  if (category === "navigation") return categoryConfig.navigation;
  return categoryConfig.interaction;
}

// --- Diagnosis engine ---
interface Diagnosis {
  text: string;
  severity: "info" | "warning" | "critical";
}

function generateDiagnoses(
  events: AnalyticsEvent[],
  reservations: Reservation[],
  intel: RestaurantIntel | null,
  userMode: boolean,
  userRestaurants: Restaurant[],
): Diagnosis[] {
  const diags: Diagnosis[] = [];

  // USER-ONLY diagnoses (no restaurant)
  if (userMode && userRestaurants.length === 0) {
    if (events.length === 0) {
      diags.push({ text: "Criou conta mas nunca realizou nenhuma ação registrada", severity: "critical" });
      return diags;
    }

    const loginEvents = events.filter(e => e.event_type.includes("login") || e.event_type.includes("signup") || e.event_type.includes("page_view"));
    const uniqueLoginDays = new Set(loginEvents.map(e => e.created_at.slice(0, 10)));

    if (uniqueLoginDays.size <= 1) {
      diags.push({ text: "Não retornou após primeiro login", severity: "critical" });
    }

    const registerVisits = events.filter(e =>
      e.page_path?.includes("register") || e.page_path?.includes("cadastr") || e.event_type.includes("register")
    );
    const onboardingVisits = events.filter(e =>
      e.page_path?.includes("onboarding") || e.page_path?.includes("wizard") || e.page_path?.includes("register-restaurant")
    );

    if (registerVisits.length > 0) {
      diags.push({ text: `Visitou página de cadastro de restaurante ${registerVisits.length}x mas não finalizou`, severity: "warning" });
    } else if (onboardingVisits.length > 0) {
      diags.push({ text: `Iniciou onboarding ${onboardingVisits.length}x mas não finalizou`, severity: "warning" });
    } else {
      diags.push({ text: "Criou conta mas não iniciou onboarding de restaurante", severity: "warning" });
    }

    const settingsVisits = events.filter(e => e.page_path?.includes("settings")).length;
    if (settingsVisits > 0) {
      diags.push({ text: `Explorou configurações ${settingsVisits}x antes de ativar`, severity: "info" });
    }

    const restaurantPageVisits = events.filter(e => e.page_path?.includes("/r/") || e.page_path?.includes("restaurante")).length;
    if (restaurantPageVisits > 0) {
      diags.push({ text: `Explorou ${restaurantPageVisits} páginas de restaurantes antes de criar o próprio`, severity: "info" });
    }

    const errors = events.filter(e => e.event_type.includes("error") || e.event_type.includes("fail"));
    if (errors.length >= 2) {
      diags.push({ text: `${errors.length} erros detectados — possível fricção técnica`, severity: "critical" });
    }

    return diags;
  }

  // RESTAURANT-LEVEL diagnoses (existing logic)
  if (!intel) return diags;

  const agendaViews = events.filter(
    (e) => e.page_path?.includes("admin") || e.event_type.includes("agenda")
  ).length;
  const resCreated = reservations.length;
  if (agendaViews >= 5 && resCreated === 0) {
    diags.push({ text: `Visitou agenda ${agendaViews}x mas não criou reserva`, severity: "warning" });
  }

  const settingsVisits = events.filter(
    (e) => e.page_path?.includes("settings") || e.event_type.includes("setting")
  ).length;
  if (settingsVisits === 0 && events.length > 5) {
    diags.push({ text: "Nunca acessou configurações", severity: "info" });
  }

  const last14d = subDays(new Date(), 14);
  const loginsLast14d = events.filter(
    (e) => (e.event_type.includes("login") || e.event_type.includes("page_view")) &&
      new Date(e.created_at) >= last14d
  );
  const uniqueDays = new Set(loginsLast14d.map((e) => e.created_at.slice(0, 10)));
  if (uniqueDays.size <= 1 && events.length > 0) {
    diags.push({ text: `Apenas ${uniqueDays.size} dia(s) de acesso nos últimos 14 dias`, severity: "warning" });
  }

  const errors = events.filter(
    (e) => e.event_type.includes("error") || e.event_type.includes("fail")
  );
  if (errors.length >= 3) {
    diags.push({ text: `${errors.length} tentativas com erro detectadas`, severity: "critical" });
  }

  if (resCreated > 0 && !intel.hasAutoConfirm) {
    diags.push({ text: "Criou reservas mas nunca ativou confirmação automática", severity: "info" });
  }

  if (!intel.hasTables) {
    diags.push({ text: "Não configurou mesas no sistema", severity: "warning" });
  }

  if (!intel.hasAgenda) {
    diags.push({ text: "Não configurou agenda/horários de funcionamento", severity: "critical" });
  }

  if (intel.cancelRate > 0.2 && intel.totalReservations >= 5) {
    diags.push({ text: `Taxa de cancelamento alta: ${Math.round(intel.cancelRate * 100)}%`, severity: "critical" });
  }

  if (intel.noShowRate > 0.15 && intel.totalReservations >= 5) {
    diags.push({ text: `Taxa de no-show: ${Math.round(intel.noShowRate * 100)}%`, severity: "warning" });
  }

  return diags;
}

// --- KPIs ---
interface DerivedKPIs {
  loginFrequency: string;
  activationStatus: string;
  activationColor: string;
  totalEvents: number;
  criticalActions: { done: number; total: number };
  reservationFunnel: { views: number; created: number; confirmed: number };
}

function derivedKPIs(
  events: AnalyticsEvent[],
  reservations: Reservation[],
  intel: RestaurantIntel | null,
  userMode: boolean,
  userRestaurants: Restaurant[],
): DerivedKPIs {
  const last30d = subDays(new Date(), 30);
  const recentEvents = events.filter((e) => new Date(e.created_at) >= last30d);
  const uniqueLoginDays = new Set(
    recentEvents
      .filter((e) => e.event_type.includes("page_view") || e.event_type.includes("login"))
      .map((e) => e.created_at.slice(0, 10))
  );

  const freq =
    uniqueLoginDays.size >= 20
      ? "Diário"
      : uniqueLoginDays.size >= 10
        ? "Frequente"
        : uniqueLoginDays.size >= 4
          ? "Semanal"
          : uniqueLoginDays.size >= 1
            ? "Esporádico"
            : "Ausente";

  // User without restaurant
  if (userMode && userRestaurants.length === 0) {
    const hasVisitedRegister = events.some(e => e.page_path?.includes("register"));
    const hasExploredSystem = events.length > 3;

    let activationStatus = "Sem ativação";
    let activationColor = "text-destructive";
    if (hasVisitedRegister) { activationStatus = "Em onboarding"; activationColor = "text-amber-500"; }
    else if (hasExploredSystem) { activationStatus = "Explorando"; activationColor = "text-blue-500"; }
    else if (events.length > 0) { activationStatus = "Login único"; activationColor = "text-muted-foreground"; }

    const criticalDone = [
      events.length > 0, // logged in
      hasVisitedRegister, // started onboarding
      false, // created restaurant
      false, // first reservation
    ].filter(Boolean).length;

    return {
      loginFrequency: freq,
      activationStatus,
      activationColor,
      totalEvents: events.length,
      criticalActions: { done: criticalDone, total: 4 },
      reservationFunnel: { views: 0, created: 0, confirmed: 0 },
    };
  }

  const criticalDone = [
    intel?.hasAgenda,
    intel?.hasTables,
    intel?.hasAutoConfirm || intel?.hasNotificationChannel,
    intel?.hasAnyReservation,
  ].filter(Boolean).length;

  const views = events.filter((e) => e.page_path?.includes("restaurante")).length;
  const created = reservations.length;
  const confirmed = reservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length;

  let activationStatus = "Baixa adoção";
  let activationColor = "text-destructive";
  if (intel) {
    if (intel.healthScore >= 75) { activationStatus = "Uso saudável"; activationColor = "text-accent"; }
    else if (intel.healthScore >= 40) { activationStatus = "Em risco"; activationColor = "text-warning"; }
    else if (intel.hasAnyReservation) { activationStatus = "Ativado parcial"; activationColor = "text-amber-500"; }
  }

  return {
    loginFrequency: freq,
    activationStatus,
    activationColor,
    totalEvents: events.length,
    criticalActions: { done: criticalDone, total: 4 },
    reservationFunnel: { views, created, confirmed },
  };
}

// --- Risk alerts ---
interface RiskAlert {
  text: string;
  icon: React.ElementType;
}

function detectRisks(
  events: AnalyticsEvent[],
  reservations: Reservation[],
  intel: RestaurantIntel | null,
  userMode: boolean,
  userRestaurants: Restaurant[],
  profile: Profile | null,
): RiskAlert[] {
  const risks: RiskAlert[] = [];

  // User without restaurant risks
  if (userMode && userRestaurants.length === 0 && profile) {
    const daysSinceSignup = differenceInDays(new Date(), new Date(profile.created_at));

    if (events.length === 0) {
      risks.push({ text: "Nenhuma ação registrada após cadastro", icon: UserX });
    }

    if (daysSinceSignup >= 3 && userRestaurants.length === 0) {
      risks.push({ text: `${daysSinceSignup} dias sem criar restaurante`, icon: Clock });
    }

    const uniqueLoginDays = new Set(events.filter(e => e.event_type.includes("page_view") || e.event_type.includes("login")).map(e => e.created_at.slice(0, 10)));
    if (uniqueLoginDays.size <= 1 && events.length > 0) {
      risks.push({ text: "Apenas 1 sessão registrada", icon: TrendingDown });
    }

    const errors = events.filter(e => e.event_type.includes("error") || e.event_type.includes("fail"));
    if (errors.length >= 2) {
      risks.push({ text: `${errors.length} erros detectados`, icon: XCircle });
    }

    return risks;
  }

  if (!intel) return risks;

  const errors = events.filter((e) => e.event_type.includes("error") || e.event_type.includes("fail"));
  if (errors.length >= 3) {
    risks.push({ text: `${errors.length} tentativas com erro`, icon: XCircle });
  }

  if (intel.daysSinceLastActivity !== null && intel.daysSinceLastActivity > 7) {
    risks.push({ text: `Sem atividade há ${intel.daysSinceLastActivity} dias`, icon: Clock });
  }

  if (!intel.hasAnyReservation && intel.daysSinceLastActivity !== null) {
    const daysSinceCreation = Math.floor(
      (Date.now() - new Date(intel.restaurant.created_at).getTime()) / 86400000
    );
    if (daysSinceCreation >= 5) {
      risks.push({ text: `Sem reservas ${daysSinceCreation} dias após cadastro`, icon: TrendingDown });
    }
  }

  if (intel.reservationsPrev7d > 2 && intel.reservations7d < intel.reservationsPrev7d * 0.6) {
    risks.push({ text: "Queda significativa de reservas WoW", icon: TrendingDown });
  }

  const cancelPages = events.filter((e) => e.page_path?.includes("cancel")).length;
  if (cancelPages >= 3) {
    risks.push({ text: `${cancelPages} visitas à página de cancelamento`, icon: AlertTriangle });
  }

  return risks;
}

// --- Main component ---
interface ActivityTimelineProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  // Restaurant mode (existing)
  restaurant?: Restaurant | null;
  intel?: RestaurantIntel | null;
  // User mode (new)
  profile?: Profile | null;
  userRestaurants?: Restaurant[];
  // Shared
  events: AnalyticsEvent[];
  reservations: Reservation[];
}

const ITEMS_PER_PAGE = 50;

const ActivityTimeline = ({
  open, onOpenChange, restaurant, intel, profile, userRestaurants = [], events, reservations,
}: ActivityTimelineProps) => {
  const [period, setPeriod] = useState("30");
  const [typeFilter, setTypeFilter] = useState("all");
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);

  // Determine mode
  const userMode = !!profile && !restaurant;
  const targetUserId = userMode ? profile?.id : restaurant?.owner_user_id;
  const title = userMode ? profile?.name ?? "Usuário" : restaurant?.name ?? "";
  const subtitle = userMode
    ? userRestaurants.length === 0
      ? "Usuário sem restaurante vinculado"
      : `${userRestaurants.length} restaurante(s) vinculado(s)`
    : "Timeline de atividade completa";

  // Filter events for user
  const ownerEvents = useMemo(() => {
    if (!targetUserId) return [];
    return events
      .filter((e) => e.user_id === targetUserId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [events, targetUserId]);

  const ownerReservations = useMemo(() => {
    if (userMode) return [];
    if (!restaurant) return [];
    return reservations.filter((r) => r.restaurant_id === restaurant.id);
  }, [reservations, restaurant, userMode]);

  // Apply filters
  const filteredEvents = useMemo(() => {
    const cutoff = subDays(new Date(), parseInt(period));
    let filtered = ownerEvents.filter((e) => new Date(e.created_at) >= cutoff);

    if (typeFilter !== "all") {
      filtered = filtered.filter((e) => {
        const cfg = getCategoryConfig(e);
        const key = Object.entries(categoryConfig).find(([, v]) => v === cfg)?.[0];
        return key === typeFilter;
      });
    }

    if (criticalOnly) {
      filtered = filtered.filter(
        (e) => e.event_type.includes("error") || e.event_type.includes("fail") ||
          e.event_type.includes("reservation")
      );
    }

    return filtered;
  }, [ownerEvents, period, typeFilter, criticalOnly]);

  const diagnoses = useMemo(
    () => generateDiagnoses(ownerEvents, ownerReservations, intel ?? null, userMode, userRestaurants),
    [ownerEvents, ownerReservations, intel, userMode, userRestaurants]
  );

  const kpis = useMemo(
    () => derivedKPIs(ownerEvents, ownerReservations, intel ?? null, userMode, userRestaurants),
    [ownerEvents, ownerReservations, intel, userMode, userRestaurants]
  );

  const risks = useMemo(
    () => detectRisks(ownerEvents, ownerReservations, intel ?? null, userMode, userRestaurants, profile ?? null),
    [ownerEvents, ownerReservations, intel, userMode, userRestaurants, profile]
  );

  const severityColor: Record<string, string> = {
    info: "bg-blue-50 border-blue-200 text-blue-800",
    warning: "bg-amber-50 border-amber-200 text-amber-800",
    critical: "bg-red-50 border-red-200 text-red-800",
  };

  if (!restaurant && !profile) return null;

  // User activation stage badge
  const userStageBadge = userMode ? (
    userRestaurants.length === 0 ? (
      <Badge variant="destructive" className="gap-1 text-xs">
        <UserX className="h-3 w-3" /> Sem restaurante
      </Badge>
    ) : userRestaurants.some(r => r.status === "approved") ? (
      <Badge variant="default" className="gap-1 text-xs">
        <UserCheck className="h-3 w-3" /> Restaurante ativo
      </Badge>
    ) : (
      <Badge className="gap-1 text-xs bg-amber-500 text-white">
        <Utensils className="h-3 w-3" /> Em onboarding
      </Badge>
    )
  ) : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-hidden p-0">
        <div className="flex h-full flex-col">
          {/* Header */}
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle className="flex items-center gap-2 font-serif">
              <Activity className="h-5 w-5 text-primary" />
              {title}
              {userStageBadge}
            </SheetTitle>
            <p className="text-sm text-muted-foreground">
              {subtitle}
            </p>
          </SheetHeader>

          <ScrollArea className="flex-1">
            <div className="space-y-5 p-6">
              {/* Risk Alerts */}
              {risks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {risks.map((r, i) => (
                    <Badge key={i} variant="destructive" className="gap-1 text-xs">
                      <r.icon className="h-3 w-3" />
                      {r.text}
                    </Badge>
                  ))}
                </div>
              )}

              {/* Auto-diagnosis */}
              {diagnoses.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-sm font-serif">
                      <Search className="h-4 w-4" /> Diagnóstico Automático
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1.5">
                    {diagnoses.map((d, i) => (
                      <div
                        key={i}
                        className={`rounded-md border px-3 py-2 text-xs ${severityColor[d.severity]}`}
                      >
                        {d.severity === "critical" && "🔴 "}
                        {d.severity === "warning" && "🟡 "}
                        {d.severity === "info" && "🔵 "}
                        {d.text}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Card className="p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Login</p>
                  <p className="text-sm font-bold">{kpis.loginFrequency}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Status</p>
                  <p className={`text-sm font-bold ${kpis.activationColor}`}>{kpis.activationStatus}</p>
                </Card>
                <Card className="p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {userMode && userRestaurants.length === 0 ? "Funil ativação" : "Ações críticas"}
                  </p>
                  <div className="flex items-center gap-2">
                    <Progress value={(kpis.criticalActions.done / kpis.criticalActions.total) * 100} className="h-1.5 flex-1" />
                    <span className="text-xs font-semibold">{kpis.criticalActions.done}/{kpis.criticalActions.total}</span>
                  </div>
                </Card>
                <Card className="p-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {userMode && userRestaurants.length === 0 ? "Eventos" : "Funil reservas"}
                  </p>
                  {userMode && userRestaurants.length === 0 ? (
                    <p className="text-sm font-bold">{kpis.totalEvents}</p>
                  ) : (
                    <p className="text-xs">
                      <span className="font-bold">{kpis.reservationFunnel.created}</span> criadas ·{" "}
                      <span className="font-bold text-accent">{kpis.reservationFunnel.confirmed}</span> confirmadas
                    </p>
                  )}
                </Card>
              </div>

              {/* Reservation Analytics (restaurant mode only) */}
              {!userMode && restaurant && (
                <ReservationAnalytics
                  reservations={ownerReservations}
                  restaurantCreatedAt={restaurant.created_at}
                />
              )}

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={period} onValueChange={setPeriod}>
                  <SelectTrigger className="h-8 w-[110px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 dias</SelectItem>
                    <SelectItem value="30">30 dias</SelectItem>
                    <SelectItem value="90">90 dias</SelectItem>
                    <SelectItem value="365">1 ano</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 w-[130px] text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos tipos</SelectItem>
                    {Object.entries(categoryConfig).map(([key, cfg]) => (
                      <SelectItem key={key} value={key}>{cfg.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant={criticalOnly ? "default" : "outline"}
                  className="h-8 text-xs gap-1"
                  onClick={() => setCriticalOnly(!criticalOnly)}
                >
                  <AlertTriangle className="h-3 w-3" />
                  Críticos
                </Button>
                <span className="ml-auto text-xs text-muted-foreground">
                  {filteredEvents.length} eventos
                </span>
              </div>

              <Separator />

              {/* Timeline */}
              {filteredEvents.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted-foreground">
                  Nenhum evento encontrado para este período
                </p>
              ) : (
                <div className="relative">
                  <div className="absolute left-[15px] top-0 bottom-0 w-px bg-border" />

                  <div className="space-y-1">
                    {filteredEvents.slice(0, visibleCount).map((event, i) => {
                      const cfg = getCategoryConfig(event);
                      const Icon = cfg.icon;
                      const prevEvent = filteredEvents[i - 1];
                      const showDateHeader =
                        !prevEvent ||
                        event.created_at.slice(0, 10) !== prevEvent.created_at.slice(0, 10);

                      return (
                        <div key={event.id}>
                          {showDateHeader && (
                            <div className="relative z-10 mb-2 mt-4 first:mt-0">
                              <span className="ml-9 inline-block rounded-full bg-secondary px-3 py-0.5 text-[10px] font-semibold text-secondary-foreground">
                                {format(parseISO(event.created_at), "dd MMM yyyy", { locale: ptBR })}
                              </span>
                            </div>
                          )}
                          <div className="relative flex items-start gap-3 py-1.5 pl-0">
                            <div className={`relative z-10 flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-card border ${cfg.color}`}>
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium truncate">
                                  {event.event_type.replace(/_/g, " ")}
                                </span>
                                <span className="text-[10px] text-muted-foreground shrink-0">
                                  {format(parseISO(event.created_at), "HH:mm")}
                                </span>
                              </div>
                              {event.page_path && (
                                <p className="text-[10px] text-muted-foreground truncate">
                                  {event.page_path}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {visibleCount < filteredEvents.length && (
                    <div className="mt-4 text-center">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setVisibleCount((v) => v + ITEMS_PER_PAGE)}
                      >
                        Carregar mais ({filteredEvents.length - visibleCount} restantes)
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default ActivityTimeline;
