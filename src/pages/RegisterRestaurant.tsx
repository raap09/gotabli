import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import ImageUpload from "@/components/ImageUpload";
import { toast } from "sonner";
import { Store, CheckCircle2, Copy, Link2, MessageCircle, CalendarCheck } from "lucide-react";

const DAYS = [
  { key: "monday", label: "Segunda" },
  { key: "tuesday", label: "Terça" },
  { key: "wednesday", label: "Quarta" },
  { key: "thursday", label: "Quinta" },
  { key: "friday", label: "Sexta" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
];

const RegisterRestaurant = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [registeredSlug, setRegisteredSlug] = useState<string | null>(null);
  const [images, setImages] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    location: "",
    phone: "",
    table_duration_minutes: 120,
    cancellation_hours: 2,
    environment_required: false,
  });
  const [days, setDays] = useState<Record<string, { enabled: boolean; open: string; close: string; open2: string; close2: string; hasPeriod2: boolean }>>(
    Object.fromEntries(DAYS.map((d) => [d.key, { enabled: false, open: "11:00", close: "23:00", open2: "19:00", close2: "23:00", hasPeriod2: false }]))
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const operatingDays: import("@/lib/operating-hours").OperatingDays = {};
    for (const [key, val] of Object.entries(days)) {
      if (val.enabled) {
        const period: import("@/lib/operating-hours").DayPeriod = { open: val.open, close: val.close };
        if (val.hasPeriod2) {
          period.open2 = val.open2;
          period.close2 = val.close2;
        }
        operatingDays[key] = period;
      }
    }

    if (Object.keys(operatingDays).length === 0) {
      toast.error("Selecione pelo menos um dia de reservas");
      return;
    }

    setLoading(true);
    const { data: inserted, error } = await supabase.from("restaurants").insert({
      name: form.name,
      description: form.description,
      location: form.location,
      phone: form.phone,
      table_duration_minutes: form.table_duration_minutes,
      cancellation_hours: form.cancellation_hours,
      environment_required: form.environment_required,
      owner_user_id: user.id,
      images,
      operating_days: operatingDays,
    }).select("id").single();
    setLoading(false);

    if (error || !inserted) {
      toast.error("Erro ao cadastrar restaurante");
      console.error(error);
    } else {
      // Promote user to admin role
      await supabase
        .from("user_roles")
        .update({ role: "admin" as any })
        .eq("user_id", user.id);

      // Fetch the generated slug
      const { data: r } = await (supabase.from("restaurants").select("slug" as any).eq("id", inserted.id).single() as any);
      const slug = r?.slug;
      if (slug) {
        setRegisteredSlug(slug);
      } else {
        toast.success("Restaurante cadastrado! Aguardando aprovação.");
        navigate("/admin");
      }
    }
  };

  const updateField = (field: string, value: unknown) => setForm((f) => ({ ...f, [field]: value }));

  const publicUrl = registeredSlug ? `${window.location.origin}/r/${registeredSlug}` : null;

  const copyLink = () => {
    if (publicUrl) {
      navigator.clipboard.writeText(publicUrl);
      toast.success("Link copiado!");
    }
  };

  if (registeredSlug && publicUrl) {
    return (
      <div className="container max-w-lg py-12">
        <Card>
          <CardContent className="space-y-6 p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold">Restaurante cadastrado!</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Seu cadastro está aguardando aprovação. Enquanto isso, já salve seu link público de reservas.
              </p>
            </div>

            {/* Public link */}
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-left">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Link2 className="h-4 w-4 text-primary" />
                Seu link público
              </div>
              <code className="mt-1 block text-xs text-primary break-all">{publicUrl}</code>
              <p className="mt-2 text-xs text-muted-foreground">
                Compartilhe no Instagram, Linktree, Google Maps e WhatsApp.
              </p>
              <Button size="sm" variant="outline" className="mt-3 gap-1.5" onClick={copyLink}>
                <Copy className="h-3.5 w-3.5" />
                Copiar link
              </Button>
            </div>

            {/* How it works */}
            <div className="space-y-3 text-left">
              <p className="text-sm font-semibold">Como funciona para seus clientes:</p>
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">Reservar pelo app</p>
                  <p className="text-xs text-muted-foreground">O cliente escolhe data, horário e confirma na hora.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-lg border p-3">
                <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-medium">Reservar pelo WhatsApp</p>
                  <p className="text-xs text-muted-foreground">O cliente inicia uma conversa com você. Depois, registre a reserva manualmente no GoTabli.</p>
                </div>
              </div>
            </div>

            <Button className="w-full" onClick={() => navigate("/admin")}>
              Ir para o painel
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-2xl py-12">
      <Card>
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Store className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="font-serif text-2xl">Cadastrar Restaurante</CardTitle>
          <CardDescription>Preencha os dados do seu estabelecimento</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6">
            {/* Basic info */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome do restaurante *</Label>
                <Input id="name" value={form.name} onChange={(e) => updateField("name", e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Descrição *</Label>
                <Textarea id="description" value={form.description} onChange={(e) => updateField("description", e.target.value)} rows={3} required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="location">Endereço *</Label>
                  <Input id="location" value={form.location} onChange={(e) => updateField("location", e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone *</Label>
                  <Input id="phone" value={form.phone} onChange={(e) => updateField("phone", e.target.value)} required />
                </div>
              </div>
            </div>

            {/* Images */}
            <div className="space-y-2">
              <Label>Fotos do restaurante</Label>
              <ImageUpload images={images} onChange={setImages} folder={user?.id ?? "temp"} />
            </div>

            {/* Settings */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="duration">Duração da mesa (min)</Label>
                <Input id="duration" type="number" value={form.table_duration_minutes} onChange={(e) => updateField("table_duration_minutes", +e.target.value)} min={30} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cancel">Cancelamento (horas antes)</Label>
                <Input id="cancel" type="number" value={form.cancellation_hours} onChange={(e) => updateField("cancellation_hours", +e.target.value)} min={0} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Switch checked={form.environment_required} onCheckedChange={(v) => updateField("environment_required", v)} />
              <Label>Exigir escolha de ambiente na reserva</Label>
            </div>

            {/* Operating days */}
            <div className="space-y-3">
              <Label>Dias de reservas *</Label>
              <div className="space-y-2">
                {DAYS.map((d) => (
                  <div key={d.key} className="rounded-lg border p-3 space-y-2">
                    <div className="flex items-center gap-3">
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
                    {days[d.key].enabled && (
                      <div className="ml-[calc(2.25rem+0.75rem)] space-y-2">
                        {days[d.key].hasPeriod2 ? (
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-xs text-muted-foreground w-16">2º período</span>
                            <Input
                              type="time"
                              value={days[d.key].open2}
                              onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], open2: e.target.value } }))}
                              className="w-28"
                            />
                            <span className="text-muted-foreground">até</span>
                            <Input
                              type="time"
                              value={days[d.key].close2}
                              onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], close2: e.target.value } }))}
                              className="w-28"
                            />
                            <Button type="button" variant="ghost" size="sm" className="text-xs text-destructive" onClick={() => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], hasPeriod2: false } }))}>
                              Remover
                            </Button>
                          </div>
                        ) : (
                          <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground" onClick={() => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], hasPeriod2: true } }))}>
                            + Adicionar 2º período (ex: jantar)
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Cadastrando..." : "Cadastrar restaurante"}
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  );
};

export default RegisterRestaurant;
