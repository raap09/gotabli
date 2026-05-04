import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useWaitlist, type WaitlistEntry, type WaitlistMatch, type WaitlistEnvironmentMatch } from "@/hooks/useWaitlist";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Users, Plus, Clock, ArrowRight, Sparkles, UserCheck, X, Phone,
  Mail, ChevronRight, Timer, AlertCircle, Armchair, BarChart3, QrCode, Printer,
  MessageSquare, Smartphone, Bell, CheckCircle2, AlertTriangle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { Link } from "react-router-dom";
import WaitlistMetrics from "@/components/WaitlistMetrics";

const WaitlistPage = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loadingRestaurant, setLoadingRestaurant] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const query = userRole === "superadmin"
        ? supabase.from("restaurants").select("*").limit(1).maybeSingle()
        : supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
      const { data } = await query;
      setRestaurant(data);
      setLoadingRestaurant(false);
    };
    fetch();
  }, [user, userRole]);

  if (loadingRestaurant) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center">
        <p className="text-muted-foreground">Restaurante não encontrado.</p>
        <Link to="/admin"><Button className="mt-4">Voltar</Button></Link>
      </div>
    );
  }

  return <WaitlistContent restaurant={restaurant} />;
};

// ────────────────────────────────────────────
// Main content
// ────────────────────────────────────────────

