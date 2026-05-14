import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Crown, DollarSign, TrendingUp, Users, AlertTriangle, Edit, Plus, Sparkles } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

const formatCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

interface AddonDef {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  trial_days: number;
  is_available: boolean;
  is_coming_soon: boolean;
  icon: string;
  sort_order: number;
}

const SubscriptionManagement = ({ restaurants }: { restaurants: Tables<"restaurants">[] }) => {
  const queryClient = useQueryClient();
  const [addons, setAddons] = useState<AddonDef[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [restaurantAddons, setRestaurantAddons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [founderDialog, setFounderDialog] = useState<Tables<"restaurants"> | null>(null);
  const [editAddon, setEditAddon] = useState<AddonDef | null>(null);
  const [addonForm, setAddonForm] = useState({ name: "", slug: "", description: "", price_cents: 0, trial_days: 0, is_available: true, is_coming_soon: false, icon: "Sparkles", sort_order: 0 });

  const fetchData = async () => {
    const [a, s, ra] = await Promise.all([
      supabase.from("addon_definitions").select("*").order("sort_order") as any,
      supabase.from("subscriptions").select("*") as any,
      supabase.from("restaurant_addons").select("*") as any,
    ]);
    setAddons(a.data ?? []);
    setSubscriptions(s.data ?? []);
    setRestaurantAddons(ra.data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // KPIs
  const founders = restaurants.filter((r: any) => r.is_founder);
  const activeSubscriptions = subscriptions.filter(s => s.status === "active");
  const trialSubscriptions = subscriptions.filter(s => s.status === "trial");

  const mrrBase = activeSubscriptions.reduce((sum, s) => {
    const rest = restaurants.find(r => r.id === s.restaurant_id);
    if ((rest as any)?.is_founder) return sum;
    return sum + s.base_price_cents;
  }, 0);

  const mrrAddons = restaurantAddons
    .filter(ra => ra.status === "active")
    .reduce((sum: number, ra: any) => {
      const def = addons.find(a => a.id === ra.addon_id);
      return sum + (def?.price_cents ?? 0);
    }, 0);

  const totalMRR = mrrBase + mrrAddons;
  const trialToActive = subscriptions.length > 0
    ? Math.round((activeSubscriptions.length / subscriptions.length) * 100)
    : 0;

  const markFounder = async () => {
    if (!founderDialog) return;
    const { error } = await supabase
      .from("restaurants")
      .update({ is_founder: true, founder_marked_at: new Date().toISOString() } as any)
      .eq("id", founderDialog.id);
    if (error) { toast.error("Erro ao marcar Founder"); return; }
    toast.success(`${founderDialog.name} marcado como Founder!`);
    setFounderDialog(null);
    queryClient.invalidateQueries();
    fetchData();
  };

  const saveAddon = async () => {
    if (editAddon) {
      const { error } = await supabase.from("addon_definitions").update(addonForm as any).eq("id", editAddon.id) as any;
      if (error) { toast.error("Erro ao salvar"); return; }
      toast.success("Add-on atualizado");
    } else {
      const { error } = await supabase.from("addon_definitions").insert(addonForm as any) as any;
      if (error) { toast.error("Erro ao criar"); return; }
      toast.success("Add-on criado");
    }
    setEditAddon(null);
    fetchData();
  };

  const openEditAddon = (addon: AddonDef) => {
    setAddonForm({
      name: addon.name, slug: addon.slug, description: addon.description,
      price_cents: addon.price_cents, trial_days: addon.trial_days,
      is_available: addon.is_available, is_coming_soon: addon.is_coming_soon,
      icon: addon.icon, sort_order: addon.sort_order,
    });
    setEditAddon(addon);
  };

  const openNewAddon = () => {
    setAddonForm({ name: "", slug: "", description: "", price_cents: 0, trial_days: 0, is_available: true, is_coming_soon: false, icon: "Sparkles", sort_order: addons.length });
    setEditAddon({} as AddonDef);
  };

  if (loading) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;

  return (
    <div className="space-y-6">
      {/* MRR KPIs */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-2xl font-bold text-emerald-700">{formatCents(totalMRR)}</p>
                <p className="text-xs text-muted-foreground">MRR Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-5 w-5 text-primary" />
              <div>
                <p className="text-2xl font-bold">{formatCents(mrrAddons)}</p>
                <p className="text-xs text-muted-foreground">MRR Add-ons</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Crown className="h-5 w-5 text-amber-500" />
              <div>
                <p className="text-2xl font-bold">{founders.length}</p>
                <p className="text-xs text-muted-foreground">Founders</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-2xl font-bold">{trialToActive}%</p>
                <p className="text-xs text-muted-foreground">Conversão Trial→Pago</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="addons">
        <TabsList>
          <TabsTrigger value="addons">Add-ons</TabsTrigger>
          <TabsTrigger value="founders">Founders</TabsTrigger>
          <TabsTrigger value="subscriptions">Assinaturas</TabsTrigger>
        </TabsList>

        {/* Add-ons Management */}
        <TabsContent value="addons" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={openNewAddon} className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Novo Add-on</Button>
          </div>
          {addons.map(addon => {
            const activeCount = restaurantAddons.filter(ra => ra.addon_id === addon.id && ra.status !== "cancelled").length;
            const revenue = restaurantAddons.filter(ra => ra.addon_id === addon.id && ra.status === "active").length * addon.price_cents;
            return (
              <Card key={addon.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Sparkles className="h-5 w-5 text-primary" />
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{addon.name}</p>
                        <Badge variant={addon.is_available ? "default" : "outline"} className="text-xs">
                          {addon.is_coming_soon ? "Em breve" : addon.is_available ? "Disponível" : "Indisponível"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatCents(addon.price_cents)}/mês · {addon.trial_days}d trial · {activeCount} ativo(s) · MRR: {formatCents(revenue)}
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => openEditAddon(addon)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* Founders */}
        <TabsContent value="founders" className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">Marque restaurantes como Founder para conceder plano base gratuito vitalício. Esta ação é irreversível.</p>
          {restaurants.filter(r => r.status === "approved").map(r => {
            const rf = r as any;
            return (
              <Card key={r.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    {rf.is_founder && <Crown className="h-5 w-5 text-amber-500" />}
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{r.name}</p>
                        {rf.is_founder && <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-xs">Founder</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{r.location}</p>
                    </div>
                  </div>
                  {!rf.is_founder && (
                    <Button variant="outline" size="sm" onClick={() => setFounderDialog(r)} className="gap-1.5">
                      <Crown className="h-3.5 w-3.5" /> Marcar Founder
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* Subscriptions Overview */}
        <TabsContent value="subscriptions" className="mt-4 space-y-3">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-blue-600">{trialSubscriptions.length}</p><p className="text-xs text-muted-foreground">Em Trial</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-emerald-600">{activeSubscriptions.length}</p><p className="text-xs text-muted-foreground">Ativos</p></CardContent></Card>
            <Card><CardContent className="p-4 text-center"><p className="text-2xl font-bold text-red-600">{subscriptions.filter(s => s.status === "expired" || s.status === "cancelled").length}</p><p className="text-xs text-muted-foreground">Inativos</p></CardContent></Card>
          </div>
          {subscriptions.map(sub => {
            const rest = restaurants.find(r => r.id === sub.restaurant_id);
            if (!rest) return null;
            const rf = rest as any;
            return (
              <Card key={sub.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold">{rest.name}</p>
                      {rf.is_founder && <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30 text-xs">Founder</Badge>}
                      <Badge variant={sub.status === "active" ? "default" : sub.status === "trial" ? "secondary" : "destructive"} className="text-xs">
                        {sub.status === "trial" ? "Trial" : sub.status === "active" ? "Ativo" : sub.status === "expired" ? "Vencido" : "Cancelado"}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {sub.status === "trial" && `Trial até ${sub.trial_end}`}
                      {sub.status === "active" && `Período até ${sub.current_period_end}`}
                    </p>
                  </div>
                  <p className="font-semibold">{rf.is_founder ? "R$ 0" : formatCents(sub.base_price_cents)}/mês</p>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>

      {/* Founder Confirmation Dialog */}
      <Dialog open={!!founderDialog} onOpenChange={(v) => !v && setFounderDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" /> Confirmar Founder
            </DialogTitle>
            <DialogDescription>
              Ao marcar <strong>{founderDialog?.name}</strong> como Founder, o plano base será gratuito para sempre. <strong>Esta ação é irreversível.</strong>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFounderDialog(null)}>Cancelar</Button>
            <Button onClick={markFounder} className="gap-1.5 bg-amber-600 hover:bg-amber-700">
              <Crown className="h-4 w-4" /> Confirmar Founder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit/Create Addon Dialog */}
      <Dialog open={!!editAddon} onOpenChange={(v) => !v && setEditAddon(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editAddon?.id ? "Editar Add-on" : "Novo Add-on"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={addonForm.name} onChange={e => setAddonForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input value={addonForm.slug} onChange={e => setAddonForm(f => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))} />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Input value={addonForm.description} onChange={e => setAddonForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Preço (centavos)</Label>
                <Input type="number" value={addonForm.price_cents} onChange={e => setAddonForm(f => ({ ...f, price_cents: +e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Trial (dias)</Label>
                <Input type="number" value={addonForm.trial_days} onChange={e => setAddonForm(f => ({ ...f, trial_days: +e.target.value }))} />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={addonForm.is_available} onCheckedChange={v => setAddonForm(f => ({ ...f, is_available: v }))} />
                <Label>Disponível</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={addonForm.is_coming_soon} onCheckedChange={v => setAddonForm(f => ({ ...f, is_coming_soon: v }))} />
                <Label>Em breve</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditAddon(null)}>Cancelar</Button>
            <Button onClick={saveAddon}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubscriptionManagement;
