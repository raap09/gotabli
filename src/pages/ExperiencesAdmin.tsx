import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useExperiences, type Experience, type ExperienceInsert } from "@/hooks/useExperiences";
import ImageUpload from "@/components/ImageUpload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  ArrowLeft, Plus, Pencil, Trash2, Star, Users, Clock, DollarSign,
  Calendar, CalendarDays, Sparkles, Eye, EyeOff, ShoppingBag, CheckCircle2, XCircle, Loader2, X,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";
import type { OperatingDays } from "@/lib/operating-hours";
import StripeConnectCard from "@/components/admin/StripeConnectCard";

/** Extract all unique time slots from all operating periods */
const getAllRestaurantSlots = (operatingDays: OperatingDays, intervalMinutes = 30): string[] => {
  const slotSet = new Set<string>();
  for (const period of Object.values(operatingDays)) {
    if (!period?.open || !period?.close) continue;
    const addSlots = (open: string, close: string) => {
      const [oH, oM] = open.split(":").map(Number);
      const [cH, cM] = close.split(":").map(Number);
      let start = oH * 60 + oM;
      let end = cH * 60 + cM;
      if (end <= start) end += 24 * 60;
      for (let m = start; m < end; m += intervalMinutes) {
        const h = Math.floor(m / 60) % 24;
        const min = m % 60;
        slotSet.add(`${h.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`);
      }
    };
    addSlots(period.open, period.close);
    if (period.open2 && period.close2) addSlots(period.open2, period.close2);
  }
  return Array.from(slotSet).sort();
};

const DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const formatCents = (cents: number) =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

