import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, Plus, Trash2, Save, Copy, Link2 } from "lucide-react";
import ImageUpload from "@/components/ImageUpload";
import type { Tables } from "@/integrations/supabase/types";

const DAYS = [
  { key: "monday", label: "Segunda" },
  { key: "tuesday", label: "Terça" },
  { key: "wednesday", label: "Quarta" },
  { key: "thursday", label: "Quinta" },
  { key: "friday", label: "Sexta" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
];

const RestaurantSettings = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [tables, setTables] = useState<Tables<"tables">[]>([]);
  const [environments, setEnvironments] = useState<Tables<"environments">[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<Tables<"blocked_slots">[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editable form state
  const [form, setForm] = useState({
    name: "",
    description: "",
    location: "",
    phone: "",
    slug: "",
    table_duration_minutes: 120,
    cancellation_hours: 2,
    environment_required: false,
    images: [] as string[],
  });
  const [days, setDays] = useState<Record<string, { enabled: boolean; open: string; close: string }>>(
    Object.fromEntries(DAYS.map((d) => [d.key, { enabled: false, open: "11:00", close: "23:00" }]))
  );

  // New table form
  const [newTable, setNewTable] = useState({ table_number: "", capacity: 4 });
  // New blocked slot form
  const [newBlock, setNewBlock] = useState({ date: "", time_slot: "", end_time: "", reason: "" });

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

      if (!r) {
        setLoading(false);
        return;
      }

      setRestaurant(r);
      setForm({
        name: r.name,
        description: r.description,
        location: r.location,
        phone: r.phone,
        slug: (r as any).slug || "",
        table_duration_minutes: r.table_duration_minutes,
        cancellation_hours: r.cancellation_hours,
        environment_required: r.environment_required,
        images: r.images ?? [],
      });

      // Parse operating_days
      const opDays = (r.operating_days ?? {}) as Record<string, { open: string; close: string }>;
      const daysState: Record<string, { enabled: boolean; open: string; close: string }> = {};
      for (const d of DAYS) {
        if (opDays[d.key]) {
          daysState[d.key] = { enabled: true, open: opDays[d.key].open, close: opDays[d.key].close };
        } else {
          daysState[d.key] = { enabled: false, open: "11:00", close: "23:00" };
        }
      }
      setDays(daysState);

      // Fetch related data
      const [{ data: tbl }, { data: env }, { data: blk }] = await Promise.all([
        supabase.from("tables").select("*").eq("restaurant_id", r.id).order("table_number"),
        supabase.from("environments").select("*").eq("restaurant_id", r.id).order("name"),
        supabase.from("blocked_slots").select("*").eq("restaurant_id", r.id).order("date"),
      ]);
      setTables(tbl ?? []);
      setEnvironments(env ?? []);
      setBlockedSlots(blk ?? []);
      setLoading(false);
    };
    fetchData();
  }, [user, userRole]);

  const handleSaveSettings = async () => {
    if (!restaurant) return;
    const operatingDays: Record<string, { open: string; close: string }> = {};
    for (const [key, val] of Object.entries(days)) {
      if (val.enabled) operatingDays[key] = { open: val.open, close: val.close };
    }

    if (Object.keys(operatingDays).length === 0) {
      toast.error("Selecione pelo menos um dia de funcionamento");
      return;
    }

    // Validate slug format
    const slugValue = form.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!slugValue) {
      toast.error("O slug não pode ficar vazio");
      return;
    }

    setSaving(true);
    const { error } = await (supabase
      .from("restaurants")
      .update({
        name: form.name,
        description: form.description,
        location: form.location,
        phone: form.phone,
        table_duration_minutes: form.table_duration_minutes,
        cancellation_hours: form.cancellation_hours,
        environment_required: form.environment_required,
        operating_days: operatingDays,
        images: form.images,
        slug: slugValue,
      } as any)
      .eq("id", restaurant.id) as any);
    setSaving(false);

    if (error) {
      if (error.message?.includes("idx_restaurants_slug")) {
        toast.error("Esse slug já está em uso. Escolha outro.");
      } else {
        toast.error("Erro ao salvar configurações");
      }
    } else {
      setForm((f) => ({ ...f, slug: slugValue }));
      toast.success("Configurações salvas");
    }

    if (error) {
      toast.error("Erro ao salvar configurações");
    } else {
      toast.success("Configurações salvas");
    }
  };

  const handleAddTable = async () => {
    if (!restaurant || !newTable.table_number.trim()) return;
    const { data, error } = await supabase
      .from("tables")
      .insert({
        restaurant_id: restaurant.id,
        table_number: newTable.table_number.trim(),
        capacity: newTable.capacity,
      })
      .select()
      .single();
    if (error) {
      toast.error("Erro ao adicionar mesa");
    } else {
      toast.success("Mesa adicionada");
      setTables((prev) => [...prev, data]);
      setNewTable({ table_number: "", capacity: 4 });
    }
  };

  const handleDeleteTable = async (id: string) => {
    const { error } = await supabase.from("tables").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao remover mesa");
    } else {
      toast.success("Mesa removida");
      setTables((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const handleAddBlock = async () => {
    if (!restaurant || !newBlock.date) return;
    const { data, error } = await supabase
      .from("blocked_slots")
      .insert({
        restaurant_id: restaurant.id,
        date: newBlock.date,
        time_slot: newBlock.time_slot || null,
        end_time: newBlock.end_time || null,
        reason: newBlock.reason.trim() || null,
      })
      .select()
      .single();
    if (error) {
      toast.error("Erro ao criar bloqueio");
    } else {
      toast.success("Bloqueio criado");
      setBlockedSlots((prev) => [...prev, data]);
      setNewBlock({ date: "", time_slot: "", end_time: "", reason: "" });
    }
  };

  const handleDeleteBlock = async (id: string) => {
    const { error } = await supabase.from("blocked_slots").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao remover bloqueio");
    } else {
      toast.success("Bloqueio removido");
      setBlockedSlots((prev) => prev.filter((b) => b.id !== id));
    }
  };

  if (loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center text-muted-foreground">
        Nenhum restaurante encontrado.
      </div>
    );
  }

  return (
    <div className="container max-w-3xl py-12">
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="font-serif text-3xl font-bold">Configurações</h1>
          <p className="text-muted-foreground">{restaurant.name}</p>
        </div>
      </div>

      <Tabs defaultValue="general">
        <TabsList className="mb-6">
          <TabsTrigger value="general">Geral</TabsTrigger>
          <TabsTrigger value="hours">Horários</TabsTrigger>
          <TabsTrigger value="tables">Mesas</TabsTrigger>
          <TabsTrigger value="blocks">Bloqueios</TabsTrigger>
        </TabsList>

        {/* General */}
        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Informações gerais</CardTitle>
              <CardDescription>Dados básicos do restaurante</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Public link */}
              {form.slug && (
                <div className="flex items-center gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                  <Link2 className="h-4 w-4 shrink-0 text-primary" />
                  <code className="flex-1 truncate text-xs text-primary">
                    {window.location.origin}/r/{form.slug}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 gap-1 px-2"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/r/${form.slug}`);
                      toast.success("Link copiado!");
                    }}
                  >
                    <Copy className="h-3 w-3" />
                    Copiar
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Slug da URL</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">/r/</span>
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))}
                    placeholder="meu-restaurante"
                    className="font-mono text-sm"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Apenas letras minúsculas, números e hífens. Este é o endereço público do seu restaurante.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Endereço</Label>
                  <Input value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Duração da mesa (min)</Label>
                  <Input type="number" value={form.table_duration_minutes} onChange={(e) => setForm((f) => ({ ...f, table_duration_minutes: +e.target.value }))} min={30} />
                </div>
                <div className="space-y-2">
                  <Label>Cancelamento (horas antes)</Label>
                  <Input type="number" value={form.cancellation_hours} onChange={(e) => setForm((f) => ({ ...f, cancellation_hours: +e.target.value }))} min={0} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.environment_required} onCheckedChange={(v) => setForm((f) => ({ ...f, environment_required: v }))} />
                <Label>Exigir escolha de ambiente na reserva</Label>
              </div>
              <div className="space-y-2">
                <Label>Fotos do restaurante</Label>
                <ImageUpload
                  images={form.images}
                  onChange={(imgs) => setForm((f) => ({ ...f, images: imgs }))}
                  folder={restaurant?.id ?? "tmp"}
                  maxImages={5}
                />
              </div>
              <Button onClick={handleSaveSettings} disabled={saving} className="gap-2">
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar configurações"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Hours */}
        <TabsContent value="hours">
          <Card>
            <CardHeader>
              <CardTitle>Dias e horários de funcionamento</CardTitle>
              <CardDescription>Alterações afetam apenas reservas futuras</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {DAYS.map((d) => (
                <div key={d.key} className="flex items-center gap-3 rounded-lg border p-3">
                  <Switch
                    checked={days[d.key].enabled}
                    onCheckedChange={(v) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], enabled: v } }))}
                  />
                  <span className="w-20 text-sm font-medium">{d.label}</span>
                  {days[d.key].enabled && (
                    <div className="flex items-center gap-2 text-sm">
                      <Input
                        type="time"
                        value={days[d.key].open}
                        onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], open: e.target.value } }))}
                        className="w-28"
                      />
                      <span className="text-muted-foreground">até</span>
                      <Input
                        type="time"
                        value={days[d.key].close}
                        onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], close: e.target.value } }))}
                        className="w-28"
                      />
                    </div>
                  )}
                </div>
              ))}
              <Button onClick={handleSaveSettings} disabled={saving} className="mt-4 gap-2">
                <Save className="h-4 w-4" />
                {saving ? "Salvando..." : "Salvar horários"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tables */}
        <TabsContent value="tables">
          <Card>
            <CardHeader>
              <CardTitle>Mesas</CardTitle>
              <CardDescription>Gerencie as mesas do restaurante</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Existing tables */}
              {tables.length > 0 ? (
                <div className="space-y-2">
                  {tables.map((t) => (
                    <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <span className="font-medium">Mesa {t.table_number}</span>
                        <span className="ml-3 text-sm text-muted-foreground">{t.capacity} lugares</span>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteTable(t.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhuma mesa cadastrada.</p>
              )}

              {/* Add table */}
              <div className="flex items-end gap-3 rounded-lg border border-dashed p-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Número/Nome</Label>
                  <Input
                    value={newTable.table_number}
                    onChange={(e) => setNewTable((f) => ({ ...f, table_number: e.target.value }))}
                    placeholder="Ex: 01, A1..."
                    maxLength={20}
                  />
                </div>
                <div className="w-24 space-y-1">
                  <Label className="text-xs">Lugares</Label>
                  <Input
                    type="number"
                    value={newTable.capacity}
                    onChange={(e) => setNewTable((f) => ({ ...f, capacity: Math.max(1, +e.target.value) }))}
                    min={1}
                  />
                </div>
                <Button size="icon" onClick={handleAddTable} disabled={!newTable.table_number.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Blocked slots */}
        <TabsContent value="blocks">
          <Card>
            <CardHeader>
              <CardTitle>Bloqueios de horário</CardTitle>
              <CardDescription>Bloqueie datas ou horários específicos</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {blockedSlots.length > 0 ? (
                <div className="space-y-2">
                  {blockedSlots.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <span className="font-medium">{b.date}</span>
                        {b.time_slot && <span className="ml-2 text-sm text-muted-foreground">{b.time_slot}{b.end_time ? ` - ${b.end_time}` : ""}</span>}
                        {b.reason && <span className="ml-2 text-xs text-muted-foreground">({b.reason})</span>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteBlock(b.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhum bloqueio cadastrado.</p>
              )}

              {/* Add block */}
              <div className="space-y-3 rounded-lg border border-dashed p-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Data *</Label>
                    <Input
                      type="date"
                      value={newBlock.date}
                      onChange={(e) => setNewBlock((f) => ({ ...f, date: e.target.value }))}
                      min={new Date().toISOString().split("T")[0]}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Hora início</Label>
                    <Input
                      type="time"
                      value={newBlock.time_slot}
                      onChange={(e) => setNewBlock((f) => ({ ...f, time_slot: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Hora fim</Label>
                    <Input
                      type="time"
                      value={newBlock.end_time}
                      onChange={(e) => setNewBlock((f) => ({ ...f, end_time: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={newBlock.reason}
                    onChange={(e) => setNewBlock((f) => ({ ...f, reason: e.target.value }))}
                    placeholder="Motivo (opcional)"
                    className="flex-1"
                    maxLength={100}
                  />
                  <Button onClick={handleAddBlock} disabled={!newBlock.date} className="gap-1">
                    <Plus className="h-4 w-4" />Bloquear
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default RestaurantSettings;
