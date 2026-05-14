import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Store, Check, X, Ban, ShieldCheck, Brain, Activity, MessageCircle, DollarSign } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { useAuth } from "@/contexts/AuthContext";
import SuperAdminUsersTab from "@/components/SuperAdminUsersTab";
import FinancialOverview from "@/components/superadmin/FinancialOverview";
import StrategicAlerts from "@/components/superadmin/StrategicAlerts";
import AdoptionMetrics from "@/components/superadmin/AdoptionMetrics";
import RetentionMetrics from "@/components/superadmin/RetentionMetrics";
import StrategicKPIs from "@/components/superadmin/StrategicKPIs";
import HealthScoreSection from "@/components/superadmin/HealthScoreSection";
import OnboardingIntelligence from "@/components/superadmin/OnboardingIntelligence";
import ProductInsights from "@/components/superadmin/ProductInsights";
import ActivityTimeline from "@/components/superadmin/ActivityTimeline";
import OnboardingRemindersPanel from "@/components/superadmin/OnboardingRemindersPanel";
import SubscriptionManagement from "@/components/superadmin/SubscriptionManagement";
import RestaurantDetailModal from "@/components/superadmin/RestaurantDetailModal";
import { useSuperAdminIntelligence } from "@/hooks/useSuperAdminIntelligence";
import { useSuperAdminFinancials } from "@/hooks/useSuperAdminFinancials";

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
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const {
    loading,
    restaurants,
    profiles,
    events,
    reservations,
    restaurantIntel,
    kpis,
    alerts,
    retention,
  } = useSuperAdminIntelligence();

  const { loading: finLoading, financialKPIs, addons, restaurantAddons, billingHistory, subscriptions } = useSuperAdminFinancials(restaurants);

  const [tab, setTab] = useState("intelligence");
  const [timelineRestaurant, setTimelineRestaurant] = useState<Restaurant | null>(null);
  const [timelineProfile, setTimelineProfile] = useState<Tables<"profiles"> | null>(null);
  const [detailRestaurant, setDetailRestaurant] = useState<Restaurant | null>(null);

  // Addon adoption for AdoptionMetrics
  const addonAdoption = useMemo(() => {
    const approvedCount = restaurants.filter(r => r.status === "approved").length || 1;
    return addons.map(a => {
      const activeCount = restaurantAddons.filter(ra => ra.addon_id === a.id && ra.status !== "cancelled").length;
      return {
        name: a.name,
        adoptionPercent: Math.round((activeCount / approvedCount) * 100),
        activeCount,
        totalEligible: approvedCount,
      };
    });
  }, [addons, restaurantAddons, restaurants]);

  const updateRestaurantStatus = async (id: string, status: string) => {
    const restaurant = restaurants.find((r) => r.id === id);
    if (!restaurant) return;

    const { error } = await supabase
      .from("restaurants")
      .update({ status: status as Restaurant["status"] })
      .eq("id", id);
    if (error) {
      toast.error("Erro ao atualizar status");
      return;
    }

    const ownerId = restaurant.owner_user_id;
    if (status === "approved") {
      await supabase.from("user_roles").update({ role: "admin" as any }).eq("user_id", ownerId);
    } else if (status === "suspended" || status === "rejected") {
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
    queryClient.invalidateQueries();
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

  return (
    <div className="container py-12">
      <div className="mb-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-primary" />
          <h1 className="font-serif text-3xl font-bold">Painel Super Admin</h1>
        </div>
        <p className="text-muted-foreground">
          Centro de inteligência da plataforma GoTabli
        </p>
        <Link to="/superadmin/communications">
          <Button variant="outline" size="sm" className="gap-1.5 mt-2">
            <MessageCircle className="h-4 w-4" /> Comunicações (Debug)
          </Button>
        </Link>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="intelligence" className="gap-1">
            <Brain className="h-3.5 w-3.5" /> Inteligência
          </TabsTrigger>
          <TabsTrigger value="pending">
            Pendentes {pendingCount > 0 && `(${pendingCount})`}
          </TabsTrigger>
          <TabsTrigger value="approved">Aprovados</TabsTrigger>
          <TabsTrigger value="all">Todos</TabsTrigger>
          <TabsTrigger value="monetization" className="gap-1">
            <DollarSign className="h-3.5 w-3.5" /> Monetização
          </TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
        </TabsList>

        {/* Intelligence Tab - Level 1: Global SaaS View */}
        <TabsContent value="intelligence" className="mt-6 space-y-8">
          {/* Strategic KPIs Summary */}
          <StrategicKPIs kpis={kpis} />

          {/* 1. Financial */}
          {!finLoading && <FinancialOverview kpis={financialKPIs} />}

          {/* 2. Retention */}
          <RetentionMetrics retention={retention} />

          {/* 3. Adoption */}
          <AdoptionMetrics
            restaurantIntel={restaurantIntel}
            events={events}
            addonAdoption={addonAdoption}
          />

          {/* 4. Strategic Alerts */}
          <StrategicAlerts alerts={alerts} financialKPIs={financialKPIs} />

          {/* Existing sections */}
          <div className="grid gap-6 lg:grid-cols-2">
            <HealthScoreSection restaurantIntel={restaurantIntel} onViewTimeline={(r) => setDetailRestaurant(r)} />
            <OnboardingIntelligence restaurantIntel={restaurantIntel} />
          </div>
          <OnboardingRemindersPanel profiles={profiles} restaurants={restaurants} />
          <ProductInsights events={events} />
        </TabsContent>

        {/* Monetization Tab */}
        <TabsContent value="monetization" className="mt-6">
          <SubscriptionManagement restaurants={restaurants} />
        </TabsContent>

        {/* Users Tab */}
        <TabsContent value="users" className="mt-6">
          <SuperAdminUsersTab
            profiles={profiles}
            currentUserId={user?.id ?? null}
            restaurants={restaurants}
            onViewUserTimeline={(p) => {
              setTimelineRestaurant(null);
              setTimelineProfile(p);
            }}
          />
        </TabsContent>

        {/* Restaurant Management Tabs */}
        {["pending", "approved", "all"].map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey} className="mt-6">
            {filtered.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">
                Nenhum restaurante encontrado.
              </p>
            ) : (
              <div className="space-y-3">
                {filtered.map((r) => (
                  <Card key={r.id}>
                    <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex gap-4">
                        {r.images && r.images.length > 0 ? (
                          <img
                            src={r.images[0]}
                            alt={r.name}
                            className="h-16 w-16 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-muted">
                            <Store className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <button className="font-semibold hover:underline text-left" onClick={() => setDetailRestaurant(r)}>{r.name}</button>
                            <Badge variant={statusBadge[r.status]}>
                              {statusLabels[r.status]}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{r.location}</p>
                          <p className="text-xs text-muted-foreground">{r.phone}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setTimelineProfile(null); setTimelineRestaurant(r); }}
                          className="gap-1"
                        >
                          <Activity className="h-3 w-3" /> Atividade
                        </Button>
                        {r.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => updateRestaurantStatus(r.id, "approved")}
                              className="gap-1"
                            >
                              <Check className="h-3 w-3" /> Aprovar
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => updateRestaurantStatus(r.id, "rejected")}
                              className="gap-1"
                            >
                              <X className="h-3 w-3" /> Rejeitar
                            </Button>
                          </>
                        )}
                        {r.status === "approved" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateRestaurantStatus(r.id, "suspended")}
                            className="gap-1"
                          >
                            <Ban className="h-3 w-3" /> Suspender
                          </Button>
                        )}
                        {(r.status === "rejected" || r.status === "suspended") && (
                          <Button
                            size="sm"
                            onClick={() => updateRestaurantStatus(r.id, "approved")}
                            className="gap-1"
                          >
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

      <ActivityTimeline
        open={!!timelineRestaurant || !!timelineProfile}
        onOpenChange={(v) => { if (!v) { setTimelineRestaurant(null); setTimelineProfile(null); } }}
        restaurant={timelineRestaurant}
        profile={timelineProfile}
        userRestaurants={timelineProfile ? restaurants.filter(r => r.owner_user_id === timelineProfile.id) : []}
        events={events}
        reservations={reservations}
        intel={restaurantIntel.find((ri) => ri.restaurant.id === timelineRestaurant?.id) ?? null}
      />

      <RestaurantDetailModal
        open={!!detailRestaurant}
        onOpenChange={(v) => { if (!v) setDetailRestaurant(null); }}
        restaurant={detailRestaurant}
        intel={restaurantIntel.find(ri => ri.restaurant.id === detailRestaurant?.id) ?? null}
        reservations={reservations}
        events={events}
        subscriptions={subscriptions}
        addons={addons}
        restaurantAddons={restaurantAddons}
        billingHistory={billingHistory}
      />
    </div>
  );
};

export default SuperAdminDashboard;
