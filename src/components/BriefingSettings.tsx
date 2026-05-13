import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Bell, Save, Send, Loader2 } from "lucide-react";

type Channel = "email" | "whatsapp";

interface Form {
  enabled: boolean;
  send_time: string;
  timezone: string;
  channels: Channel[];
  large_group_threshold: number;
}

const DEFAULTS: Form = {
  enabled: false,
  send_time: "08:00",
  timezone: "America/Sao_Paulo",
  channels: ["email"],
  large_group_threshold: 6,
};

const TZ_OPTIONS = [
  { value: "America/Sao_Paulo", label: "Brasília (UTC-3)" },
  { value: "America/Manaus", label: "Manaus (UTC-4)" },
  { value: "America/Rio_Branco", label: "Acre (UTC-5)" },
  { value: "America/Noronha", label: "Fernando de Noronha (UTC-2)" },
];

export default function BriefingSettings({ restaurantId }: { restaurantId: string }) {
  const [form, setForm] = useState<Form>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [whatsappAvailable, setWhatsappAvailable] = useState(false);

  useEffect(() => {
    if (!restaurantId) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [cfgRes, restRes] = await Promise.all([
          supabase
            .from("daily_briefing_config")
            .select("enabled, send_time, timezone, channels, large_group_threshold")
            .eq("restaurant_id", restaurantId)
            .maybeSingle(),
          supabase
            .from("restaurants")
            .select("phone, owner_user_id")
            .eq("id", restaurantId)
            .maybeSingle(),
        ]);

        // Detect WhatsApp availability via owner profile phone or restaurant phone
        let hasPhone = !!restRes.data?.phone?.trim();
        if (restRes.data?.owner_user_id) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("phone")
            .eq("id", restRes.data.owner_user_id)
            .maybeSingle();
          if (prof?.phone?.trim()) hasPhone = true;
        }
        if (cancelled) return;
        setWhatsappAvailable(hasPhone);

        if (cfgRes.data) {
          const time = (cfgRes.data.send_time ?? "08:00").slice(0, 5);
          const channels = Array.isArray(cfgRes.data.channels) && cfgRes.data.channels.length
            ? (cfgRes.data.channels as Channel[])
            : ["email" as Channel];
          setForm({
            enabled: !!cfgRes.data.enabled,
            send_time: time,
            timezone: cfgRes.data.timezone ?? "America/Sao_Paulo",
            channels,
            large_group_threshold: cfgRes.data.large_group_threshold ?? 6,
          });
        } else {
          setForm(DEFAULTS);
        }
      } catch (err) {
        console.error("[BriefingSettings] load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [restaurantId]);

  const toggleChannel = (channel: Channel, checked: boolean) => {
    setForm((f) => {
      const set = new Set(f.channels);
      if (checked) set.add(channel);
      else set.delete(channel);
      return { ...f, channels: Array.from(set) as Channel[] };
    });
  };

  const handleSave = async () => {
    if (form.enabled && form.channels.length === 0) {
      toast.error("Selecione ao menos um canal de envio.");
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from("daily_briefing_config")
        .upsert(
          {
            restaurant_id: restaurantId,
            enabled: form.enabled,
            send_time: form.send_time,
            timezone: form.timezone,
            channels: form.channels,
            large_group_threshold: form.large_group_threshold,
          },
          { onConflict: "restaurant_id" }
        );
      if (error) throw error;
      toast.success("Configuração salva com sucesso");
    } catch (err) {
      console.error("[BriefingSettings] save error:", err);
      toast.error("Erro ao salvar. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleSendNow = async () => {
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("daily-briefing-dispatcher", {
        body: { restaurant_id: restaurantId, force: true },
      });
      if (error) throw error;
      const anySent = Array.isArray(data?.results) && data.results.some((r: any) => r.status === "sent");
      if (!anySent) throw new Error("no channel delivered");
      toast.success("Briefing enviado! Verifique seu e-mail e/ou WhatsApp.");
    } catch (err) {
      console.error("[BriefingSettings] send error:", err);
      toast.error("Falha no envio. Verifique suas configurações de canal.");
    } finally {
      setSending(false);
    }
  };

  const previewTime = useMemo(() => form.send_time || "08:00", [form.send_time]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Briefing diário
        </CardTitle>
        <CardDescription>
          Resumo automático das reservas, alertas e experiências do dia, enviado no horário que você escolher.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Toggle principal */}
        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="space-y-0.5">
            <Label className="text-sm font-medium">Ativar briefing diário</Label>
            <p className="text-xs text-muted-foreground">
              Receba um resumo automático das reservas do dia no horário que escolher.
            </p>
          </div>
          <Switch
            checked={form.enabled}
            disabled={loading}
            onCheckedChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
          />
        </div>

        {form.enabled && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Horário */}
              <div className="space-y-2">
                <Label>Horário de envio</Label>
                <Input
                  type="time"
                  value={form.send_time}
                  onChange={(e) => setForm((f) => ({ ...f, send_time: e.target.value }))}
                />
              </div>

              {/* Fuso */}
              <div className="space-y-2">
                <Label>Fuso horário</Label>
                <Select
                  value={form.timezone}
                  onValueChange={(v) => setForm((f) => ({ ...f, timezone: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TZ_OPTIONS.map((tz) => (
                      <SelectItem key={tz.value} value={tz.value}>
                        {tz.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Canais */}
            <div className="space-y-3 rounded-lg border p-4">
              <Label className="text-sm font-medium">Enviar via</Label>
              <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.channels.includes("email")}
                    onCheckedChange={(v) => toggleChannel("email", !!v)}
                  />
                  E-mail
                </label>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <label
                        className={`flex items-center gap-2 text-sm ${
                          whatsappAvailable ? "" : "cursor-not-allowed opacity-50"
                        }`}
                      >
                        <Checkbox
                          checked={form.channels.includes("whatsapp")}
                          disabled={!whatsappAvailable}
                          onCheckedChange={(v) => toggleChannel("whatsapp", !!v)}
                        />
                        WhatsApp
                      </label>
                    </TooltipTrigger>
                    {!whatsappAvailable && (
                      <TooltipContent>
                        Configure o número de WhatsApp do estabelecimento primeiro.
                      </TooltipContent>
                    )}
                  </Tooltip>
                </TooltipProvider>
              </div>
              {form.channels.length === 0 && (
                <p className="text-xs text-destructive">Selecione ao menos um canal.</p>
              )}
            </div>

            {/* Limite grupo grande */}
            <div className="space-y-2">
              <Label>Alertar grupos a partir de</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={form.large_group_threshold}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      large_group_threshold: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                    }))
                  }
                  className="max-w-[120px]"
                />
                <span className="text-sm text-muted-foreground">pessoas</span>
              </div>
            </div>

            {/* Preview */}
            <div className="rounded-lg p-4" style={{ background: "#FDF1E8" }}>
              <div className="flex items-start gap-2 text-sm text-foreground">
                <span aria-hidden>📋</span>
                <span>
                  Você receberá o briefing todo dia às <strong>{previewTime}</strong> com a lista de
                  reservas, alertas de VIPs, grupos grandes e experiências do dia.
                </span>
              </div>
            </div>
          </>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Button onClick={handleSave} disabled={saving || loading} className="gap-2">
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar configuração"}
          </Button>

          {form.enabled && (
            <Button
              type="button"
              variant="outline"
              onClick={handleSendNow}
              disabled={sending}
              className="gap-2"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {sending ? "Enviando..." : "Enviar briefing agora"}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}