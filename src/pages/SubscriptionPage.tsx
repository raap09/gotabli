import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/hooks/useSubscription";
import { useProducts } from "@/hooks/useProducts";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Crown, Sparkles, Check, X, CreditCard, Zap, TrendingUp, Bot, Megaphone, DollarSign, Plug, Building2, ExternalLink } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";

const iconMap: Record<string, React.ElementType> = {
  Bot, TrendingUp, Megaphone, DollarSign, Plug, Building2, Sparkles, Zap,
};

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; color: string }> = {
  trial: { label: "Trial", variant: "secondary", color: "text-blue-600" },
  active: { label: "Ativo", variant: "default", color: "text-emerald-600" },
  expired: { label: "Vencido", variant: "destructive", color: "text-red-600" },
  cancelled: { label: "Cancelado", variant: "outline", color: "text-muted-foreground" },
};

const formatCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

const SubscriptionPage = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [restaurantId, setRestaurantId] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">("monthly");
  const { getStripePriceId, loading: productsLoading } = useProducts();

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const query = userRole === "superadmin"
        ? supabase.from("restaurants").select("id").limit(1).maybeSingle()
        : supabase.from("restaurants").select("id").eq("owner_user_id", user.id).maybeSingle();
      const { data } = await query;
      setRestaurantId(data?.id ?? null);
    };
    fetch();
  }, [user, userRole]);

  // Handle checkout callback
  useEffect(() => {
    const checkoutStatus = searchParams.get("checkout");
    if (checkoutStatus === "success") {
      toast.success("Pagamento realizado com sucesso! Sua assinatura está sendo ativada.");
    } else if (checkoutStatus === "cancel") {
      toast.info("Checkout cancelado.");
    }
  }, [searchParams]);

  const {
    subscription, addons, restaurantAddons, billingHistory, isFounder,
    loading, stripeSubscriptions, stripeCustomerId,
    activateAddon, cancelAddon, createCheckout, openCustomerPortal,
    getTrialDaysRemaining, getMonthlyTotal, checkStripeStatus,
  } = useSubscription(restaurantId);

  if (loading || productsLoading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!subscription) {
    return (
      <div className="container py-20 text-center">
        <p className="text-muted-foreground">Nenhuma assinatura encontrada.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate("/admin")}>Voltar</Button>
      </div>
    );
  }

  const trialDays = getTrialDaysRemaining();
  const monthlyTotal = getMonthlyTotal();
  const status = statusConfig[subscription.status] ?? statusConfig.expired;
  const hasStripeSubscription = stripeSubscriptions.length > 0;

  // If Stripe says subscribed but local DB is still trial/expired, show as active
  const effectiveStatus = hasStripeSubscription && (subscription.status === "trial" || subscription.status === "expired")
    ? statusConfig.active
    : status;
  const isEffectivelyActive = hasStripeSubscription || isFounder || subscription.status === "active";

  const activeAddonIds = restaurantAddons.filter(ra => ra.status !== "cancelled").map(ra => ra.addon_id);
  const availableAddons = addons.filter(a => !a.is_coming_soon || activeAddonIds.includes(a.id));

  const handleActivateAddon = async (addon: any) => {
    if ((addon as any).stripe_price_id && addon.trial_days === 0) {
      // Redirect to Stripe checkout for this add-on
      try {
        await createCheckout((addon as any).stripe_price_id, "subscription");
      } catch {
        toast.error("Erro ao iniciar checkout");
      }
    } else {
      // Activate with trial locally
      try {
        await activateAddon(addon.id, addon.trial_days);
        toast.success("Add-on ativado!");
      } catch {
        toast.error("Erro ao ativar add-on");
      }
    }
  };

  const handleCancel = async (addonId: string) => {
    try {
      await cancelAddon(addonId);
      toast.success("Add-on cancelado");
    } catch {
      toast.error("Erro ao cancelar add-on");
    }
  };

  const handleActivateSubscription = async (period: "monthly" | "yearly" = billingPeriod) => {
    try {
      const priceId = period === "yearly"
        ? getStripePriceId("core-yearly")
        : getStripePriceId("core-monthly");
      if (!priceId) { toast.error("Produto não encontrado"); return; }
      await createCheckout(priceId);
      toast.info("Redirecionando para o checkout...");
    } catch {
      toast.error("Erro ao iniciar checkout");
    }
  };

  const handleManageSubscription = async () => {
    try {
      await openCustomerPortal();
    } catch {
      toast.error("Erro ao abrir portal de gerenciamento");
    }
  };

  return (
    <div className="container max-w-4xl py-8 sm:py-12">
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="font-serif text-3xl font-bold">Meu Plano</h1>
          <p className="text-muted-foreground">Gerencie sua assinatura e add-ons</p>
        </div>
      </div>

      {/* Subscription Status Card */}
      <Card className="mb-6 border-primary/20">
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {isFounder ? (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15">
                  <Crown className="h-7 w-7 text-amber-500" />
                </div>
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                  <Zap className="h-7 w-7 text-primary" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-bold">GoTabli Core</h2>
                  {isFounder && <Badge className="bg-amber-500/15 text-amber-700 border-amber-500/30">Founder</Badge>}
                  <Badge variant={effectiveStatus.variant}>{effectiveStatus.label}</Badge>
                  {hasStripeSubscription && <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-500/30">Stripe ✓</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                  {isFounder
                    ? "Plano base gratuito vitalício"
                    : isEffectivelyActive
                      ? "Assinatura ativa via Stripe"
                      : subscription.status === "trial"
                        ? `${trialDays} dia${trialDays !== 1 ? "s" : ""} restante${trialDays !== 1 ? "s" : ""} de trial`
                        : "Ative sua assinatura para continuar"}
                </p>
              </div>
            </div>
            <div className="text-right">
              {isFounder ? (
                <p className="text-2xl font-bold">R$ 0<span className="text-sm font-normal text-muted-foreground">/mês</span></p>
              ) : (
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-2 rounded-full border p-0.5 text-xs">
                    <button
                      onClick={() => setBillingPeriod("monthly")}
                      className={`rounded-full px-3 py-1 transition-colors ${billingPeriod === "monthly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      Mensal
                    </button>
                    <button
                      onClick={() => setBillingPeriod("yearly")}
                      className={`rounded-full px-3 py-1 transition-colors flex items-center gap-1 ${billingPeriod === "yearly" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
                    >
                      Anual
                      <span className="rounded-full bg-emerald-500 text-white px-1.5 py-0.5 text-[10px] leading-none font-semibold">Melhor valor</span>
                    </button>
                  </div>
                  {billingPeriod === "monthly" ? (
                    <div>
                      <p className="text-2xl font-bold">R$ 197<span className="text-sm font-normal text-muted-foreground">/mês</span></p>
                      <p className="text-xs text-emerald-600 font-medium">ou R$ 1.970/ano (2 meses grátis)</p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-2xl font-bold">R$ 1.970<span className="text-sm font-normal text-muted-foreground">/ano</span></p>
                      <p className="text-xs text-emerald-600 font-medium">Economia de R$ 394 (2 meses grátis)</p>
                    </div>
                  )}
                </div>
              )}
              <div className="mt-2 flex flex-col gap-1.5">
                {!isFounder && !isEffectivelyActive && (
                  <Button size="sm" onClick={() => handleActivateSubscription()}>
                    <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                    {subscription.status === "trial" ? "Ativar agora" : "Reativar"}
                  </Button>
                )}
                {hasStripeSubscription && (
                  <Button size="sm" variant="outline" onClick={handleManageSubscription}>
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" /> Gerenciar assinatura
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Total */}
      <Card className="mb-6">
        <CardContent className="flex items-center justify-between p-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Total mensal estimado</p>
            <p className="text-2xl font-bold">{formatCents(monthlyTotal)}</p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>Base: {isFounder ? "R$ 0,00" : formatCents(subscription.base_price_cents)}</p>
            <p>Add-ons: {formatCents(monthlyTotal - (isFounder ? 0 : subscription.base_price_cents))}</p>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="addons">
        <TabsList>
          <TabsTrigger value="addons">Add-ons</TabsTrigger>
          <TabsTrigger value="billing">Histórico</TabsTrigger>
        </TabsList>

        <TabsContent value="addons" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {availableAddons.map((addon) => {
              const ra = restaurantAddons.find(r => r.addon_id === addon.id && r.status !== "cancelled");
              const isActive = !!ra;
              const IconComp = iconMap[addon.icon] ?? Sparkles;
              const addonTrialDays = ra?.status === "trial" && ra.trial_end
                ? Math.max(0, Math.ceil((new Date(ra.trial_end).getTime() - Date.now()) / 86400000))
                : 0;
              const hasStripePriceId = !!(addon as any).stripe_price_id;

              return (
                <Card key={addon.id} className={`transition-all ${isActive ? "border-primary/30 bg-primary/5" : addon.is_coming_soon ? "opacity-60" : ""}`}>
                  <CardContent className="p-4">
                    <div className="mb-3 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isActive ? "bg-primary/15" : "bg-muted"}`}>
                          <IconComp className={`h-5 w-5 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                        </div>
                        <div>
                          <p className="font-semibold">{addon.name}</p>
                          <p className="text-sm font-semibold text-primary">{formatCents(addon.price_cents)}/mês</p>
                        </div>
                      </div>
                      {isActive && (
                        <Badge variant={ra?.status === "trial" ? "secondary" : "default"} className="text-xs">
                          {ra?.status === "trial" ? `Trial (${addonTrialDays}d)` : "Ativo"}
                        </Badge>
                      )}
                      {addon.is_coming_soon && !isActive && (
                        <Badge variant="outline" className="text-xs">Em breve</Badge>
                      )}
                    </div>
                    <p className="mb-4 text-sm text-muted-foreground">{addon.description}</p>
                    {isActive ? (
                      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => handleCancel(addon.id)}>
                        <X className="h-3.5 w-3.5" /> Cancelar add-on
                      </Button>
                    ) : addon.is_coming_soon ? (
                      <Button variant="outline" size="sm" className="w-full" disabled>
                        Disponível em breve
                      </Button>
                    ) : (
                      <Button size="sm" className="w-full gap-1.5" onClick={() => handleActivateAddon(addon)}>
                        {hasStripePriceId && addon.trial_days === 0 ? (
                          <><CreditCard className="h-3.5 w-3.5" /> Assinar agora</>
                        ) : (
                          <><Check className="h-3.5 w-3.5" /> {addon.trial_days > 0 ? `Testar ${addon.trial_days} dias grátis` : "Ativar agora"}</>
                        )}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="billing" className="mt-6">
          {billingHistory.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <CreditCard className="mx-auto mb-3 h-8 w-8 opacity-50" />
                <p>Nenhuma cobrança registrada ainda.</p>
                {hasStripeSubscription && (
                  <Button variant="link" className="mt-2" onClick={handleManageSubscription}>
                    Ver cobranças no portal Stripe
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {billingHistory.map((b: any) => (
                <Card key={b.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="font-medium">{b.description}</p>
                      <p className="text-sm text-muted-foreground">{b.billing_date}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatCents(b.amount_cents)}</p>
                      <Badge variant={b.status === "paid" ? "default" : "destructive"} className="text-xs">
                        {b.status === "paid" ? "Pago" : "Falha"}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SubscriptionPage;
