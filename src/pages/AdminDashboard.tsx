import { useEffect, useState, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Users, Settings, UsersRound, BarChart3, Link2, Copy, CreditCard,
  Check, X, ChevronDown, Clock, Percent, CalendarCheck, ExternalLink, Sparkles, QrCode,
} from "lucide-react";
import { toast } from "sonner";
import ManualReservationForm from "@/components/ManualReservationForm";
import GuaranteeMetricsPanel from "@/components/GuaranteeMetricsPanel";
import EditReservationDialog from "@/components/EditReservationDialog";
import ReservationAgenda from "@/components/ReservationAgenda";
import type { Tables } from "@/integrations/supabase/types";
import { sendReservationEmail, notifyAdminCancellation } from "@/lib/email";
import { trackEvent } from "@/lib/analytics";
import { useSubscription } from "@/hooks/useSubscription";
import OnboardingResumeBanner from "@/components/OnboardingResumeBanner";
import PendingSetupBanner from "@/components/PendingSetupBanner";

type ReservationRow = Tables<"reservations">;

const OperatingModeBadge = ({ restaurantId, maxCapacity }: { restaurantId: string; maxCapacity: number | null }) => {
  const [mode, setMode] = useState("establishment");
  const [occupied, setOccupied] = useState(0);

  useEffect(() => {
    const load = async () => {
      const { data: ec } = await supabase.from("establishment_config").select("config").eq("establishment_id", restaurantId).maybeSingle();
      const m = (ec?.config as any)?.operating_mode || "establishment";
      setMode(m);

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      const currentSlot = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const { data: active } = await supabase.from("reservations").select("people_count")
        .eq("restaurant_id", restaurantId).eq("date", todayStr).eq("time_slot", currentSlot)
        .in("status", ["confirmed", "pending", "checked_in"]);
      setOccupied((active ?? []).reduce((s, r) => s + r.people_count, 0));
    };
    load();
  }, [restaurantId]);

  const modeLabel: Record<string, string> = { establishment: "Global", environments: "Ambientes", tables: "Mesas" };
  return (
    <span className="text-sm font-medium text-muted-foreground">
      Controle: {modeLabel[mode] ?? "Global"} · {occupied}/{maxCapacity ?? "—"} pessoas agora
    </span>
  );
};

