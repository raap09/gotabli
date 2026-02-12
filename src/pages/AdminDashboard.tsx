import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarDays, Clock, Users, Check, X, UserCheck, Settings, UsersRound, BarChart3, Link2, Copy, MessageCircle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import ManualReservationForm from "@/components/ManualReservationForm";
import EditReservationDialog from "@/components/EditReservationDialog";
import ArrivalList from "@/components/ArrivalList";
import type { Tables } from "@/integrations/supabase/types";
import { sendReservationEmail, notifyAdminCancellation } from "@/lib/email";
import CommunicationLogs from "@/components/CommunicationLogs";

type ReservationRow = Tables<"reservations">;

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  confirmed: "default",
  cancelled: "destructive",
  no_show: "destructive",
  checked_in: "outline",
};

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  no_show: "No-show",
  checked_in: "Check-in",
};

const AdminDashboard = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [reservations, setReservations] = useState<ReservationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("pending");
  const [editingReservation, setEditingReservation] = useState<ReservationRow | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      // Superadmins can pick any restaurant; regular admins see their own
      let r: Tables<"restaurants"> | null = null;

      if (userRole === "superadmin") {
        const { data } = await supabase
          .from("restaurants")
          .select("*")
          .limit(1)
          .maybeSingle();
        r = data;
      } else {
        const { data } = await supabase
          .from("restaurants")
          .select("*")
          .eq("owner_user_id", user.id)
          .maybeSingle();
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
      if (status === "confirmed") sendReservationEmail("confirmation", id);
      if (status === "cancelled") { sendReservationEmail("cancellation", id); notifyAdminCancellation(id); }
      toast.success("Reserva atualizada");
      setReservations((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...updateData } as ReservationRow : r))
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

    // Log audit
    await supabase.from("reservation_audit_logs" as any).insert({
      reservation_id: reservation.id,
      restaurant_id: restaurant!.id,
      changed_by: user.id,
      action: "cancel",
      changes: { status: { from: reservation.status, to: "cancelled" } },
    });

    sendReservationEmail("cancellation", reservation.id);
    notifyAdminCancellation(reservation.id);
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

  const today = new Date().toISOString().split("T")[0];

  const filteredReservations = reservations.filter((r) => {
    if (activeTab === "pending") return r.status === "pending";
    if (activeTab === "today") return r.date === today;
    if (activeTab === "upcoming") return r.date >= today && r.status !== "cancelled";
    if (activeTab === "past") return r.date < today;
    return true;
  });

  if (loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center">
        <h1 className="mb-4 font-serif text-2xl font-bold">Painel do Restaurante</h1>
        <p className="mb-6 text-muted-foreground">Você não tem um restaurante cadastrado ainda.</p>
        <Link to="/register-restaurant">
          <Button>Cadastrar Restaurante</Button>
        </Link>
      </div>
    );
  }

  const todayCount = reservations.filter((r) => r.date === today && r.status !== "cancelled").length;
  const pendingCount = reservations.filter((r) => r.status === "pending").length;

  const restaurantSlug = (restaurant as any).slug;
  const publicUrl = restaurantSlug ? `${window.location.origin}/r/${restaurantSlug}` : null;

  const copyLink = () => {
    if (publicUrl) {
      navigator.clipboard.writeText(publicUrl);
      toast.success("Link copiado!");
    }
  };

  return (
    <div className="container py-12">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold">{restaurant.name}</h1>
          <p className="text-muted-foreground">Gerencie suas reservas</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/analytics">
            <Button variant="outline" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Relatórios</span>
            </Button>
          </Link>
          <Link to="/admin/customers">
            <Button variant="outline" className="gap-2">
              <UsersRound className="h-4 w-4" />
              <span className="hidden sm:inline">Clientes</span>
            </Button>
          </Link>
          <Link to="/admin/settings">
            <Button variant="outline" className="gap-2">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Configurações</span>
            </Button>
          </Link>
          <ManualReservationForm
            restaurant={restaurant}
            onCreated={() => {
              supabase
                .from("reservations")
                .select("*")
                .eq("restaurant_id", restaurant.id)
                .order("date", { ascending: true })
                .order("time_slot", { ascending: true })
                .then(({ data }) => setReservations(data ?? []));
            }}
          />
        </div>
      </div>

      {/* Public link banner */}
      {publicUrl && (
        <Card className="mb-8 border-primary/20 bg-primary/5">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                <Link2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">Seu link público de reservas</p>
                <p className="text-xs text-muted-foreground">
                  Compartilhe no Instagram, Linktree, Google e WhatsApp. Clientes podem reservar pelo app ou iniciar conversa pelo WhatsApp.
                </p>
                <code className="mt-1 block text-xs text-primary">{publicUrl}</code>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={copyLink}>
                <Copy className="h-3.5 w-3.5" />
                Copiar
              </Button>
              <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline" className="gap-1.5">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Visualizar
                </Button>
              </a>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <CalendarDays className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{todayCount}</p>
              <p className="text-sm text-muted-foreground">Reservas hoje</p>
            </div>
          </CardContent>
        </Card>
        <Card className={pendingCount > 0 ? "border-yellow-400/50 bg-yellow-50/50 dark:bg-yellow-950/20" : ""}>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-yellow-500/10">
              <Clock className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{pendingCount}</p>
              <p className="text-sm text-muted-foreground">Aguardando confirmação</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
              <Users className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{reservations.length}</p>
              <p className="text-sm text-muted-foreground">Total de reservas</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Reservations */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="pending" className="gap-1">
            Pendentes
            {pendingCount > 0 && (
              <span className="ml-1 rounded-full bg-yellow-500 px-1.5 py-0.5 text-xs text-white">
                {pendingCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="arrivals">Chegadas</TabsTrigger>
          <TabsTrigger value="today">Hoje</TabsTrigger>
          <TabsTrigger value="upcoming">Próximas</TabsTrigger>
          <TabsTrigger value="past">Passadas</TabsTrigger>
          <TabsTrigger value="all">Todas</TabsTrigger>
          <TabsTrigger value="logs" className="gap-1">
            <MessageCircle className="h-3.5 w-3.5" />
            Comunicações
          </TabsTrigger>
        </TabsList>

        {activeTab === "logs" ? (
          <TabsContent value="logs" className="mt-6">
            <CommunicationLogs restaurantId={restaurant.id} />
          </TabsContent>
        ) : activeTab === "arrivals" ? (
          <TabsContent value="arrivals" className="mt-6">
            <ArrivalList
              reservations={reservations}
              restaurantId={restaurant.id}
              onUpdate={() => {
                supabase
                  .from("reservations")
                  .select("*")
                  .eq("restaurant_id", restaurant.id)
                  .order("date", { ascending: true })
                  .order("time_slot", { ascending: true })
                  .then(({ data }) => setReservations(data ?? []));
              }}
            />
          </TabsContent>
        ) : (
        <TabsContent value={activeTab} className="mt-6">
          {filteredReservations.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              {activeTab === "pending"
                ? "Nenhuma reserva pendente de confirmação."
                : "Nenhuma reserva encontrada."}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReservations.map((r) => (
                <Card key={r.id} className={r.status === "pending" ? "border-yellow-400/50" : ""}>
                  <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{r.guest_name}</span>
                        <Badge variant={statusColors[r.status]}>{statusLabels[r.status]}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {format(new Date(r.date + "T00:00:00"), "dd/MM/yyyy")}
                        </span>
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{r.time_slot}</span>
                        <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.people_count}p</span>
                        {r.guest_phone && <span>{r.guest_phone}</span>}
                      </div>
                      {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {r.status !== "cancelled" && r.status !== "no_show" && (
                        <Button size="sm" variant="outline" onClick={() => setEditingReservation(r)} className="gap-1">
                          <Pencil className="h-3 w-3" />Editar
                        </Button>
                      )}
                      {r.status === "pending" && (
                        <>
                          <Button size="sm" onClick={() => updateStatus(r.id, "confirmed")} className="gap-1">
                            <Check className="h-3 w-3" />Confirmar
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleAdminCancel(r)} className="gap-1">
                            <X className="h-3 w-3" />Recusar
                          </Button>
                        </>
                      )}
                      {r.status === "confirmed" && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => updateStatus(r.id, "checked_in")} className="gap-1">
                            <UserCheck className="h-3 w-3" />Check-in
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleAdminCancel(r)} className="gap-1">
                            <X className="h-3 w-3" />Cancelar
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
        )}
      </Tabs>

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