const ExperiencesAdmin = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [environments, setEnvironments] = useState<Tables<"environments">[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const q = userRole === "superadmin"
        ? supabase.from("restaurants").select("*").limit(1).maybeSingle()
        : supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
      const { data } = await q;
      setRestaurant(data);
      if (data) {
        const { data: envs } = await supabase
          .from("environments").select("*").eq("restaurant_id", data.id).eq("is_active", true);
        setEnvironments(envs ?? []);
      }
      setLoading(false);
    };
    fetch();
  }, [user, userRole]);

  const { experiences, loading: expsLoading, create, update, remove, toggleActive } = useExperiences(restaurant?.id ?? null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Experience | null>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);

  useEffect(() => {
    if (!restaurant) return;
    setBookingsLoading(true);
    supabase
      .from("experience_bookings")
      .select("*, experiences(name)")
      .eq("restaurant_id", restaurant.id)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setBookings(data ?? []);
        setBookingsLoading(false);
      });
  }, [restaurant, experiences]);

  const [refundingId, setRefundingId] = useState<string | null>(null);
  const handleRefund = async (b: any) => {
    if (!confirm(`Reembolsar ${formatCents(b.total_amount_cents)} para ${b.guest_name}? A taxa GoTabli também será devolvida.`)) return;
    setRefundingId(b.id);
    const { data, error } = await supabase.functions.invoke("refund-experience-booking", { body: { booking_id: b.id } });
    setRefundingId(null);
    if (error || data?.error) { toast.error(data?.error || "Não foi possível reembolsar."); return; }
    toast.success("Reembolso realizado");
    setBookings((prev) => prev.map((x) => (x.id === b.id ? { ...x, status: "refunded" } : x)));
  };

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [type, setType] = useState<"closed" | "addon">("addon");
  const [pricingType, setPricingType] = useState<"per_person" | "per_reservation">("per_person");
  const [priceValue, setPriceValue] = useState("");
  const [maxParticipants, setMaxParticipants] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("120");
  const [cancellationHours, setCancellationHours] = useState("24");
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [minGroup, setMinGroup] = useState("1");
  const [maxGroup, setMaxGroup] = useState("");
  const [selectedEnvIds, setSelectedEnvIds] = useState<string[]>([]);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [selectedTimeSlots, setSelectedTimeSlots] = useState<string[]>([]);
  const [customTimeInput, setCustomTimeInput] = useState("");
  const [requiresPrepayment, setRequiresPrepayment] = useState(true);
  const [guestPaysFee, setGuestPaysFee] = useState(false);

  const resetForm = () => {
    setName(""); setDescription(""); setImageUrl(""); setType("addon");
    setPricingType("per_person"); setPriceValue(""); setMaxParticipants("");
    setDurationMinutes("120"); setCancellationHours("24"); setSelectedDays([]);
    setMinGroup("1"); setMaxGroup(""); setSelectedEnvIds([]); setSelectedDates([]);
    setSelectedTimeSlots([]); setCustomTimeInput("");
    setRequiresPrepayment(true); setGuestPaysFee(false); setEditing(null);
  };

  const openCreate = () => { resetForm(); setDialogOpen(true); };

  const openEdit = (exp: Experience) => {
    setEditing(exp);
    setName(exp.name);
    setDescription(exp.description);
    setImageUrl(exp.image_url || "");
    setType(exp.type);
    setPricingType(exp.pricing_type);
    setPriceValue((exp.price_cents / 100).toFixed(2).replace(".", ","));
    setMaxParticipants(exp.max_participants?.toString() || "");
    setDurationMinutes(exp.duration_minutes.toString());
    setCancellationHours(exp.cancellation_hours.toString());
    setSelectedDays(exp.available_days || []);
    setMinGroup((exp.min_group_size || 1).toString());
    setMaxGroup(exp.max_group_size?.toString() || "");
    setSelectedEnvIds(exp.available_environment_ids || []);
    setSelectedDates(exp.available_dates || []);
    setSelectedTimeSlots(exp.available_time_slots || []);
    setCustomTimeInput("");
    setRequiresPrepayment(exp.requires_prepayment !== false);
    setGuestPaysFee((exp as any).platform_fee_payer === "guest");
    setDialogOpen(true);
  };

  const parsePriceCents = (val: string): number => {
    const cleaned = val.replace(/[^\d,\.]/g, "").replace(",", ".");
    return Math.round((parseFloat(cleaned) || 0) * 100);
  };

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Informe o nome da experiência."); return; }
    if (!restaurant) return;

    const priceCents = parsePriceCents(priceValue);

    const payload: ExperienceInsert = {
      restaurant_id: restaurant.id,
      name: name.trim(),
      description: description.trim(),
      image_url: imageUrl.trim() || null,
      type,
      pricing_type: pricingType,
      price_cents: priceCents,
      max_participants: maxParticipants ? parseInt(maxParticipants) : null,
      duration_minutes: parseInt(durationMinutes) || 120,
      cancellation_hours: parseInt(cancellationHours) || 24,
      refund_policy: "full",
      no_show_policy: "charge",
      is_active: true,
      available_days: selectedDays,
      available_time_slots: selectedTimeSlots,
      available_environment_ids: selectedEnvIds,
      available_dates: selectedDates,
      min_group_size: parseInt(minGroup) || 1,
      max_group_size: maxGroup ? parseInt(maxGroup) : null,
      sort_order: editing ? editing.sort_order : experiences.length,
      requires_prepayment: requiresPrepayment,
      platform_fee_payer: guestPaysFee ? "guest" : "restaurant",
    };

    let ok = false;
    if (editing) {
      ok = await update(editing.id, payload);
    } else {
      ok = await create(payload);
    }
    if (ok) {
      setDialogOpen(false);
      resetForm();
    }
  };

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const toggleEnv = (envId: string) => {
    setSelectedEnvIds((prev) =>
      prev.includes(envId) ? prev.filter((e) => e !== envId) : [...prev, envId]
    );
  };

  if (loading || expsLoading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center text-muted-foreground">
        Nenhum restaurante encontrado. <Link to="/register-restaurant" className="text-primary underline">Cadastre um restaurante</Link>.
      </div>
    );
  }

  const bookingStats = {
    total: bookings.length,
    paid: bookings.filter((b) => b.status === "paid").length,
    pending: bookings.filter((b) => b.status === "pending").length,
    revenue: bookings.filter((b) => b.status === "paid").reduce((sum: number, b: any) => sum + b.total_amount_cents, 0),
  };

  return (
    <div className="container py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-[#1C1C1C]">
              <Sparkles className="h-6 w-6 text-primary" />
              Experiências Gastronômicas
            </h1>
            <p className="text-[0.85rem] text-muted-foreground">
              Crie experiências exclusivas e monetize suas reservas
            </p>
          </div>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" /> Nova Experiência
        </Button>
      </div>

      {restaurant && <StripeConnectCard restaurantId={restaurant.id} />}

      <Tabs defaultValue="experiences">
        <TabsList>
          <TabsTrigger value="experiences">Catálogo</TabsTrigger>
          <TabsTrigger value="bookings" className="gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5" />
            Reservas {bookingStats.total > 0 && <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{bookingStats.total}</Badge>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="experiences" className="mt-4">

      {/* List */}
      {experiences.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Sparkles className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold">Nenhuma experiência cadastrada</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              Crie experiências exclusivas como degustações, chef's table ou menus especiais para monetizar suas reservas.
            </p>
            <Button className="mt-6" onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" /> Criar primeira experiência
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {experiences.map((exp) => (
            <Card key={exp.id} className={`relative overflow-hidden ${!exp.is_active ? "opacity-60" : ""}`}>
              {exp.image_url && (
                <div className="aspect-video overflow-hidden">
                  <img src={exp.image_url} alt={exp.name} className="h-full w-full object-cover" />
                </div>
              )}
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{exp.name}</CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant={exp.type === "closed" ? "default" : "secondary"}>
                        {exp.type === "closed" ? "Experiência fechada" : "Add-on"}
                      </Badge>
                      {exp.requires_prepayment === false && (
                        <Badge variant="outline" className="text-[10px]">Sem pré-pagamento</Badge>
                      )}
                      {!exp.is_active && <Badge variant="outline">Inativo</Badge>}
                    </div>
                  </div>
                  <span className="font-semibold text-primary whitespace-nowrap">
                    {formatCents(exp.price_cents)}
                    <span className="text-xs font-normal text-muted-foreground ml-1">
                      /{exp.pricing_type === "per_person" ? "pessoa" : "reserva"}
                    </span>
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">{exp.description}</p>
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{exp.duration_minutes}min</span>
                  {exp.max_participants && (
                    <span className="flex items-center gap-1"><Users className="h-3 w-3" />{exp.max_participants} lugares</span>
                  )}
                  {exp.available_days?.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {exp.available_days.map((d) => DAYS[d]).join(", ")}
                    </span>
                  )}
                  {exp.available_dates?.length > 0 && (
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" />
                      {exp.available_dates.length} data{exp.available_dates.length !== 1 ? "s" : ""} específica{exp.available_dates.length !== 1 ? "s" : ""}
                    </span>
                  )}
                  {exp.available_time_slots?.length > 0 && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {exp.available_time_slots.length} horário{exp.available_time_slots.length !== 1 ? "s" : ""} específico{exp.available_time_slots.length !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 pt-2 border-t">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(exp)}>
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toggleActive(exp.id, !exp.is_active)}
                  >
                    {exp.is_active ? <EyeOff className="h-3.5 w-3.5 mr-1" /> : <Eye className="h-3.5 w-3.5 mr-1" />}
                    {exp.is_active ? "Desativar" : "Ativar"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive ml-auto"
                    onClick={() => {
                      if (confirm("Remover esta experiência?")) remove(exp.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
        </TabsContent>

        <TabsContent value="bookings" className="mt-4 space-y-4">
          {/* Booking KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card><CardContent className="p-4"><ShoppingBag className="h-4 w-4 text-primary" /><p className="mt-2 text-2xl font-bold">{bookingStats.total}</p><p className="text-xs text-muted-foreground">Total de reservas</p></CardContent></Card>
            <Card><CardContent className="p-4"><CheckCircle2 className="h-4 w-4 text-primary" /><p className="mt-2 text-2xl font-bold">{bookingStats.paid}</p><p className="text-xs text-muted-foreground">Pagas</p></CardContent></Card>
            <Card><CardContent className="p-4"><Loader2 className="h-4 w-4 text-muted-foreground" /><p className="mt-2 text-2xl font-bold">{bookingStats.pending}</p><p className="text-xs text-muted-foreground">Pendentes</p></CardContent></Card>
            <Card><CardContent className="p-4"><DollarSign className="h-4 w-4 text-primary" /><p className="mt-2 text-2xl font-bold">{formatCents(bookingStats.revenue)}</p><p className="text-xs text-muted-foreground">Receita confirmada</p></CardContent></Card>
          </div>

          {bookingsLoading ? (
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          ) : bookings.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <ShoppingBag className="mx-auto mb-3 h-10 w-10 text-muted-foreground/30" />
                <p className="text-muted-foreground">Nenhuma reserva de experiência ainda</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="p-3">Experiência</th>
                        <th className="p-3">Cliente</th>
                        <th className="p-3">Pessoas</th>
                        <th className="p-3">Valor pago</th>
                        <th className="p-3">Taxa GoTabli</th>
                        <th className="p-3">Líquido restaurante*</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Data</th>
                        <th className="p-3"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((b) => (
                        <tr key={b.id} className="border-b last:border-0">
                          <td className="p-3 font-medium">{b.experiences?.name || "—"}</td>
                          <td className="p-3">
                            <div>{b.guest_name || "—"}</div>
                            <div className="text-xs text-muted-foreground">{b.guest_email}</div>
                          </td>
                          <td className="p-3">{b.people_count}</td>
                          <td className="p-3 font-medium">{formatCents(b.total_amount_cents)}</td>
                          <td className="p-3 text-muted-foreground">{formatCents(b.platform_fee_cents ?? 0)}</td>
                          <td className="p-3 font-medium">{formatCents(b.total_amount_cents - (b.platform_fee_cents ?? 0))}</td>
                          <td className="p-3">
                            <Badge variant={b.status === "paid" ? "default" : b.status === "pending" ? "secondary" : "outline"}>
                              {b.status === "paid" ? "Pago" : b.status === "pending" ? "Pendente" : b.status === "cancelled" ? "Cancelado" : b.status === "refunded" ? "Reembolsado" : b.status}
                            </Badge>
                          </td>
                          <td className="p-3 text-muted-foreground text-xs">
                            {format(new Date(b.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                          </td>
                          <td className="p-3">
                            {b.status === "paid" && b.stripe_account_id && (
                              <Button size="sm" variant="outline" disabled={refundingId === b.id} onClick={() => handleRefund(b)}>
                                {refundingId === b.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Reembolsar"}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="p-3 text-xs text-muted-foreground">* Tarifa do cartão já inclusa na taxa GoTabli (compras novas).</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) { setDialogOpen(false); resetForm(); } else setDialogOpen(true); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Experiência" : "Nova Experiência"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome <span className="text-destructive">*</span></Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Degustação de Vinhos" />
            </div>

            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descreva a experiência, o que está incluído..." rows={3} />
            </div>

            <div className="space-y-2">
              <Label>Imagem</Label>
              <ImageUpload
                images={imageUrl ? [imageUrl] : []}
                onChange={(imgs) => setImageUrl(imgs[0] || "")}
                folder={`experiences/${restaurant?.id || "tmp"}`}
                maxImages={1}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo</Label>
                <Select value={type} onValueChange={(v: "closed" | "addon") => setType(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="closed">Experiência fechada</SelectItem>
                    <SelectItem value="addon">Add-on (upgrade)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Cobrança</Label>
                <Select value={pricingType} onValueChange={(v: "per_person" | "per_reservation") => setPricingType(v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_person">Por pessoa</SelectItem>
                    <SelectItem value="per_reservation">Por reserva</SelectItem>
                  </SelectContent>
                </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label>Pré-pagamento obrigatório</Label>
                <p className="text-xs text-muted-foreground">
                  {requiresPrepayment
                    ? "O cliente deve pagar antes de confirmar"
                    : "Experiência sem cobrança antecipada (apenas informativa)"}
                </p>
              </div>
              <Switch checked={requiresPrepayment} onCheckedChange={setRequiresPrepayment} />
            </div>

            {requiresPrepayment && (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label>Cliente paga a taxa GoTabli</Label>
                  <p className="text-xs text-muted-foreground">
                    {guestPaysFee
                      ? "6% por ingresso (mín. R$ 5, máx. R$ 25) somados ao valor pago pelo cliente"
                      : "6% por ingresso (mín. R$ 5, máx. R$ 25) descontados do valor do restaurante — tarifa do cartão inclusa"}
                  </p>
                </div>
                <Switch checked={guestPaysFee} onCheckedChange={setGuestPaysFee} />
              </div>
            )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Preço (R$)</Label>
                <Input
                  value={priceValue}
                  onChange={(e) => setPriceValue(e.target.value)}
                  onBlur={() => {
                    const cents = parsePriceCents(priceValue);
                    setPriceValue((cents / 100).toFixed(2).replace(".", ","));
                  }}
                  placeholder="0,00"
                />
              </div>
              <div className="space-y-2">
                <Label>Lugares totais da experiência</Label>
                <Input type="number" value={maxParticipants} onChange={(e) => setMaxParticipants(e.target.value)} placeholder="Ilimitado" />
                <p className="text-[11px] text-muted-foreground">Total de vagas disponíveis para esta experiência</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duração (min)</Label>
                <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Cancel. grátis (horas)</Label>
                <Input type="number" value={cancellationHours} onChange={(e) => setCancellationHours(e.target.value)} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Máx. por reserva</Label>
                <Input type="number" value={maxGroup} onChange={(e) => setMaxGroup(e.target.value)} placeholder="Sem limite" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Dias disponíveis <span className="text-xs text-muted-foreground">(vazio = todos)</span></Label>
              <div className="flex gap-1.5">
                {DAYS.map((label, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                      selectedDays.includes(i)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Datas específicas <span className="text-xs text-muted-foreground">(vazio = todas as datas dos dias selecionados)</span></Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal">
                    <CalendarDays className="mr-2 h-4 w-4" />
                    {selectedDates.length > 0
                      ? `${selectedDates.length} data${selectedDates.length !== 1 ? "s" : ""} selecionada${selectedDates.length !== 1 ? "s" : ""}`
                      : "Selecionar datas específicas"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="multiple"
                    selected={selectedDates.map((d) => new Date(d + "T12:00:00"))}
                    onSelect={(dates) => {
                      const formatted = (dates || [])
                        .map((d) => format(d, "yyyy-MM-dd"))
                        .sort();
                      setSelectedDates(formatted);
                    }}
                    className="p-3 pointer-events-auto"
                    disabled={(date) => date < new Date(new Date().toDateString())}
                  />
                </PopoverContent>
              </Popover>
              {selectedDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {[...selectedDates].sort().map((d) => (
                    <Badge key={d} variant="secondary" className="gap-1 pr-1">
                      {format(new Date(d + "T12:00:00"), "dd/MM/yyyy")}
                      <button
                        type="button"
                        onClick={() => setSelectedDates((prev) => prev.filter((x) => x !== d))}
                        className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedDates([])}
                    className="text-xs text-muted-foreground hover:text-destructive underline"
                  >
                    Limpar todas
                  </button>
                </div>
              )}
            </div>

            {/* Time Slots */}
            <div className="space-y-2">
              <Label>Horários específicos <span className="text-xs text-muted-foreground">(vazio = todos os horários do restaurante)</span></Label>
              {(() => {
                const restaurantSlots = restaurant ? getAllRestaurantSlots((restaurant.operating_days || {}) as OperatingDays) : [];
                return restaurantSlots.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {restaurantSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() =>
                          setSelectedTimeSlots((prev) =>
                            prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot].sort()
                          )
                        }
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          selectedTimeSlots.includes(slot)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                ) : null;
              })()}
              <div className="flex gap-2">
                <Input
                  type="time"
                  value={customTimeInput}
                  onChange={(e) => setCustomTimeInput(e.target.value)}
                  className="w-32"
                  placeholder="HH:MM"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!customTimeInput) return;
                    const slot = customTimeInput.slice(0, 5);
                    if (!/^\d{2}:\d{2}$/.test(slot)) { toast.error("Formato inválido. Use HH:MM."); return; }
                    if (!selectedTimeSlots.includes(slot)) {
                      setSelectedTimeSlots((prev) => [...prev, slot].sort());
                    }
                    setCustomTimeInput("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
                </Button>
              </div>
              {selectedTimeSlots.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedTimeSlots.map((slot) => (
                    <Badge key={slot} variant="secondary" className="gap-1 pr-1">
                      {slot}
                      <button
                        type="button"
                        onClick={() => setSelectedTimeSlots((prev) => prev.filter((s) => s !== slot))}
                        className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                  <button
                    type="button"
                    onClick={() => setSelectedTimeSlots([])}
                    className="text-xs text-muted-foreground hover:text-destructive underline"
                  >
                    Limpar todos
                  </button>
                </div>
              )}
            </div>

            {environments.length > 0 && (
              <div className="space-y-2">
                <Label>Ambientes <span className="text-xs text-muted-foreground">(vazio = todos)</span></Label>
                <div className="flex flex-wrap gap-1.5">
                  {environments.map((env) => (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() => toggleEnv(env.id)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selectedEnvIds.includes(env.id)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {env.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => { setDialogOpen(false); resetForm(); }}>
                Cancelar
              </Button>
              <Button onClick={handleSave}>
                {editing ? "Salvar alterações" : "Criar experiência"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ExperiencesAdmin;