const AdminDashboard = () => {
  const { user, userRole } = useAuth();
  const { hash } = useLocation();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingReservation, setEditingReservation] = useState<ReservationRow | null>(null);
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  const { subscription, isFounder, loading: subLoading } = useSubscription(restaurant?.id ?? null);

  // Scroll to reservations section when sidebar item "Reservas" is clicked
  useEffect(() => {
    if (hash === "#reservas") {
      // Defer to allow paint
      const t = setTimeout(() => {
        document.getElementById("section-reservas")?.scrollIntoView({ behavior: "smooth" });
      }, 50);
      return () => clearTimeout(t);
    }
  }, [hash]);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      let r: Tables<"restaurants"> | null = null;
      if (userRole === "superadmin") {
        const { data } = await supabase.from("restaurants").select("*").limit(1).maybeSingle();
        r = data;
      } else {
        const { data } = await supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
        r = data;
      }
      setRestaurant(r);
      if (r) {
        const { data: res } = await supabase
          .from("reservations")
          .select("*")
          .eq("restaurant_id", r.id)
          .order("date", { ascending: true })
          .order("time_slot", { ascending: true });
        setReservations(res ?? []);
      }
      setLoading(false);
    };
    fetchData();
  }, [user, userRole]);

  // Helper: trigger guarantee action if a hold exists for this reservation
  const triggerGuaranteeAction = async (reservationId: string, action: "capture" | "void" | "release", reason?: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("manage-guarantee", {
        body: { action, reservation_id: reservationId, reason },
      });
      if (error) {
        console.warn(`Guarantee ${action} failed (may not have hold):`, error);
      } else if (data?.success) {
        const labels: Record<string, string> = {
          capture: "Garantia capturada (no-show)",
          void: "Garantia estornada (cancelamento)",
          release: "Garantia liberada (check-in)",
        };
        toast.info(labels[action] || `Garantia: ${action}`);
      }
    } catch {
      // No hold exists or function not deployed — silently ignore
    }
  };

  const updateStatus = async (id: string, status: string) => {
    const updateData: Record<string, unknown> = { status };
    if (status === "checked_in") updateData.checked_in_at = new Date().toISOString();

    const { error } = await supabase
      .from("reservations")
      .update(updateData as any)
      .eq("id", id);

    if (error) {
      toast.error("Erro ao atualizar reserva");
    } else {
      if (status === "confirmed") {
        sendReservationEmail("confirmation", id);
        trackEvent({ eventType: "reservation_confirmed", category: "reservation", restaurantId: restaurant?.id });
      }
      if (status === "cancelled") {
        sendReservationEmail("cancellation", id);
        notifyAdminCancellation(id);
        trackEvent({ eventType: "reservation_cancelled", category: "reservation", restaurantId: restaurant?.id });
        triggerGuaranteeAction(id, "void", "admin_cancel");
      }
      if (status === "checked_in") {
        trackEvent({ eventType: "reservation_checkin", category: "reservation", restaurantId: restaurant?.id });
        triggerGuaranteeAction(id, "release", "checked_in");
      }
      toast.success("Reserva atualizada");
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updateData } as ReservationRow : r))
      );
    }
  };

  const handleNoShow = async (id: string) => {
    const { error } = await supabase
      .from("reservations")
      .update({ status: "no_show" } as any)
      .eq("id", id);
    if (error) {
      toast.error("Erro ao registrar no-show");
    } else {
      trackEvent({ eventType: "reservation_noshow", category: "reservation", restaurantId: restaurant?.id });
      triggerGuaranteeAction(id, "capture", "no_show");
      toast.success("No-show registrado");
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: "no_show" as any } : r))
      );
    }
  };

  const handleAdminCancel = async (reservation: ReservationRow) => {
    if (!user) return;
    const { error } = await supabase
      .from("reservations")
      .update({ status: "cancelled" } as any)
      .eq("id", reservation.id);

    if (error) {
      toast.error("Erro ao cancelar reserva");
      return;
    }

    await supabase.from("reservation_audit_logs" as any).insert({
      reservation_id: reservation.id,
      restaurant_id: restaurant!.id,
      changed_by: user.id,
      action: "cancel",
      changes: { status: { from: reservation.status, to: "cancelled" } },
    });

    sendReservationEmail("cancellation", reservation.id);
    notifyAdminCancellation(reservation.id);
    triggerGuaranteeAction(reservation.id, "void", "admin_cancel");
    toast.success("Reserva cancelada");
    setReservations((prev) =>
      prev.map((r) => (r.id === reservation.id ? { ...r, status: "cancelled" as any } : r))
    );
  };

  const refreshReservations = () => {
    if (!restaurant) return;
    supabase
      .from("reservations")
      .select("*")
      .eq("restaurant_id", restaurant.id)
      .order("date", { ascending: true })
      .order("time_slot", { ascending: true })
      .then(({ data }) => setReservations(data ?? []));
  };

  // ─── Derived metrics (memoized) ───
  const today = useMemo(() => new Date().toISOString().split("T")[0], []);

  const todayReservations = useMemo(
    () => reservations.filter((r) => r.date === today && r.status !== "cancelled" && r.status !== "no_show"),
    [reservations, today]
  );

  const peopleToday = useMemo(
    () => todayReservations.reduce((sum, r) => sum + r.people_count, 0),
    [todayReservations]
  );

  const confirmedToday = useMemo(
    () => todayReservations.filter((r) => r.status === "confirmed" || r.status === "checked_in").length,
    [todayReservations]
  );

  const pendingToday = useMemo(
    () => todayReservations.filter((r) => r.status === "pending"),
    [todayReservations]
  );

  const confirmedPeopleToday = useMemo(
    () => todayReservations
      .filter((r) => r.status === "confirmed" || r.status === "checked_in")
      .reduce((sum, r) => sum + r.people_count, 0),
    [todayReservations]
  );

  const maxCapacity = (restaurant as any)?.max_capacity_per_slot ?? null;
  // For occupancy we use total operating slots * capacity, but simpler: just use max_capacity_per_slot as total capacity reference
  // Since max_capacity_per_slot is per-slot, we estimate daily capacity as capacity * number of slots today
  // For simplicity, show confirmed people / max_capacity_per_slot as a rough %
  const occupancyPercent = maxCapacity ? Math.round((confirmedPeopleToday / maxCapacity) * 100) : null;

  const restaurantSlug = (restaurant as any)?.slug;
  const publicUrl = restaurantSlug ? `${window.location.origin}/r/${restaurantSlug}` : null;

  const copyLink = () => {
    if (publicUrl) {
      navigator.clipboard.writeText(publicUrl);
      trackEvent({ eventType: "link_copied", category: "interaction", restaurantId: restaurant?.id });
      toast.success("Link copiado!");
    }
  };

  if (loading || subLoading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center">
        <h1 className="mb-4 font-serif text-2xl font-bold">Painel do Restaurante</h1>
        <p className="mb-6 text-muted-foreground">Você não tem um restaurante cadastrado ainda.</p>
        <Link to="/register-restaurant"><Button>Cadastrar Restaurante</Button></Link>
      </div>
    );
  }

  // Access control: block if subscription expired and not founder (superadmins bypass)
  const isExpired = subscription && subscription.status === "expired" && !isFounder && userRole !== "superadmin";
  const isTrialExpired = subscription && subscription.status === "trial" && !isFounder && userRole !== "superadmin" &&
    new Date(subscription.trial_end) < new Date();

  if (isExpired || isTrialExpired) {
    return (
      <div className="container max-w-lg py-20 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10">
          <CreditCard className="h-8 w-8 text-destructive" />
        </div>
        <h1 className="mb-2 font-serif text-2xl font-bold">Assinatura Inativa</h1>
        <p className="mb-6 text-muted-foreground">
          Seu período de trial expirou. Ative sua assinatura para continuar usando o painel.
        </p>
        <Link to="/admin/subscription"><Button size="lg">Ver Meu Plano</Button></Link>
      </div>
    );
  }

  return (
    <div className="container py-8 sm:py-12">
      {restaurant && <OnboardingResumeBanner restaurantId={restaurant.id} />}
      {restaurant && restaurant.status === "pending" && <PendingSetupBanner restaurantId={restaurant.id} />}
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold sm:text-3xl">{restaurant.name}</h1>
          <p className="text-sm text-muted-foreground">Painel operacional</p>
          <OperatingModeBadge restaurantId={restaurant.id} maxCapacity={maxCapacity} />
        </div>
        <div className="flex gap-2">
          <Link to="/admin/experiences">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Experiências</span>
            </Button>
          </Link>
          <Link to="/admin/menu-digital">
            <Button variant="outline" size="sm" className="gap-1.5">
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">Menu Digital</span>
            </Button>
          </Link>
          <Link to="/admin/waitlist">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Fila</span>
            </Button>
          </Link>
          <Link to="/admin/analytics">
            <Button variant="outline" size="sm" className="gap-1.5">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Relatórios</span>
            </Button>
          </Link>
          <Link to="/admin/customers">
            <Button variant="outline" size="sm" className="gap-1.5">
              <UsersRound className="h-4 w-4" />
              <span className="hidden sm:inline">Clientes</span>
            </Button>
          </Link>
          <Link to="/admin/subscription">
            <Button variant="outline" size="sm" className="gap-1.5">
              <CreditCard className="h-4 w-4" />
              <span className="hidden sm:inline">Plano</span>
            </Button>
          </Link>
          <Link to="/admin/settings">
            <Button variant="outline" size="sm" className="gap-1.5">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Configurações</span>
            </Button>
          </Link>
          <ManualReservationForm restaurant={restaurant} onCreated={refreshReservations} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className={`mb-6 grid gap-3 ${occupancyPercent !== null ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
        {/* Pessoas hoje — primary card */}
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-3xl font-bold text-primary">{peopleToday}</p>
              <p className="text-xs text-muted-foreground">Pessoas hoje</p>
            </div>
          </CardContent>
        </Card>

        {/* Confirmadas hoje */}
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10">
              <CalendarCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-3xl font-bold">{confirmedToday}</p>
              <p className="text-xs text-muted-foreground">Confirmadas hoje</p>
            </div>
          </CardContent>
        </Card>

        {/* Pendentes hoje — actionable */}
        <Card className={pendingToday.length > 0 ? "border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20" : ""}>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="text-3xl font-bold">{pendingToday.length}</p>
              <p className="text-xs text-muted-foreground">Pendentes hoje</p>
            </div>
            {pendingToday.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 border-amber-500/40 text-amber-700 hover:bg-amber-100 hover:text-amber-800 text-xs"
                onClick={() => setPendingModalOpen(true)}
              >
                Confirmar agora
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Ocupação hoje */}
        {occupancyPercent !== null && (
          <Card>
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10">
                <Percent className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <p className="text-3xl font-bold">{occupancyPercent}%</p>
                <p className="text-xs text-muted-foreground">Ocupação hoje</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Public link — collapsible secondary section */}
      {publicUrl && (
        <Collapsible open={linkOpen} onOpenChange={setLinkOpen} className="mb-6">
          <CollapsibleTrigger asChild>
            <button className="flex w-full items-center gap-2 rounded-lg border bg-card px-4 py-2.5 text-sm text-muted-foreground hover:bg-accent/50 transition-colors">
              <Link2 className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">Link público de reservas</span>
              <code className="ml-2 hidden text-xs text-primary sm:inline">{publicUrl}</code>
              <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${linkOpen ? "rotate-180" : ""}`} />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="flex items-center gap-2 px-4 py-3 border border-t-0 rounded-b-lg bg-muted/30">
              <p className="flex-1 text-xs text-muted-foreground">
                Compartilhe no Instagram, Linktree, Google e WhatsApp.
              </p>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={copyLink}>
                <Copy className="h-3.5 w-3.5" /> Copiar
              </Button>
              <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline" className="gap-1.5">
                  <ExternalLink className="h-3.5 w-3.5" /> Abrir
                </Button>
              </a>
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* Guarantee Metrics */}
      <GuaranteeMetricsPanel restaurantId={restaurant.id} />

      {/* Agenda */}
      <div id="section-reservas">
      <ReservationAgenda
        reservations={reservations}
        restaurantId={restaurant.id}
        noShowToleranceMinutes={restaurant.no_show_tolerance_minutes ?? 15}
        onConfirm={(id) => updateStatus(id, "confirmed")}
        onCancel={handleAdminCancel}
        onCheckIn={(id) => updateStatus(id, "checked_in")}
        onNoShow={handleNoShow}
        onEdit={(r) => setEditingReservation(r)}
        onUpdate={refreshReservations}
        publicUrl={publicUrl}
        onCopyLink={copyLink}
      />
      </div>

      {/* Pending confirmation modal */}
      <Dialog open={pendingModalOpen} onOpenChange={setPendingModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif">Pendentes de hoje</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {pendingToday.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">Nenhuma reserva pendente para hoje.</p>
            ) : (
              pendingToday.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{r.guest_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.time_slot} · {r.people_count} pessoa{r.people_count > 1 ? "s" : ""}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() => {
                        updateStatus(r.id, "confirmed");
                        if (pendingToday.length <= 1) setPendingModalOpen(false);
                      }}
                      className="gap-1"
                    >
                      <Check className="h-3 w-3" /> Confirmar
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        handleAdminCancel(r);
                        if (pendingToday.length <= 1) setPendingModalOpen(false);
                      }}
                      className="gap-1"
                    >
                      <X className="h-3 w-3" /> Recusar
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit reservation dialog */}
      {editingReservation && restaurant && (
        <EditReservationDialog
          reservation={editingReservation}
          restaurant={restaurant}
          open={!!editingReservation}
          onOpenChange={(open) => { if (!open) setEditingReservation(null); }}
          onUpdated={refreshReservations}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
