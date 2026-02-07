import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Store, Users, Check, X, Ban, ShieldCheck } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Restaurant = Tables<"restaurants">;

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
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const [{ data: r }, { data: p }] = await Promise.all([
      supabase.from("restaurants").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
    ]);
    setRestaurants(r ?? []);
    setProfiles(p ?? []);
    setLoading(false);
  };

  const updateRestaurantStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("restaurants").update({ status: status as Restaurant["status"] }).eq("id", id);
    if (error) {
      toast.error("Erro ao atualizar status");
    } else {
      toast.success(`Restaurante ${statusLabels[status]?.toLowerCase()}`);
      setRestaurants((prev) => prev.map((r) => (r.id === id ? { ...r, status: status as Restaurant["status"] } : r)));
    }
  };

  const filtered = restaurants.filter((r) => {
    if (tab === "all") return true;
    return r.status === tab;
  });

  if (loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  const pendingCount = restaurants.filter((r) => r.status === "pending").length;
  const approvedCount = restaurants.filter((r) => r.status === "approved").length;

  return (
    <div className="container py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="font-serif text-3xl font-bold">Painel Super Admin</h1>
        </div>
        <p className="text-muted-foreground">Gerencie restaurantes e usuários da plataforma</p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Store className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{restaurants.length}</p>
              <p className="text-sm text-muted-foreground">Restaurantes</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10">
              <Store className="h-5 w-5 text-warning" />
            </div>
            <div>
              <p className="text-2xl font-bold">{pendingCount}</p>
              <p className="text-sm text-muted-foreground">Pendentes</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10">
              <Users className="h-5 w-5 text-success" />
            </div>
            <div>
              <p className="text-2xl font-bold">{profiles.length}</p>
              <p className="text-sm text-muted-foreground">Usuários</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pending">Pendentes ({pendingCount})</TabsTrigger>
          <TabsTrigger value="approved">Aprovados ({approvedCount})</TabsTrigger>
          <TabsTrigger value="all">Todos</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
        </TabsList>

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
