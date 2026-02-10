import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Store, Users, Check, X, Ban, ShieldCheck, CalendarDays, TrendingUp, Star } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import type { Tables } from "@/integrations/supabase/types";

type Restaurant = Tables<"restaurants">;
type ReservationRow = Tables<"reservations">;

const statusLabels: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Rejeitado",
  suspended: "Suspenso",
};

const statusBadge: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  approved: "default",
  rejected: "destructive",
  suspended: "outline",
};

const SuperAdminDashboard = () => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [profiles, setProfiles] = useState<Tables<"profiles">[]>([]);
  const [allReservations, setAllReservations] = useState<ReservationRow[]>([]);
  const [reviews, setReviews] = useState<{ restaurant_id: string; rating: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("analytics");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [{ data: r }, { data: p }, { data: res }, { data: rev }] = await Promise.all([
      supabase.from("restaurants").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("reservations").select("*").order("created_at", { ascending: false }),
      supabase.from("reviews").select("restaurant_id, rating"),
    ]);
    setRestaurants(r ?? []);
    setProfiles(p ?? []);
    setAllReservations(res ?? []);
    setReviews(rev ?? []);
    setLoading(false);
  };

  const updateRestaurantStatus = async (id: string, status: string) => {
    const restaurant = restaurants.find((r) => r.id === id);
    if (!restaurant) return;

    const { error } = await supabase.from("restaurants").update({ status: status as Restaurant["status"] }).eq("id", id);
    if (error) {
      toast.error("Erro ao atualizar status");
      return;
    }

    // Sync user role based on restaurant status
    const ownerId = restaurant.owner_user_id;
    if (status === "approved") {
      await supabase.from("user_roles").update({ role: "admin" as any }).eq("user_id", ownerId);
    } else if (status === "suspended" || status === "rejected") {
      // Only demote if owner has no other approved restaurants
      const { data: otherApproved } = await supabase
        .from("restaurants")
        .select("id")
        .eq("owner_user_id", ownerId)
        .eq("status", "approved" as any)
        .neq("id", id);

      if (!otherApproved || otherApproved.length === 0) {
        await supabase.from("user_roles").update({ role: "client" as any }).eq("user_id", ownerId);
      }
    }

    toast.success(`Restaurante ${statusLabels[status]?.toLowerCase()}`);
    setRestaurants((prev) => prev.map((r) => (r.id === id ? { ...r, status: status as Restaurant["status"] } : r)));
  };

  const filtered = restaurants.filter((r) => {
    if (tab === "all") return true;
    return r.status === tab;
  });

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  const pendingCount = restaurants.filter((r) => r.status === "pending").length;
  const approvedCount = restaurants.filter((r) => r.status === "approved").length;
  const totalReservations = allReservations.length;
  const checkedInTotal = allReservations.filter((r) => r.status === "checked_in").length;
  const cancelledTotal = allReservations.filter((r) => r.status === "cancelled").length;

  // Ranking by reservation volume
  const rankingByVolume = restaurants
    .map((r) => ({
      name: r.name,
      reservas: allReservations.filter((res) => res.restaurant_id === r.id && res.status !== "cancelled").length,
    }))
    .sort((a, b) => b.reservas - a.reservas)
    .slice(0, 10);

  // Ranking by avg rating
  const rankingByRating = restaurants
    .map((r) => {
      const rr = reviews.filter((rev) => rev.restaurant_id === r.id);
      const avg = rr.length > 0 ? rr.reduce((s, x) => s + x.rating, 0) / rr.length : 0;
      return { name: r.name, nota: parseFloat(avg.toFixed(1)), total: rr.length };
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.nota - a.nota)
    .slice(0, 10);

  const barColor = "hsl(var(--primary))";

  return (
    <div className="container py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="font-serif text-3xl font-bold">Painel Super Admin</h1>
        </div>
        <p className="text-muted-foreground">Gerencie restaurantes, usuários e métricas da plataforma</p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Store className="h-5 w-5 text-primary" />
            <div><p className="text-2xl font-bold">{restaurants.length}</p><p className="text-xs text-muted-foreground">Restaurantes</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Users className="h-5 w-5 text-primary" />
            <div><p className="text-2xl font-bold">{profiles.length}</p><p className="text-xs text-muted-foreground">Usuários</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <CalendarDays className="h-5 w-5 text-primary" />
            <div><p className="text-2xl font-bold">{totalReservations}</p><p className="text-xs text-muted-foreground">Reservas totais</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Check className="h-5 w-5 text-green-600" />
            <div><p className="text-2xl font-bold">{checkedInTotal}</p><p className="text-xs text-muted-foreground">Check-ins</p></div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <X className="h-5 w-5 text-destructive" />
            <div><p className="text-2xl font-bold">{cancelledTotal}</p><p className="text-xs text-muted-foreground">Cancelamentos</p></div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="analytics">📊 Analytics</TabsTrigger>
          <TabsTrigger value="pending">Pendentes ({pendingCount})</TabsTrigger>
          <TabsTrigger value="approved">Aprovados ({approvedCount})</TabsTrigger>
          <TabsTrigger value="all">Todos</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="mt-6">
          <div className="grid gap-8 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-serif text-lg">
                  <TrendingUp className="h-5 w-5" /> Top restaurantes por volume
                </CardTitle>
              </CardHeader>
              <CardContent>
                {rankingByVolume.length === 0 ? (
                  <p className="py-12 text-center text-muted-foreground">Sem dados</p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={rankingByVolume} layout="vertical">
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                      <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="reservas" radius={[0, 4, 4, 0]}>
                        {rankingByVolume.map((_, i) => (
                          <Cell key={i} fill={barColor} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-serif text-lg">
                  <Star className="h-5 w-5" /> Top restaurantes por avaliação
                </CardTitle>
              </CardHeader>
              <CardContent>
                {rankingByRating.length === 0 ? (
                  <p className="py-12 text-center text-muted-foreground">Sem avaliações</p>
                ) : (
                  <div className="space-y-3">
                    {rankingByRating.map((r, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg border p-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                            {i + 1}
                          </span>
                          <span className="font-medium">{r.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-muted-foreground">{r.total} avaliações</span>
                          <Badge variant="default">⭐ {r.nota}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="users" className="mt-6">
          <div className="space-y-3">
            {profiles.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-sm text-muted-foreground">{p.email}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(p.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </CardContent>
              </Card>
            ))}
            {profiles.length === 0 && (
              <p className="py-12 text-center text-muted-foreground">Nenhum usuário encontrado.</p>
            )}
          </div>
        </TabsContent>

        {["pending", "approved", "all"].map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey} className="mt-6">
            {filtered.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">Nenhum restaurante encontrado.</p>
            ) : (
              <div className="space-y-3">
                {filtered.map((r) => (
                  <Card key={r.id}>
                    <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex gap-4">
                        {r.images && r.images.length > 0 ? (
                          <img src={r.images[0]} alt={r.name} className="h-16 w-16 rounded-lg object-cover" />
                        ) : (
                          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-muted">
                            <Store className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{r.name}</p>
                            <Badge variant={statusBadge[r.status]}>{statusLabels[r.status]}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{r.location}</p>
                          <p className="text-xs text-muted-foreground">{r.phone}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {r.status === "pending" && (
                          <>
                            <Button size="sm" onClick={() => updateRestaurantStatus(r.id, "approved")} className="gap-1">
                              <Check className="h-3 w-3" /> Aprovar
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => updateRestaurantStatus(r.id, "rejected")} className="gap-1">
                              <X className="h-3 w-3" /> Rejeitar
                            </Button>
                          </>
                        )}
                        {r.status === "approved" && (
                          <Button size="sm" variant="outline" onClick={() => updateRestaurantStatus(r.id, "suspended")} className="gap-1">
                            <Ban className="h-3 w-3" /> Suspender
                          </Button>
                        )}
                        {(r.status === "rejected" || r.status === "suspended") && (
                          <Button size="sm" onClick={() => updateRestaurantStatus(r.id, "approved")} className="gap-1">
                            <Check className="h-3 w-3" /> Aprovar
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

export default SuperAdminDashboard;
