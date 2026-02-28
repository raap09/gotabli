import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Save, Shield, FlaskConical, Scale, AlertTriangle } from "lucide-react";

interface GuaranteePolicy {
  id?: string;
  restaurant_id: string;
  is_enabled: boolean;
  value_type: string;
  value_amount: number;
  free_cancellation_hours: number;
  apply_weekends_only: boolean;
  apply_peak_hours_only: boolean;
  apply_min_group_size: number | null;
  apply_specific_dates: string[];
  apply_environments: string[];
  policy_text: string;
  policy_version: number;
  test_mode: boolean;
  test_days: number[];
}

const DEFAULT_POLICY_TEXT = `Valor de garantia por pessoa para assegurar sua mesa. Será devolvido ou abatido no consumo caso você compareça. Em caso de não comparecimento ou cancelamento fora do prazo, o valor será cobrado.`;

const VALUE_TYPE_LABELS: Record<string, string> = {
  fixed_per_person: "Fixo por pessoa",
  fixed_per_table: "Fixo por mesa",
  percentage: "Percentual do consumo estimado",
  full_prepaid: "Prepaid integral",
};

const DAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const formatCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

interface Props {
  restaurantId: string;
  environments: { id: string; name: string }[];
  addonActive: boolean;
}

const GuaranteeSettings = ({ restaurantId, environments, addonActive }: Props) => {
  const [policy, setPolicy] = useState<GuaranteePolicy>({
    restaurant_id: restaurantId,
    is_enabled: false,
    value_type: "fixed_per_person",
    value_amount: 5000,
    free_cancellation_hours: 24,
    apply_weekends_only: false,
    apply_peak_hours_only: false,
    apply_min_group_size: null,
    apply_specific_dates: [],
    apply_environments: [],
    policy_text: DEFAULT_POLICY_TEXT,
    policy_version: 1,
    test_mode: false,
    test_days: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [valueInput, setValueInput] = useState("");

  const fetchPolicy = useCallback(async () => {
    const { data } = await (supabase
      .from("guarantee_policies")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .maybeSingle() as any);
    if (data) {
      setPolicy(data);
      setValueInput(data.value_type === "percentage" 
        ? String(data.value_amount / 100) 
        : (data.value_amount / 100).toFixed(2).replace(".", ","));
    } else {
      setValueInput("50,00");
    }
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetchPolicy(); }, [fetchPolicy]);

  const handleSave = async () => {
    setSaving(true);
    const payload: any = {
      restaurant_id: restaurantId,
      is_enabled: policy.is_enabled,
      value_type: policy.value_type,
      value_amount: policy.value_amount,
      free_cancellation_hours: policy.free_cancellation_hours,
      apply_weekends_only: policy.apply_weekends_only,
      apply_peak_hours_only: policy.apply_peak_hours_only,
      apply_min_group_size: policy.apply_min_group_size,
      apply_specific_dates: policy.apply_specific_dates,
      apply_environments: policy.apply_environments,
      policy_text: policy.policy_text,
      policy_version: policy.policy_version,
      test_mode: policy.test_mode,
      test_days: policy.test_days,
    };

    let error;
    if (policy.id) {
      ({ error } = await (supabase.from("guarantee_policies").update(payload).eq("id", policy.id) as any));
    } else {
      const res = await (supabase.from("guarantee_policies").insert(payload).select().single() as any);
      error = res.error;
      if (res.data) setPolicy(res.data);
    }

    setSaving(false);
    if (error) toast.error("Erro ao salvar política de garantia");
    else toast.success("Política de garantia salva!");
  };

  const toggleTestDay = (day: number) => {
    setPolicy(p => ({
      ...p,
      test_days: p.test_days.includes(day)
        ? p.test_days.filter(d => d !== day)
        : [...p.test_days, day].sort(),
    }));
  };

  const addSpecificDate = () => {
    if (!newDate) return;
    if (policy.apply_specific_dates.includes(newDate)) return;
    setPolicy(p => ({ ...p, apply_specific_dates: [...p.apply_specific_dates, newDate].sort() }));
    setNewDate("");
  };

  const removeSpecificDate = (date: string) => {
    setPolicy(p => ({ ...p, apply_specific_dates: p.apply_specific_dates.filter(d => d !== date) }));
  };

  const toggleEnvironment = (envId: string) => {
    setPolicy(p => ({
      ...p,
      apply_environments: p.apply_environments.includes(envId)
        ? p.apply_environments.filter(e => e !== envId)
        : [...p.apply_environments, envId],
    }));
  };

  if (loading) return <div className="h-32 animate-pulse rounded-xl bg-muted" />;

  if (!addonActive) {
    return (
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="flex items-center gap-4 p-6">
          <Shield className="h-8 w-8 text-amber-600" />
          <div>
            <p className="font-semibold">Add-on não ativo</p>
            <p className="text-sm text-muted-foreground">
              Ative o add-on "Taxa de Reserva Garantida" na página de assinatura para configurar esta funcionalidade.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Enable/Disable */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Taxa de Reserva Garantida
          </CardTitle>
          <CardDescription>
            Reduza no-shows cobrando uma garantia que é devolvida ou abatida no consumo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Master toggle */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="space-y-0.5">
              <Label className="text-sm font-medium">Ativar garantia de reserva</Label>
              <p className="text-xs text-muted-foreground">
                {policy.is_enabled
                  ? "Clientes precisarão fornecer garantia ao reservar."
                  : "Reservas sem exigência de garantia."}
              </p>
            </div>
            <Switch checked={policy.is_enabled} onCheckedChange={v => setPolicy(p => ({ ...p, is_enabled: v }))} />
          </div>

          {policy.is_enabled && (
            <>
              {/* Value configuration */}
              <div className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-semibold">Valor da garantia</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Tipo de cobrança</Label>
                    <Select value={policy.value_type} onValueChange={v => setPolicy(p => ({ ...p, value_type: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(VALUE_TYPE_LABELS).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>
                      {policy.value_type === "percentage" ? "Percentual (%)" : "Valor (R$)"}
                    </Label>
                    {policy.value_type === "percentage" ? (
                      <Input
                        inputMode="numeric"
                        value={valueInput}
                        onChange={e => {
                          const val = e.target.value.replace(/[^0-9]/g, "");
                          setValueInput(val);
                          const num = parseInt(val, 10);
                          if (!isNaN(num)) setPolicy(p => ({ ...p, value_amount: Math.min(num, 100) * 100 }));
                          else setPolicy(p => ({ ...p, value_amount: 0 }));
                        }}
                        placeholder="Ex: 10"
                      />
                    ) : (
                      <Input
                        inputMode="decimal"
                        value={valueInput}
                        onChange={e => {
                          const raw = e.target.value.replace(/[^0-9,]/g, "");
                          setValueInput(raw);
                          const normalized = raw.replace(",", ".");
                          const num = parseFloat(normalized);
                          if (!isNaN(num)) setPolicy(p => ({ ...p, value_amount: Math.round(num * 100) }));
                          else setPolicy(p => ({ ...p, value_amount: 0 }));
                        }}
                        onBlur={() => {
                          if (policy.value_amount > 0) {
                            setValueInput((policy.value_amount / 100).toFixed(2).replace(".", ","));
                          }
                        }}
                        placeholder="Ex: 50,00"
                      />
                    )}
                    {policy.value_type !== "percentage" && (
                      <p className="text-xs text-muted-foreground">
                        Exemplo: {formatCents(policy.value_amount)} {policy.value_type === "fixed_per_person" ? "por pessoa" : "por mesa"}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Cancellation policy */}
              <div className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-semibold">Prazo de cancelamento gratuito</h3>
                <div className="grid gap-3 sm:grid-cols-5">
                  {[6, 12, 24, 48].map(h => (
                    <Button
                      key={h}
                      type="button"
                      variant={policy.free_cancellation_hours === h ? "default" : "outline"}
                      size="sm"
                      onClick={() => setPolicy(p => ({ ...p, free_cancellation_hours: h }))}
                    >
                      {h}h
                    </Button>
                  ))}
                  <Input
                    type="number"
                    value={policy.free_cancellation_hours}
                    onChange={e => setPolicy(p => ({ ...p, free_cancellation_hours: +e.target.value }))}
                    min={1}
                    className="h-9"
                    placeholder="Custom"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Cancelamentos com pelo menos {policy.free_cancellation_hours}h de antecedência não serão cobrados.
                </p>
              </div>

              {/* Conditional application */}
              <div className="space-y-4 rounded-lg border p-4">
                <h3 className="text-sm font-semibold">Aplicação condicional</h3>
                <p className="text-xs text-muted-foreground">Deixe tudo desativado para aplicar a todas as reservas.</p>

                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={policy.apply_weekends_only}
                      onCheckedChange={v => setPolicy(p => ({ ...p, apply_weekends_only: !!v }))}
                    />
                    <Label className="text-sm">Apenas fins de semana (sexta, sábado, domingo)</Label>
                  </div>

                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={policy.apply_peak_hours_only}
                      onCheckedChange={v => setPolicy(p => ({ ...p, apply_peak_hours_only: !!v }))}
                    />
                    <Label className="text-sm">Apenas horários de pico</Label>
                  </div>
                  {policy.apply_peak_hours_only && (
                    <p className="ml-9 text-xs text-muted-foreground">
                      Horários de pico são definidos automaticamente com base na ocupação do restaurante: 
                      tipicamente <strong>12h–14h</strong> (almoço) e <strong>19h–22h</strong> (jantar) nos dias de maior movimento.
                    </p>
                  )}

                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={policy.apply_min_group_size !== null}
                      onCheckedChange={v => setPolicy(p => ({ ...p, apply_min_group_size: v ? 4 : null }))}
                    />
                    <Label className="text-sm">Apenas grupos com mais de</Label>
                    {policy.apply_min_group_size !== null && (
                      <Input
                        type="number"
                        value={policy.apply_min_group_size}
                        onChange={e => setPolicy(p => ({ ...p, apply_min_group_size: +e.target.value }))}
                        min={2}
                        className="h-8 w-20"
                      />
                    )}
                    {policy.apply_min_group_size !== null && <span className="text-sm text-muted-foreground">pessoas</span>}
                  </div>

                  {/* Specific environments */}
                  {environments.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm">Apenas ambientes específicos</Label>
                      <div className="flex flex-wrap gap-2">
                        {environments.map(env => (
                          <Button
                            key={env.id}
                            type="button"
                            size="sm"
                            variant={policy.apply_environments.includes(env.id) ? "default" : "outline"}
                            onClick={() => toggleEnvironment(env.id)}
                          >
                            {env.name}
                          </Button>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">Nenhum selecionado = todos os ambientes.</p>
                    </div>
                  )}

                  {/* Specific dates */}
                  <div className="space-y-2">
                    <Label className="text-sm">Datas específicas (feriados, eventos)</Label>
                    <div className="flex gap-2">
                      <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="h-9 w-auto" />
                      <Button type="button" size="sm" variant="outline" onClick={addSpecificDate}>Adicionar</Button>
                    </div>
                    {policy.apply_specific_dates.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {policy.apply_specific_dates.map(d => (
                          <Badge key={d} variant="secondary" className="gap-1 cursor-pointer" onClick={() => removeSpecificDate(d)}>
                            {d} ×
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Test mode */}
              <div className="space-y-4 rounded-lg border border-amber-500/20 bg-amber-500/5 p-4">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-semibold">Modo teste</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Ative a garantia apenas em dias específicos para testar o impacto antes de aplicar a todos.
                </p>
                <div className="flex items-center gap-3">
                  <Switch checked={policy.test_mode} onCheckedChange={v => setPolicy(p => ({ ...p, test_mode: v }))} />
                  <Label className="text-sm">{policy.test_mode ? "Modo teste ativo" : "Desativado"}</Label>
                </div>
                {policy.test_mode && (
                  <div className="flex gap-2">
                    {DAY_LABELS.map((label, i) => (
                      <Button
                        key={i}
                        type="button"
                        size="sm"
                        variant={policy.test_days.includes(i) ? "default" : "outline"}
                        onClick={() => toggleTestDay(i)}
                        className="h-8 w-10 p-0 text-xs"
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {/* Legal / CDC */}
              <div className="space-y-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4">
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-blue-600" />
                  <h3 className="text-sm font-semibold">Política de garantia (CDC)</h3>
                </div>
                <p className="text-xs text-muted-foreground">
                  Este texto será exibido ao cliente antes da confirmação. O aceite é registrado com IP, timestamp e versão.
                </p>
                <div className="space-y-2">
                  <Label>Texto da política (versão {policy.policy_version})</Label>
                  <Textarea
                    value={policy.policy_text}
                    onChange={e => setPolicy(p => ({ ...p, policy_text: e.target.value }))}
                    rows={4}
                  />
                </div>
                <div className="flex items-start gap-2 rounded-md bg-background p-3 text-xs">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>Ao alterar o texto, incremente a versão para manter o histórico de aceite dos clientes.</span>
                </div>
                <div className="flex items-center gap-3">
                  <Label className="text-sm">Versão</Label>
                  <Input
                    type="number"
                    value={policy.policy_version}
                    onChange={e => setPolicy(p => ({ ...p, policy_version: +e.target.value }))}
                    min={1}
                    className="h-8 w-20"
                  />
                </div>
              </div>
            </>
          )}

          <Button onClick={handleSave} disabled={saving} className="gap-2 w-full">
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar política de garantia"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default GuaranteeSettings;