const WaitlistContent = ({ restaurant }: { restaurant: Tables<"restaurants"> }) => {
  const {
    entries, tables, environments, loading, operatingMode,
    waitingCount, calledCount,
    addToWaitlist, getSuggestions, getSuggestionsByEnvironment, logEnvironmentMatch,
    callEntry, seatEntry, cancelEntry, noShowEntry, refresh,
  } = useWaitlist({ restaurantId: restaurant.id });

  const [addOpen, setAddOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedEnvironmentId, setSelectedEnvironmentId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<WaitlistMatch[]>([]);
  const [envSuggestions, setEnvSuggestions] = useState<WaitlistEnvironmentMatch[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [priorityMode, setPriorityMode] = useState<string>((restaurant as any).waitlist_priority_mode ?? "balanced");
  const [savingMode, setSavingMode] = useState(false);

  const handlePriorityChange = async (value: string) => {
    setPriorityMode(value);
    setSavingMode(true);
    const { error } = await supabase
      .from("restaurants")
      .update({ waitlist_priority_mode: value } as any)
      .eq("id", restaurant.id);
    setSavingMode(false);
    if (error) {
      toast.error("Erro ao salvar modo de prioridade");
    } else {
      toast.success("Modo de prioridade atualizado");
    }
  };

  // Form state
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPeople, setFormPeople] = useState(2);
  const [formEnvId, setFormEnvId] = useState<string>("none");
  const [formNotes, setFormNotes] = useState("");

  const hasTables = tables.length > 0;
  const hasEnvironments = environments.length > 0;

  const waitingEntries = useMemo(() => entries.filter((e) => e.status === "waiting"), [entries]);
  const calledEntries = useMemo(() => entries.filter((e) => e.status === "called"), [entries]);

  const handleAdd = async () => {
    if (!formName.trim()) { toast.error("Nome é obrigatório"); return; }
    if (formPeople < 1) { toast.error("Número de pessoas inválido"); return; }

    await addToWaitlist({
      guest_name: formName.trim(),
      guest_phone: formPhone.trim(),
      guest_email: formEmail.trim(),
      people_count: formPeople,
      preferred_environment_id: formEnvId && formEnvId !== "none" ? formEnvId : null,
      notes: formNotes.trim(),
    });
    setAddOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormName(""); setFormPhone(""); setFormEmail("");
    setFormPeople(2); setFormEnvId("none"); setFormNotes("");
  };

  const handleTableSuggest = async (tableId: string) => {
    setSelectedTableId(tableId);
    setSelectedEnvironmentId(null);
    setEnvSuggestions([]);
    setLoadingSuggestions(true);
    setSuggestOpen(true);
    const results = await getSuggestions(tableId);
    setSuggestions(results);
    setLoadingSuggestions(false);
  };

  const handleCallSuggested = async (entryId: string) => {
    if (!selectedTableId) return;
    const ok = await callEntry(entryId, selectedTableId);
    if (ok) {
      const match = suggestions.find((s) => s.waitlist_entry_id === entryId);
      const rank = match ? suggestions.indexOf(match) + 1 : 1;
      supabase
        .from("waitlist_match_logs" as any)
        .insert({
          restaurant_id: restaurant.id,
          waitlist_entry_id: entryId,
          table_id: selectedTableId,
          environment_id: null,
          score: match?.score ?? 0,
          rank,
          reason: match?.match_reason ?? "",
          was_accepted: true,
          algorithm_used: priorityMode,
        } as any)
        .then(({ error }) => {
          if (error) console.error("Error logging table match:", error);
        });
    }
    setSuggestOpen(false);
  };

  const handleCallDirect = async (entryId: string) => {
    await callEntry(entryId);
  };

  const handleEnvironmentSuggest = async (environmentId: string) => {
    setSelectedEnvironmentId(environmentId);
    setSelectedTableId(null);
    setSuggestions([]);
    setLoadingSuggestions(true);
    setSuggestOpen(true);
    const results = await getSuggestionsByEnvironment(environmentId);
    setEnvSuggestions(results);
    setLoadingSuggestions(false);
  };

  const handleEnvironmentCall = async (s: WaitlistEnvironmentMatch, rank: number) => {
    if (!selectedEnvironmentId) return;
    await callEntry(s.waitlist_entry_id);
    await logEnvironmentMatch({
      entryId: s.waitlist_entry_id,
      environmentId: selectedEnvironmentId,
      score: s.score,
      rank,
      reason: s.match_reason,
      wasAccepted: true,
      algorithm: priorityMode,
    });
    setEnvSuggestions((prev) => prev.filter((e) => e.waitlist_entry_id !== s.waitlist_entry_id));
  };

  const handleEnvironmentIgnore = async (s: WaitlistEnvironmentMatch, rank: number) => {
    if (!selectedEnvironmentId) return;
    await logEnvironmentMatch({
      entryId: s.waitlist_entry_id,
      environmentId: selectedEnvironmentId,
      score: s.score,
      rank,
      reason: s.match_reason,
      wasAccepted: false,
      algorithm: priorityMode,
    });
    setEnvSuggestions((prev) => prev.filter((e) => e.waitlist_entry_id !== s.waitlist_entry_id));
  };

  const selectedTable = tables.find((t) => t.id === selectedTableId);
  const selectedEnvironment = environments.find((e) => e.id === selectedEnvironmentId);

  const getWaitTime = (joinedAt: string) => {
    const mins = Math.round((Date.now() - new Date(joinedAt).getTime()) / 60000);
    if (mins < 1) return "agora";
    if (mins < 60) return `${mins} min`;
    return `${Math.floor(mins / 60)}h ${mins % 60}min`;
  };

  const envName = (envId: string | null) =>
    environments.find((e) => e.id === envId)?.name ?? null;

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  return (
    <div className="container py-8 sm:py-12 max-w-5xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold sm:text-3xl flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-primary" />
            Fila Inteligente
          </h1>
          <p className="text-sm text-muted-foreground">{restaurant.name}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin">
            <Button variant="outline" size="sm">← Painel</Button>
          </Link>
           {(restaurant as any).slug && (
            <>
              <Link to={`/r/${(restaurant as any).slug}/fila`} target="_blank">
                <Button variant="outline" size="sm" className="gap-1.5">
                  <Users className="h-3.5 w-3.5" /> Link Público
                </Button>
              </Link>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setQrOpen(true)}>
                <QrCode className="h-3.5 w-3.5" /> QR Code
              </Button>
            </>
          )}
          <Button size="sm" className="gap-1.5" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> Adicionar
          </Button>
        </div>
      </div>

      {/* Priority mode selector */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Modo de prioridade:
        </div>
        <Select value={priorityMode} onValueChange={handlePriorityChange} disabled={savingMode}>
          <SelectTrigger className="w-[220px] h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="balanced">Equilibrado (padrão)</SelectItem>
            <SelectItem value="max_occupancy">Ocupação máxima</SelectItem>
            <SelectItem value="fifo">Ordem de chegada</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {priorityMode === "balanced" && "Combina compatibilidade + tempo de espera."}
          {priorityMode === "max_occupancy" && "Prioriza preencher a mesa ao máximo."}
          {priorityMode === "fifo" && "Prioriza quem espera há mais tempo."}
        </p>
      </div>

      <Tabs defaultValue="queue" className="space-y-6">
        <TabsList>
          <TabsTrigger value="queue" className="gap-1.5">
            <Users className="h-3.5 w-3.5" /> Fila
          </TabsTrigger>
          <TabsTrigger value="metrics" className="gap-1.5">
            <BarChart3 className="h-3.5 w-3.5" /> Métricas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="queue">
      {/* KPI */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-3xl font-bold text-primary">{waitingCount}</p>
              <p className="text-xs text-muted-foreground">Aguardando</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10">
              <Phone className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-3xl font-bold">{calledCount}</p>
              <p className="text-xs text-muted-foreground">Chamados</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10">
              <Armchair className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
      <p className="text-3xl font-bold">{hasTables ? tables.length : "∞"}</p>
              <p className="text-xs text-muted-foreground">{hasTables ? "Mesas disponíveis" : "Modo livre"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tables with suggestion buttons */}
      {operatingMode === "tables" && waitingCount > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Sugerir da Fila
            </CardTitle>
            <CardDescription>Selecione uma mesa disponível para receber sugestão inteligente</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {tables.map((table) => (
                <button
                  key={table.id}
                  onClick={() => handleTableSuggest(table.id)}
                  className="flex items-center justify-between rounded-lg border p-3 text-left hover:bg-accent/50 transition-colors group"
                >
                  <div>
                    <p className="font-semibold text-sm">Mesa {table.table_number}</p>
                    <p className="text-xs text-muted-foreground">
                      {(table as any).min_capacity ?? 1}–{table.capacity} pessoas
                      {table.environment_id && envName(table.environment_id) && (
                        <> · {envName(table.environment_id)}</>
                      )}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Environments with suggestion buttons (modo ambientes) */}
      {operatingMode === "environments" && waitingCount > 0 && (
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Sugerir da Fila por Ambiente
            </CardTitle>
            <CardDescription>Selecione um ambiente para receber sugestão inteligente da fila</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              {environments.map((env) => (
                <button
                  key={env.id}
                  onClick={() => handleEnvironmentSuggest(env.id)}
                  className="flex items-center justify-between rounded-lg border p-3 text-left hover:bg-accent/50 transition-colors group"
                >
                  <div>
                    <p className="font-semibold text-sm">{env.name}</p>
                    <p className="text-xs text-muted-foreground">
                      até {(env as any).max_capacity ?? 0} pessoas
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Waiting list */}
      <div className="space-y-6">
        {/* Called entries */}
        {calledEntries.length > 0 && (
          <Card className="border-amber-500/30 bg-amber-50/30 dark:bg-amber-950/10">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Phone className="h-4 w-4 text-amber-600" />
                Chamados ({calledEntries.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {calledEntries.map((entry) => (
                <WaitlistEntryCard
                  key={entry.id}
                  entry={entry}
                  tables={tables}
                  envName={envName}
                  getWaitTime={getWaitTime}
                  onSeat={() => seatEntry(entry.id)}
                  onNoShow={() => noShowEntry(entry.id)}
                  onCancel={() => cancelEntry(entry.id)}
                />
              ))}
            </CardContent>
          </Card>
        )}

        {/* Waiting entries */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Aguardando ({waitingEntries.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {waitingEntries.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Users className="mx-auto mb-3 h-10 w-10 opacity-30" />
                <p>Nenhum cliente na fila</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setAddOpen(true)}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {waitingEntries.map((entry) => (
                  <WaitlistEntryCard
                    key={entry.id}
                    entry={entry}
                    tables={tables}
                    envName={envName}
                    getWaitTime={getWaitTime}
                    onCancel={() => cancelEntry(entry.id)}
                    onCall={operatingMode !== "tables" ? () => handleCallDirect(entry.id) : undefined}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
        </TabsContent>

        <TabsContent value="metrics">
          <WaitlistMetrics restaurantId={restaurant.id} />
        </TabsContent>
      </Tabs>

      {/* Add to waitlist dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Adicionar à Fila</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Nome do cliente" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Telefone</Label>
                <Input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="(11) 99999-9999" />
              </div>
              <div>
                <Label>Pessoas *</Label>
                <Input type="number" min={1} max={20} value={formPeople} onChange={(e) => setFormPeople(Number(e.target.value))} />
              </div>
            </div>
            <div>
              <Label>Email</Label>
              <Input value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="email@exemplo.com" />
            </div>
            {environments.length > 0 && (
              <div>
                <Label>Ambiente preferido</Label>
                <Select value={formEnvId} onValueChange={setFormEnvId}>
                  <SelectTrigger><SelectValue placeholder="Qualquer" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Qualquer</SelectItem>
                    {environments.map((env) => (
                      <SelectItem key={env.id} value={env.id}>{env.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label>Observações</Label>
              <Textarea value={formNotes} onChange={(e) => setFormNotes(e.target.value)} placeholder="Ex: cadeirinha de bebê" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancelar</Button>
            <Button onClick={handleAdd}>Adicionar à Fila</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Suggestion dialog */}
      <Dialog open={suggestOpen} onOpenChange={setSuggestOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Sugestão Inteligente
            </DialogTitle>
          </DialogHeader>
          {selectedTable && (
            <div className="rounded-lg border bg-muted/30 p-3 mb-2">
              <p className="font-semibold">Mesa {selectedTable.table_number}</p>
              <p className="text-sm text-muted-foreground">
                Capacidade: {(selectedTable as any).min_capacity ?? 1}–{selectedTable.capacity} pessoas
                {selectedTable.environment_id && envName(selectedTable.environment_id) && (
                  <> · {envName(selectedTable.environment_id)}</>
                )}
              </p>
            </div>
          )}
          {selectedEnvironment && (
            <div className="rounded-lg border bg-muted/30 p-3 mb-2">
              <p className="font-semibold">{selectedEnvironment.name}</p>
              <p className="text-sm text-muted-foreground">
                Capacidade total: até {(selectedEnvironment as any).max_capacity ?? 0} pessoas
              </p>
            </div>
          )}
          {loadingSuggestions ? (
            <div className="py-8 text-center text-muted-foreground">Calculando melhor encaixe...</div>
          ) : selectedTableId && suggestions.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <AlertCircle className="mx-auto mb-2 h-8 w-8 opacity-30" />
              <p>Nenhum cliente da fila é compatível com esta mesa</p>
            </div>
          ) : selectedEnvironmentId && envSuggestions.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <AlertCircle className="mx-auto mb-2 h-8 w-8 opacity-30" />
              <p>Nenhum candidato disponível para este ambiente.</p>
            </div>
          ) : selectedTableId ? (
            <div className="space-y-2">
              {suggestions.map((s, i) => (
                <div
                  key={s.waitlist_entry_id}
                  className={`flex items-center justify-between rounded-lg border p-3 ${
                    i === 0 ? "border-primary/40 bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold truncate">{s.guest_name}</p>
                      {i === 0 && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">
                          Melhor encaixe
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {s.people_count} pessoa{s.people_count > 1 ? "s" : ""} · {s.wait_minutes} min de espera
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">{s.match_reason}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={i === 0 ? "default" : "outline"}
                    className="shrink-0 ml-3 gap-1"
                    onClick={() => handleCallSuggested(s.waitlist_entry_id)}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Chamar
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {envSuggestions.map((s, i) => (
                <div
                  key={s.waitlist_entry_id}
                  className={`flex items-center justify-between rounded-lg border p-3 ${
                    i === 0 ? "border-primary/40 bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-semibold truncate">{s.guest_name}</p>
                      {i === 0 && (
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">
                          Melhor encaixe
                        </Badge>
                      )}
                      {s.prefers_this_environment && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          Pediu este ambiente
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {s.people_count} pessoa{s.people_count > 1 ? "s" : ""} · {Math.round(s.wait_minutes)} min de espera
                    </p>
                    <p className="text-xs text-muted-foreground/70 mt-0.5">{s.match_reason}</p>
                  </div>
                  <div className="flex flex-col gap-1.5 shrink-0 ml-3">
                    <Button
                      size="sm"
                      variant={i === 0 ? "default" : "outline"}
                      className="gap-1"
                      onClick={() => handleEnvironmentCall(s, i + 1)}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Chamar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs"
                      onClick={() => handleEnvironmentIgnore(s, i + 1)}
                    >
                      Ignorar
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* QR Code dialog */}
      {restaurant.slug && (
        <Dialog open={qrOpen} onOpenChange={setQrOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-serif text-center">QR Code — Fila de Espera</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-6 py-4" id="qr-print-area">
              <div className="rounded-2xl border-2 border-primary/20 bg-white p-6">
                <QRCodeSVG
                  value={`${window.location.origin}/r/${restaurant.slug}/fila`}
                  size={220}
                  level="H"
                  includeMargin={false}
                />
              </div>
              <div className="text-center">
                <p className="font-serif text-lg font-bold">{restaurant.name}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Escaneie para entrar na fila de espera
                </p>
                <p className="text-xs text-muted-foreground/60 mt-1 font-mono">
                  {window.location.host}/r/{restaurant.slug}/fila
                </p>
              </div>
            </div>
            <DialogFooter className="flex-col gap-2 sm:flex-col">
              <Button
                className="w-full gap-2"
                onClick={() => {
                  const printContent = document.getElementById("qr-print-area");
                  if (!printContent) return;
                  const win = window.open("", "_blank");
                  if (!win) return;
                  win.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                      <title>QR Code - ${restaurant.name}</title>
                      <style>
                        body { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; font-family: system-ui, sans-serif; }
                        .container { text-align: center; padding: 40px; }
                        .qr-wrapper { border: 3px solid #e5e7eb; border-radius: 16px; padding: 32px; display: inline-block; margin-bottom: 24px; }
                        h1 { font-size: 24px; margin: 0 0 8px 0; }
                        p { color: #6b7280; margin: 4px 0; font-size: 14px; }
                        .url { font-family: monospace; font-size: 12px; color: #9ca3af; }
                        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
                      </style>
                    </head>
                    <body>
                      <div class="container">
                        ${printContent.innerHTML}
                      </div>
                    </body>
                    </html>
                  `);
                  win.document.close();
                  win.onload = () => { win.print(); };
                }}
              >
                <Printer className="h-4 w-4" /> Imprimir QR Code
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

// ────────────────────────────────────────────
// Entry card component
// ────────────────────────────────────────────

const WaitlistEntryCard = ({
  entry,
  tables,
  envName,
  getWaitTime,
  onSeat,
  onNoShow,
  onCancel,
  onCall,
}: {
  entry: WaitlistEntry;
  tables: any[];
  envName: (id: string | null) => string | null;
  getWaitTime: (joinedAt: string) => string;
  onSeat?: () => void;
  onNoShow?: () => void;
  onCancel?: () => void;
  onCall?: () => void;
}) => {
  const assignedTable = tables.find((t) => t.id === entry.assigned_table_id);
  const isCalled = entry.status === "called";

  return (
    <div className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
      isCalled ? "border-amber-500/30 bg-amber-50/20 dark:bg-amber-950/10" : ""
    }`}>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-semibold truncate">{entry.guest_name}</p>
          <Badge variant="secondary" className="text-[10px] shrink-0">
            {entry.people_count}p
          </Badge>
          {isCalled && assignedTable && (
            <Badge variant="outline" className="text-[10px] shrink-0">
              Mesa {assignedTable.table_number}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
          <Timer className="h-3 w-3" />
          <span>{getWaitTime(entry.joined_at)}</span>
          {entry.guest_phone && <><span>·</span><span>{entry.guest_phone}</span></>}
          {envName(entry.preferred_environment_id) && (
            <><span>·</span><span>{envName(entry.preferred_environment_id)}</span></>
          )}
        </div>
        {isCalled && <WaitlistCommBadges entryId={entry.id} />}
        {entry.notes && <p className="text-xs text-muted-foreground/60 mt-0.5 truncate">{entry.notes}</p>}
      </div>
      <div className="flex gap-1.5 shrink-0">
        {!isCalled && onCall && (
          <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={onCall}>
            <Phone className="h-3 w-3" /> Chamar
          </Button>
        )}
        {isCalled && onSeat && (
          <Button size="sm" className="gap-1 text-xs" onClick={onSeat}>
            <ArrowRight className="h-3 w-3" /> Acomodar
          </Button>
        )}
        {isCalled && onNoShow && (
          <Button size="sm" variant="outline" className="text-xs" onClick={onNoShow}>
            No-show
          </Button>
        )}
        {onCancel && (
          <Button size="sm" variant="ghost" className="text-xs text-destructive hover:text-destructive" onClick={onCancel}>
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};

// ────────────────────────────────────────────
// Communication badges for called entries
// ────────────────────────────────────────────

type CommLog = { channel: string; status: string; error_message: string | null };

const CHANNEL_META: Record<string, { icon: typeof Mail; label: string }> = {
  email: { icon: Mail, label: "Email" },
  whatsapp: { icon: MessageSquare, label: "WhatsApp" },
  sms: { icon: Smartphone, label: "SMS" },
  in_app: { icon: Bell, label: "App" },
};

const WaitlistCommBadges = ({ entryId }: { entryId: string }) => {
  const [logs, setLogs] = useState<CommLog[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any)
        .from("communication_logs")
        .select("channel,status,error_message")
        .eq("waitlist_entry_id", entryId)
        .eq("event_type", "waitlist_called")
        .order("created_at", { ascending: true });
      if (!cancelled && data) setLogs(data as CommLog[]);
    })();
    return () => { cancelled = true; };
  }, [entryId]);

  if (logs.length === 0) return null;

  // Keep last status per channel
  const byChannel = new Map<string, CommLog>();
  for (const l of logs) byChannel.set(l.channel, l);

  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-1">
      {Array.from(byChannel.values()).map((log) => {
        const meta = CHANNEL_META[log.channel];
        if (!meta) return null;
        const Icon = meta.icon;
        const ok = log.status === "sent";
        return (
          <Badge
            key={log.channel}
            variant="outline"
            className={`text-[10px] gap-1 ${
              ok
                ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
                : "border-destructive/40 text-destructive"
            }`}
            title={ok ? `${meta.label} enviado` : `${meta.label} falhou: ${log.error_message ?? "erro desconhecido"}`}
          >
            <Icon className="h-3 w-3" />
            {meta.label}
            {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
          </Badge>
        );
      })}
    </div>
  );
};

export default WaitlistPage;
