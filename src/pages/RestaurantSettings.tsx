import { useEffect, useState, useRef, FormEvent, useMemo } from "react";
import { trackEvent } from "@/lib/analytics";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Trash2, Save, Copy, Link2, Info, Mail, MessageSquare, Bell, Sparkles, Shield, User, Building2, LayoutGrid, BookOpen } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import ImageUpload from "@/components/ImageUpload";
import BriefingSettings from "@/components/BriefingSettings";
import ReservationQRCode from "@/components/admin/ReservationQRCode";
import type { Tables } from "@/integrations/supabase/types";

type NotificationChannel = {
  id: string;
  restaurant_id: string;
  event_type: string;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  reminder_hours: number;
  mode?: string;
};

type OperatingMode = "tables" | "environments" | "establishment";

const DAYS = [
  { key: "monday", label: "Segunda" },
  { key: "tuesday", label: "Terça" },
  { key: "wednesday", label: "Quarta" },
  { key: "thursday", label: "Quinta" },
  { key: "friday", label: "Sexta" },
  { key: "saturday", label: "Sábado" },
  { key: "sunday", label: "Domingo" },
];

const MODE_INFO: Record<OperatingMode, { label: string; description: string }> = {
  tables: { label: "Controle por mesas", description: "Cada reserva é associada a uma mesa. Overbooking impossível." },
  environments: { label: "Controle por ambientes", description: "Capacidade controlada por ambiente. Sem alocação individual de mesas." },
  establishment: { label: "Controle global", description: "Capacidade controlada pelo limite total do estabelecimento por horário." },
};

const AccountSettings = ({ userEmail }: { userEmail: string }) => {
  const [newEmail, setNewEmail] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  const handleEmailChange = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError("");
    const trimmed = newEmail.trim();
    if (!trimmed) return;
    if (trimmed === userEmail) {
      setEmailError("O novo email é igual ao email atual.");
      return;
    }
    setEmailLoading(true);
    const { error } = await supabase.auth.updateUser({ email: trimmed });
    setEmailLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success(`Link de confirmação enviado para ${trimmed}. A alteração só será efetivada após você clicar no link.`);
      setNewEmail("");
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.length < 8) {
      setPasswordError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("As senhas não coincidem.");
      return;
    }
    setPasswordLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPasswordLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Senha alterada com sucesso.");
      setNewPassword("");
      setConfirmPassword("");
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Alterar email</CardTitle>
          <CardDescription>Um link de confirmação será enviado para o novo endereço. O email atual permanece ativo até a confirmação.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailChange} className="space-y-4">
            <div className="space-y-2">
              <Label>Email atual</Label>
              <Input value={userEmail} disabled className="bg-muted" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-email">Novo email</Label>
              <Input id="new-email" type="email" required placeholder="novo@email.com" value={newEmail} onChange={(e) => { setNewEmail(e.target.value); setEmailError(""); }} />
              {emailError && <p className="text-sm text-destructive">{emailError}</p>}
            </div>
            <Button type="submit" disabled={emailLoading || !newEmail.trim()}>
              {emailLoading ? "Enviando..." : "Alterar email"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alterar senha</CardTitle>
          <CardDescription>A nova senha será aplicada imediatamente após a confirmação.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">Nova senha</Label>
              <Input id="new-password" type="password" required placeholder="Mínimo 8 caracteres" value={newPassword} onChange={(e) => { setNewPassword(e.target.value); setPasswordError(""); }} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirmar nova senha</Label>
              <Input id="confirm-password" type="password" required placeholder="Repita a nova senha" value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); setPasswordError(""); }} />
              {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
            </div>
            <Button type="submit" disabled={passwordLoading || !newPassword || !confirmPassword}>
              {passwordLoading ? "Salvando..." : "Alterar senha"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

const RestaurantSettings = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [tables, setTables] = useState<Tables<"tables">[]>([]);
  const [environments, setEnvironments] = useState<(Tables<"environments"> & { max_capacity?: number | null })[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<Tables<"blocked_slots">[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [channels, setChannels] = useState<NotificationChannel[]>([]);
  const [savingChannels, setSavingChannels] = useState(false);
  const [adminPhone, setAdminPhone] = useState("");
  const [activeTab, setActiveTab] = useState("general");
  type TopTab = "estabelecimento" | "capacidade" | "regras" | "comunicacao" | "conta";
  const HASH_TO_TOP: Record<string, TopTab> = {
    "#estabelecimento": "estabelecimento",
    "#capacidade": "capacidade",
    "#regras": "regras",
    "#comunicacao": "comunicacao",
    "#conta": "conta",
  };
  const [topTab, setTopTab] = useState<TopTab>(() => HASH_TO_TOP[hash] ?? "estabelecimento");

  // Sync top tab with URL hash (sidebar deep-links: #comunicacao, etc.)
  useEffect(() => {
    const next = HASH_TO_TOP[hash];
    if (next && next !== topTab) setTopTab(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash]);

  const handleTopTabChange = (next: TopTab) => {
    setTopTab(next);
    navigate(`/admin/settings#${next}`, { replace: true });
    if (next === "comunicacao") {
      setTimeout(() => document.getElementById("group-comunicacao")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }
  };

  // Local component: gates each existing TabsContent panel by the active top tab
  const Section = ({ value, group, children }: { value: string; group: TopTab; children: React.ReactNode }) => {
    if (topTab !== group) return null;
    return (
      <Tabs value={value}>
        <TabsContent value={value} forceMount>
          {children}
        </TabsContent>
      </Tabs>
    );
  };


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
    max_capacity_per_slot: null as number | null,
    auto_confirm_reservations: false,
    waitlist_priority_mode: "balanced" as string,
    waitlist_enabled: false,
    max_people_per_reservation: null as number | null,
    no_show_tolerance_minutes: 15,
    large_group_threshold: null as number | null,
  });
  const [days, setDays] = useState<Record<string, { enabled: boolean; open: string; close: string; open2: string; close2: string; hasPeriod2: boolean }>>(
    Object.fromEntries(DAYS.map((d) => [d.key, { enabled: false, open: "11:00", close: "23:00", open2: "19:00", close2: "23:00", hasPeriod2: false }]))
  );

  const [newTable, setNewTable] = useState({ table_number: "", capacity: 4, min_capacity: 1, environment_id: "" });
  const [newBlock, setNewBlock] = useState({ date: "", time_slot: "", end_time: "", reason: "", environment_id: "" });
  const [newEnv, setNewEnv] = useState({ name: "", description: "", max_capacity: "" });

  // Operating mode from establishment_config
  const [operatingMode, setOperatingMode] = useState<OperatingMode>("establishment");
  const [establishmentConfig, setEstablishmentConfig] = useState<Record<string, any> | null>(null);
  const [showModeConfirmDialog, setShowModeConfirmDialog] = useState(false);
  const [pendingMode, setPendingMode] = useState<OperatingMode | null>(null);
  const [futureReservationCount, setFutureReservationCount] = useState(0);
  const capacityInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!restaurant) return;
    supabase.from("establishment_config").select("config").eq("establishment_id", restaurant.id).maybeSingle()
      .then(({ data }) => {
        const cfg = (data?.config as Record<string, any>) ?? {};
        setEstablishmentConfig(cfg);
        const mode = cfg?.operating_mode;
        if (mode === "tables" || mode === "environments" || mode === "establishment") {
          setOperatingMode(mode);
        } else {
          setOperatingMode(tables.length > 0 ? "tables" : environments.length > 0 ? "environments" : "establishment");
        }
      });
  }, [restaurant, tables.length, environments.length]);

  const handleModeChange = async (newMode: OperatingMode) => {
    if (!restaurant || newMode === operatingMode) return;

    // Validation A — Prerequisites
    if (newMode === 'environments' && environments.length === 0) {
      toast.error('Cadastre pelo menos 1 ambiente antes de ativar o modo Ambientes.');
      return;
    }
    if (newMode === 'tables' && tables.length === 0) {
      toast.error('Cadastre pelo menos 1 mesa antes de ativar o modo Mesas.');
      return;
    }
    // No longer block — capacity can be set after switching to Global

    // Validation B — Future reservations
    const { count } = await supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('restaurant_id', restaurant.id)
      .gte('date', new Date().toISOString().split('T')[0])
      .in('status', ['confirmed', 'pending']);

    if (count && count > 0) {
      setFutureReservationCount(count);
      setPendingMode(newMode);
      setShowModeConfirmDialog(true);
    } else {
      await applyModeChange(newMode);
    }
  };

  const applyModeChange = async (newMode: OperatingMode) => {
    if (!restaurant) return;

    try {
      const newConfig = { ...(establishmentConfig || {}), operating_mode: newMode };

      const { error: configError } = establishmentConfig
        ? await supabase
            .from('establishment_config')
            .update({ config: newConfig } as any)
            .eq('establishment_id', restaurant.id)
        : await supabase
            .from('establishment_config')
            .insert({ establishment_id: restaurant.id, config: newConfig } as any);

      if (configError) throw configError;

      // Recalculate max_capacity_per_slot for environments/tables modes
      if (newMode === 'environments') {
        const totalCap = environments
          .filter(e => e.is_active)
          .reduce((sum, e) => sum + (e.max_capacity ?? 0), 0);
        const { error: capError } = await supabase
          .from('restaurants')
          .update({ max_capacity_per_slot: totalCap } as any)
          .eq('id', restaurant.id);
        if (capError) throw capError;
        setForm(f => ({ ...f, max_capacity_per_slot: totalCap }));
      } else if (newMode === 'tables') {
        const totalCap = tables
          .filter(t => t.is_available)
          .reduce((sum, t) => sum + t.capacity, 0);
        const { error: capError } = await supabase
          .from('restaurants')
          .update({ max_capacity_per_slot: totalCap } as any)
          .eq('id', restaurant.id);
        if (capError) throw capError;
        setForm(f => ({ ...f, max_capacity_per_slot: totalCap }));
      }

      setEstablishmentConfig(prev => ({ ...(prev ?? {}), operating_mode: newMode }));
      setOperatingMode(newMode);
      toast.success('Modo operacional atualizado com sucesso.');
    } catch {
      toast.error('Erro ao salvar o modo. Verifique sua conexão e tente novamente.');
    }
  };

  // Map numeric day keys from agent draft to named day keys
  const DRAFT_DAY_MAP: Record<string, string> = {
    "0": "sunday", "1": "monday", "2": "tuesday", "3": "wednesday",
    "4": "thursday", "5": "friday", "6": "saturday",
  };

  useEffect(() => {
    if (!user) return;
    trackEvent({ eventType: "settings_accessed", category: "navigation" });
    const fetchData = async () => {
      let r: Tables<"restaurants"> | null = null;
      if (userRole === "superadmin") {
        const { data } = await supabase.from("restaurants").select("*").limit(1).maybeSingle();
        r = data;
      } else {
        const { data } = await supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
        r = data;
      }

      if (!r) { setLoading(false); return; }

      setRestaurant(r);

      // Fetch in-progress onboarding draft to merge partial agent progress
      const { data: draftSession } = await supabase
        .from("onboarding_sessions")
        .select("config_draft")
        .eq("establishment_id", r.id)
        .eq("status", "in_progress")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const draft = (draftSession?.config_draft as Record<string, any>) || {};

      setForm({
        name: draft.name ?? r.name,
        description: draft.description ?? r.description,
        location: draft.location ?? r.location,
        phone: draft.phone ?? r.phone,
        slug: (r as any).slug || "",
        table_duration_minutes: draft.table_duration_minutes ?? r.table_duration_minutes,
        cancellation_hours: draft.cancellation_hours ?? r.cancellation_hours,
        environment_required: draft.environment_required ?? r.environment_required,
        images: r.images ?? [],
        max_capacity_per_slot: draft.max_capacity_per_slot ?? (r as any).max_capacity_per_slot ?? null,
        auto_confirm_reservations: draft.auto_confirm_reservations ?? (r as any).auto_confirm_reservations ?? false,
        waitlist_priority_mode: draft.waitlist_priority_mode ?? (r as any).waitlist_priority_mode ?? "balanced",
        waitlist_enabled: draft.waitlist_enabled ?? (r as any).waitlist_enabled ?? false,
        max_people_per_reservation: draft.max_people_per_reservation ?? (r as any).max_people_per_reservation ?? null,
        no_show_tolerance_minutes: draft.no_show_tolerance_minutes ?? r.no_show_tolerance_minutes ?? 15,
        large_group_threshold: (r as any).large_group_threshold ?? null,
      });

      // Build days state: merge agent draft operating_days (numeric keys) with restaurant data (named keys)
      const opDays = (r.operating_days ?? {}) as import("@/lib/operating-hours").OperatingDays;
      const draftOpDays = draft.operating_days as Record<string, any[] | null> | undefined;

      const daysState: Record<string, { enabled: boolean; open: string; close: string; open2: string; close2: string; hasPeriod2: boolean }> = {};
      for (const d of DAYS) {
        // Check if agent draft has this day (convert numeric to named)
        const numericKey = Object.entries(DRAFT_DAY_MAP).find(([, v]) => v === d.key)?.[0];
        const draftDay = draftOpDays && numericKey ? draftOpDays[numericKey] : undefined;

        if (draftDay !== undefined) {
          // Agent draft takes priority
          if (draftDay === null) {
            daysState[d.key] = { enabled: false, open: "11:00", close: "23:00", open2: "19:00", close2: "23:00", hasPeriod2: false };
          } else if (Array.isArray(draftDay) && draftDay.length > 0) {
            const p1 = draftDay[0];
            const p2 = draftDay.length > 1 ? draftDay[1] : null;
            daysState[d.key] = {
              enabled: true,
              open: p1.start || "11:00",
              close: p1.end || "23:00",
              open2: p2?.start || "19:00",
              close2: p2?.end || "23:00",
              hasPeriod2: !!p2,
            };
          } else {
            daysState[d.key] = { enabled: false, open: "11:00", close: "23:00", open2: "19:00", close2: "23:00", hasPeriod2: false };
          }
        } else if (opDays[d.key]) {
          daysState[d.key] = {
            enabled: true,
            open: opDays[d.key].open,
            close: opDays[d.key].close,
            open2: opDays[d.key].open2 ?? "19:00",
            close2: opDays[d.key].close2 ?? "23:00",
            hasPeriod2: !!(opDays[d.key].open2 && opDays[d.key].close2),
          };
        } else {
          daysState[d.key] = { enabled: false, open: "11:00", close: "23:00", open2: "19:00", close2: "23:00", hasPeriod2: false };
        }
      }
      setDays(daysState);

      const [{ data: tbl }, { data: env }, { data: blk }, { data: chn }, { data: addonsData }] = await Promise.all([
        supabase.from("tables").select("*").eq("restaurant_id", r.id).order("table_number"),
        supabase.from("environments").select("*").eq("restaurant_id", r.id).order("name"),
        supabase.from("blocked_slots").select("*").eq("restaurant_id", r.id).order("date"),
        supabase.from("notification_channels").select("*").eq("restaurant_id", r.id) as any,
        supabase.from("restaurant_addons").select("*, addon_definitions(slug)").eq("restaurant_id", r.id) as any,
      ]);
      setTables(tbl ?? []);
      setEnvironments(env ?? []);
      setBlockedSlots(blk ?? []);
      setChannels((chn ?? []) as NotificationChannel[]);
      void addonsData;

      // Load admin phone from profile
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("phone")
          .eq("id", user.id)
          .maybeSingle();
        setAdminPhone(profile?.phone ?? "");
      }

      setLoading(false);
    };
    fetchData();
  }, [user, userRole]);

  const handleSaveSettings = async () => {
    if (!restaurant) return;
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
      toast.error("Selecione pelo menos um dia de reservas"); return;
    }

    const slugValue = form.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!slugValue) { toast.error("O slug não pode ficar vazio"); return; }

    // Validate max_capacity_per_slot reduction in establishment mode
    if (operatingMode === 'establishment' && form.max_capacity_per_slot !== null) {
      const { data: peak } = await supabase
        .from('reservations')
        .select('date, time_slot, people_count')
        .eq('restaurant_id', restaurant.id)
        .gte('date', new Date().toISOString().split('T')[0])
        .in('status', ['confirmed', 'pending', 'checked_in']);

      const slotTotals = (peak ?? []).reduce((acc, r) => {
        const key = `${r.date}|${r.time_slot}`;
        acc[key] = (acc[key] ?? 0) + r.people_count;
        return acc;
      }, {} as Record<string, number>);

      const maxOccupied = Math.max(0, ...Object.values(slotTotals));

      if (form.max_capacity_per_slot < maxOccupied) {
        toast.error(
          `Você tem reservas futuras com até ${maxOccupied} pessoas em um único horário. A capacidade mínima permitida é ${maxOccupied}.`
        );
        return;
      }
    }

    setSaving(true);
    const { error } = await (supabase.from("restaurants").update({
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
      max_capacity_per_slot: form.max_capacity_per_slot,
      auto_confirm_reservations: form.auto_confirm_reservations,
      waitlist_priority_mode: form.waitlist_priority_mode,
      waitlist_enabled: form.waitlist_enabled,
      max_people_per_reservation: form.max_people_per_reservation,
      no_show_tolerance_minutes: form.no_show_tolerance_minutes,
      large_group_threshold: form.large_group_threshold,
    } as any).eq("id", restaurant.id) as any);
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
  };

  const handleAddTable = async () => {
    if (!restaurant || !newTable.table_number.trim()) return;
    if (!newTable.capacity || newTable.capacity <= 0) {
      toast.error('Informe a capacidade da mesa antes de salvar.');
      return;
    }
    const { data, error } = await supabase.from("tables").insert({
      restaurant_id: restaurant.id,
      table_number: newTable.table_number.trim(),
      capacity: newTable.capacity,
      min_capacity: newTable.min_capacity,
      environment_id: newTable.environment_id || null,
    } as any).select().single();
    if (error) {
      toast.error("Erro ao adicionar mesa");
    } else {
      toast.success("Mesa adicionada");
      setTables((prev) => [...prev, data]);
      setNewTable({ table_number: "", capacity: 4, min_capacity: 1, environment_id: "" });
    }
  };

  const handleDeleteTable = async (id: string) => {
    const { error } = await supabase.from("tables").delete().eq("id", id);
    if (error) toast.error("Erro ao remover mesa");
    else { toast.success("Mesa removida"); setTables((prev) => prev.filter((t) => t.id !== id)); }
  };

  const handleAddEnvironment = async () => {
    if (!restaurant || !newEnv.name.trim()) return;
    const parsedCapacity = newEnv.max_capacity ? parseInt(newEnv.max_capacity) : null;
    if (!parsedCapacity || parsedCapacity <= 0) {
      toast.error('Informe a capacidade do ambiente antes de salvar.');
      return;
    }
    const { data, error } = await supabase.from("environments").insert({
      restaurant_id: restaurant.id,
      name: newEnv.name.trim(),
      description: newEnv.description.trim() || null,
      max_capacity: parsedCapacity,
    } as any).select().single();
    if (error) {
      toast.error("Erro ao adicionar ambiente");
    } else {
      toast.success("Ambiente adicionado");
      setEnvironments((prev) => [...prev, data]);
      setNewEnv({ name: "", description: "", max_capacity: "" });
    }
  };

  const handleUpdateEnvCapacity = async (envId: string, capacity: string) => {
    const val = capacity ? parseInt(capacity) : null;
    if (val !== null && val <= 0) {
      toast.error('A capacidade deve ser maior que zero.');
      return;
    }
    if (val === null) {
      toast.error('Informe a capacidade do ambiente.');
      return;
    }
    const { error } = await (supabase.from("environments").update({ max_capacity: val } as any).eq("id", envId) as any);
    if (error) toast.error("Erro ao atualizar capacidade");
    else {
      setEnvironments((prev) => prev.map((e) => e.id === envId ? { ...e, max_capacity: val } : e));
      toast.success("Capacidade atualizada");
    }
  };

  const handleToggleEnv = async (envId: string, active: boolean) => {
    const { error } = await supabase.from("environments").update({ is_active: active }).eq("id", envId);
    if (error) toast.error("Erro ao atualizar ambiente");
    else setEnvironments((prev) => prev.map((e) => e.id === envId ? { ...e, is_active: active } : e));
  };

  /** Update buyout / minimum-people / message fields on an environment */
  const handleUpdateEnvField = async (envId: string, patch: Record<string, unknown>) => {
    setEnvironments((prev) => prev.map((e) => e.id === envId ? { ...e, ...patch } as any : e));
    const { error } = await (supabase.from("environments").update(patch as any).eq("id", envId) as any);
    if (error) toast.error("Erro ao atualizar ambiente");
  };

  const handleDeleteEnvironment = async (id: string) => {
    // Check for future reservations
    const { count } = await supabase
      .from('reservations')
      .select('id', { count: 'exact', head: true })
      .eq('preferred_environment_id', id)
      .gte('date', new Date().toISOString().split('T')[0])
      .in('status', ['confirmed', 'pending']);

    if (count && count > 0) {
      toast.error(
        `Este ambiente tem ${count} reserva(s) futura(s). Cancele ou reatribua as reservas antes de removê-lo.`
      );
      return;
    }

    const { error } = await supabase.from("environments").delete().eq("id", id);
    if (error) toast.error("Erro ao remover ambiente");
    else { toast.success("Ambiente removido"); setEnvironments((prev) => prev.filter((e) => e.id !== id)); }
  };

  const handleAddBlock = async () => {
    if (!restaurant || !newBlock.date) return;
    const { data, error } = await supabase.from("blocked_slots").insert({
      restaurant_id: restaurant.id,
      date: newBlock.date,
      time_slot: newBlock.time_slot || null,
      end_time: newBlock.end_time || null,
      reason: newBlock.reason.trim() || null,
      environment_id: newBlock.environment_id || null,
    }).select().single();
    if (error) toast.error("Erro ao criar bloqueio");
    else { toast.success("Bloqueio criado"); setBlockedSlots((prev) => [...prev, data]); setNewBlock({ date: "", time_slot: "", end_time: "", reason: "", environment_id: "" }); }
  };

  const handleDeleteBlock = async (id: string) => {
    const { error } = await supabase.from("blocked_slots").delete().eq("id", id);
    if (error) toast.error("Erro ao remover bloqueio");
    else { toast.success("Bloqueio removido"); setBlockedSlots((prev) => prev.filter((b) => b.id !== id)); }
  };

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Nenhum restaurante encontrado.</div>;
  }

  const modeInfo = MODE_INFO[operatingMode];

  return (
    <div className="container max-w-3xl py-8">
      <div className="mb-4">
        <h1 className="font-semibold" style={{ fontSize: 20, color: "#1C1C1C" }}>Configurações</h1>
        <p className="text-[13px] text-muted-foreground">{restaurant.name}</p>
      </div>

      {/* Sticky horizontal tab bar */}
      <div
        className="sticky z-20 -mx-4 mb-6 flex gap-1 overflow-x-auto bg-white px-4"
        style={{ top: 56, borderBottom: "0.5px solid rgba(0,0,0,0.08)" }}
      >
        {([
          { id: "estabelecimento", label: "Estabelecimento" },
          { id: "capacidade", label: "Capacidade" },
          { id: "regras", label: "Regras" },
          { id: "comunicacao", label: "Comunicação" },
          { id: "conta", label: "Conta" },
        ] as { id: TopTab; label: string }[]).map((t) => {
          const active = topTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              id={t.id === "comunicacao" ? "group-comunicacao" : undefined}
              onClick={() => handleTopTabChange(t.id)}
              className="whitespace-nowrap text-[13px] transition-colors"
              style={{
                padding: "10px 16px",
                color: active ? "#D84315" : "hsl(var(--muted-foreground))",
                borderBottom: active ? "2px solid #D84315" : "2px solid transparent",
                fontWeight: active ? 500 : 400,
                transitionProperty: "border-color, color",
                transitionDuration: "120ms",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Mode selector */}
      <Card className="mb-6 border-primary/20 bg-primary/5">
        <CardContent className="flex items-start gap-3 p-4">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="flex-1 space-y-2">
            <p className="text-sm font-semibold">Modo de controle de capacidade</p>
            <Select value={operatingMode} onValueChange={(val) => handleModeChange(val as OperatingMode)}>
              <SelectTrigger className="w-full max-w-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="establishment">Global — capacidade total do restaurante</SelectItem>
                <SelectItem value="environments">Ambientes — capacidade por ambiente</SelectItem>
                <SelectItem value="tables">Mesas — capacidade por mesa individual</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{modeInfo.description}</p>
          </div>
        </CardContent>
      </Card>

      {/* Mode change confirmation dialog */}
      <AlertDialog open={showModeConfirmDialog} onOpenChange={setShowModeConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trocar o modo operacional?</AlertDialogTitle>
            <AlertDialogDescription>
              Você tem {futureReservationCount} reserva(s) futura(s). Reservas existentes não serão canceladas, mas a lógica de validação de capacidade para novas reservas mudará imediatamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setShowModeConfirmDialog(false); setPendingMode(null); }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setShowModeConfirmDialog(false); if (pendingMode) { applyModeChange(pendingMode); setPendingMode(null); } }}>Confirmar troca</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div>
        {/* General */}
        <Section value="general" group="estabelecimento">
          <Card>
            <CardHeader>
              <CardTitle>Informações gerais</CardTitle>
              <CardDescription>Dados básicos do restaurante</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {form.slug && (
                <div className="space-y-4 rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <div className="space-y-2">
                    <Label>Link Público de Acesso</Label>
                    <div className="flex items-center gap-3">
                      <Link2 className="h-4 w-4 shrink-0 text-primary" />
                      <code className="flex-1 truncate text-xs text-primary">{window.location.origin}/r/{form.slug}</code>
                      <Button type="button" size="sm" variant="ghost" className="h-7 gap-1 px-2" onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/r/${form.slug}`); toast.success("Link copiado!"); }}>
                        <Copy className="h-3 w-3" />Copiar
                      </Button>
                    </div>
                  </div>
                  <ReservationQRCode slug={form.slug} restaurantName={form.name || restaurant.name} />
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
                  <Input value={form.slug} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") }))} placeholder="meu-restaurante" className="font-mono text-sm" />
                </div>
                <p className="text-xs text-muted-foreground">Apenas letras minúsculas, números e hífens.</p>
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

              {/* Waitlist enabled */}
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Fila de espera</Label>
                  <p className="text-xs text-muted-foreground">
                    {form.waitlist_enabled
                      ? "Clientes podem entrar na fila de espera pela página pública."
                      : "Fila de espera desativada para clientes."}
                  </p>
                </div>
                <Switch
                  checked={form.waitlist_enabled}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, waitlist_enabled: v }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Fotos do restaurante</Label>
                <ImageUpload images={form.images} onChange={(imgs) => setForm((f) => ({ ...f, images: imgs }))} folder={restaurant?.id ?? "tmp"} maxImages={5} />
              </div>
              <Button onClick={handleSaveSettings} disabled={saving} className="gap-2">
                <Save className="h-4 w-4" />{saving ? "Salvando..." : "Salvar configurações"}
              </Button>
            </CardContent>
          </Card>
        </Section>

        {/* Reservations */}
        <Section value="reservations" group="regras">
          <Card>
            <CardHeader>
              <CardTitle>Configurações de reservas</CardTitle>
              <CardDescription>Controle o comportamento das reservas do seu restaurante</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Auto-confirm reservations */}
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">Confirmação automática de reservas</Label>
                  <p className="text-xs text-muted-foreground">
                    {form.auto_confirm_reservations
                      ? "Reservas serão confirmadas automaticamente."
                      : "Reservas entram como pendentes e precisam de aprovação manual."}
                  </p>
                </div>
                <Switch
                  checked={form.auto_confirm_reservations}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, auto_confirm_reservations: v }))}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Duração da reserva (min)</Label>
                  <Input type="number" value={form.table_duration_minutes} onChange={(e) => setForm((f) => ({ ...f, table_duration_minutes: +e.target.value }))} min={30} />
                </div>
                <div className="space-y-2">
                  <Label>Cancelamento (horas antes)</Label>
                  <Input type="number" value={form.cancellation_hours} onChange={(e) => setForm((f) => ({ ...f, cancellation_hours: +e.target.value }))} min={0} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Tolerância para no-show (min)</Label>
                  <Input type="number" value={form.no_show_tolerance_minutes} onChange={(e) => setForm((f) => ({ ...f, no_show_tolerance_minutes: +e.target.value }))} min={0} />
                  <p className="text-xs text-muted-foreground">Tempo de atraso permitido antes de marcar como no-show.</p>
                </div>
                <div className="space-y-2">
                  <Label>Máximo de pessoas por reserva</Label>
                  <Input
                    type="number"
                    value={form.max_people_per_reservation ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, max_people_per_reservation: e.target.value ? parseInt(e.target.value) : null }))}
                    placeholder="Sem limite"
                    min={1}
                  />
                  <p className="text-xs text-muted-foreground">
                    Limite máximo de pessoas que podem ser incluídas em uma única reserva. Deixe vazio para sem limite.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Capacidade máxima por horário</Label>
                <Input
                  ref={capacityInputRef}
                  type="number"
                  value={form.max_capacity_per_slot ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, max_capacity_per_slot: e.target.value ? parseInt(e.target.value) : null }))}
                  placeholder="Sem limite"
                  min={1}
                  disabled={false}
                />
                {operatingMode !== 'establishment' ? (
                  <p className="text-sm text-muted-foreground">
                    Calculado automaticamente a partir dos{' '}
                    {operatingMode === 'environments' ? 'ambientes' : 'mesas'} cadastrados.
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Capacidade total do restaurante por horário no modo global. Deixe vazio para sem limite.
                  </p>
                )}
              </div>

              {/* Large group threshold */}
              <div className="space-y-2">
                <Label>Grupos acima de X pessoas exigem aprovação manual</Label>
                <Input
                  type="number"
                  value={form.large_group_threshold ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, large_group_threshold: e.target.value ? parseInt(e.target.value) : null }))}
                  placeholder="Desativado"
                  min={1}
                />
                <p className="text-xs text-muted-foreground">
                  Reservas com número de pessoas acima desse limite sempre ficam pendentes, independente da configuração de confirmação automática. Deixe vazio para desativar.
                </p>
              </div>

              <Button onClick={handleSaveSettings} disabled={saving} className="gap-2">
                <Save className="h-4 w-4" />{saving ? "Salvando..." : "Salvar configurações de reservas"}
              </Button>
            </CardContent>
          </Card>
        </Section>

        {/* Hours */}
        <Section value="hours" group="estabelecimento">
          <Card>
            <CardHeader>
              <CardTitle>Dias e horários de reservas</CardTitle>
              <CardDescription>Alterações afetam apenas reservas futuras</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {DAYS.map((d) => (
                <div key={d.key} className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <Switch checked={days[d.key].enabled} onCheckedChange={(v) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], enabled: v } }))} />
                    <span className="w-20 text-sm font-medium">{d.label}</span>
                    {days[d.key].enabled && (
                      <div className="flex items-center gap-2 text-sm">
                        <Input type="time" value={days[d.key].open} onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], open: e.target.value } }))} className="w-28" />
                        <span className="text-muted-foreground">até</span>
                        <Input type="time" value={days[d.key].close} onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], close: e.target.value } }))} className="w-28" />
                      </div>
                    )}
                  </div>
                  {days[d.key].enabled && (
                    <div className="ml-[calc(2.25rem+0.75rem)] space-y-2">
                      {days[d.key].hasPeriod2 ? (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-xs text-muted-foreground w-16">2º período</span>
                          <Input type="time" value={days[d.key].open2} onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], open2: e.target.value } }))} className="w-28" />
                          <span className="text-muted-foreground">até</span>
                          <Input type="time" value={days[d.key].close2} onChange={(e) => setDays((prev) => ({ ...prev, [d.key]: { ...prev[d.key], close2: e.target.value } }))} className="w-28" />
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
              <Button onClick={handleSaveSettings} disabled={saving} className="mt-4 gap-2">
                <Save className="h-4 w-4" />{saving ? "Salvando..." : "Salvar horários"}
              </Button>
            </CardContent>
          </Card>
        </Section>

        {/* Environments */}
        <Section value="environments" group="capacidade">
          <Card>
            <CardHeader>
              <CardTitle>Ambientes</CardTitle>
              <CardDescription>
                Gerencie os ambientes do restaurante. {operatingMode === "environments" && "No modo atual, a capacidade máxima de cada ambiente controla a disponibilidade."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Single environment warning */}
              {environments.length === 1 && operatingMode === 'environments' && (
                <div className="rounded-md border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                  Você tem apenas 1 ambiente configurado. Isso é equivalente ao modo global.
                  Considere usar o modo global para simplificar a configuração.
                </div>
              )}
              {/* Exigir escolha de ambiente */}
              {environments.length > 0 && (
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <Label className="text-sm font-medium">Exigir escolha de ambiente na reserva</Label>
                    <p className="text-xs text-muted-foreground">
                      {form.environment_required
                        ? "O cliente é obrigado a escolher um ambiente ao reservar."
                        : "O cliente pode reservar sem escolher um ambiente."}
                    </p>
                  </div>
                  <Switch
                    checked={form.environment_required}
                    onCheckedChange={(v) => setForm((f) => ({ ...f, environment_required: v }))}
                  />
                </div>
              )}

              {environments.length > 0 ? (
                <div className="space-y-2">
                  {environments.map((env) => (
                    <div key={env.id} className="rounded-lg border p-3 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1">
                        <Switch checked={env.is_active} onCheckedChange={(v) => handleToggleEnv(env.id, v)} />
                        <div className="flex-1">
                          <span className="font-medium">{env.name}</span>
                          {env.description && <span className="ml-2 text-xs text-muted-foreground">{env.description}</span>}
                          {(env as any).max_capacity === 1 && (
                            <p className="text-xs text-destructive mt-0.5">⚠ Capacidade não configurada — informe a capacidade real deste ambiente.</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Label className="text-xs whitespace-nowrap">Capacidade</Label>
                          <Input
                            type="number"
                            className="w-20"
                            value={(env as any).max_capacity ?? ""}
                            onChange={(e) => handleUpdateEnvCapacity(env.id, e.target.value)}
                            placeholder="∞"
                            min={1}
                          />
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteEnvironment(env.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                      </div>

                      {operatingMode === "environments" && (
                        <div className="space-y-3 border-t pt-3">
                          <div className="flex flex-wrap items-center gap-4">
                            <div className="flex items-center gap-2">
                              <Label className="text-xs whitespace-nowrap">Mínimo de pessoas</Label>
                              <Input
                                type="number"
                                className="w-20"
                                min={1}
                                placeholder="—"
                                defaultValue={(env as any).min_people ?? ""}
                                onBlur={(e) => {
                                  const raw = e.target.value.trim();
                                  const val = raw ? Math.max(1, parseInt(raw)) : null;
                                  if (val !== ((env as any).min_people ?? null)) handleUpdateEnvField(env.id, { min_people: val });
                                }}
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <Switch
                                checked={!!(env as any).is_exclusive}
                                onCheckedChange={(v) => handleUpdateEnvField(env.id, { is_exclusive: v })}
                              />
                              <Label className="text-xs">Reserva exclusiva (ambiente inteiro)</Label>
                            </div>
                            {(env as any).is_exclusive && (
                              <>
                                <div className="flex items-center gap-2">
                                  <Switch
                                    checked={!!(env as any).exclusive_blocks_full_shift}
                                    onCheckedChange={(v) => handleUpdateEnvField(env.id, { exclusive_blocks_full_shift: v })}
                                  />
                                  <Label className="text-xs">Bloquear turno inteiro</Label>
                                </div>
                                {!(env as any).exclusive_blocks_full_shift && (
                                  <div className="flex items-center gap-2">
                                    <Label className="text-xs whitespace-nowrap">Duração do bloqueio (min)</Label>
                                    <Input
                                      type="number"
                                      className="w-24"
                                      min={30}
                                      step={30}
                                      placeholder="padrão"
                                      defaultValue={(env as any).exclusive_block_duration_minutes ?? ""}
                                      onBlur={(e) => {
                                        const raw = e.target.value.trim();
                                        const val = raw ? Math.max(30, parseInt(raw)) : null;
                                        if (val !== ((env as any).exclusive_block_duration_minutes ?? null)) {
                                          handleUpdateEnvField(env.id, { exclusive_block_duration_minutes: val });
                                        }
                                      }}
                                    />
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Mensagem exibida ao cliente</Label>
                            <Textarea
                              rows={2}
                              maxLength={280}
                              placeholder="Ex: Este ambiente é reservado com exclusividade para o seu grupo."
                              defaultValue={(env as any).booking_message ?? ""}
                              onBlur={(e) => {
                                const val = e.target.value.trim() || null;
                                if (val !== ((env as any).booking_message ?? null)) handleUpdateEnvField(env.id, { booking_message: val });
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhum ambiente cadastrado.</p>
              )}

              <div className="flex items-end gap-3 rounded-lg border border-dashed p-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Nome *</Label>
                  <Input value={newEnv.name} onChange={(e) => setNewEnv((f) => ({ ...f, name: e.target.value }))} placeholder="Ex: Terraço, Salão interno" maxLength={50} />
                </div>
                <div className="w-24 space-y-1">
                  <Label className="text-xs">Capacidade</Label>
                  <Input type="number" value={newEnv.max_capacity} onChange={(e) => setNewEnv((f) => ({ ...f, max_capacity: e.target.value }))} placeholder="∞" min={1} />
                </div>
                <Button size="icon" onClick={handleAddEnvironment} disabled={!newEnv.name.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </Section>

        {/* Tables */}
        <Section value="tables" group="capacidade">
          <Card>
            <CardHeader>
              <CardTitle>Mesas</CardTitle>
              <CardDescription>Gerencie as mesas do restaurante. {environments.length > 0 && "Associe cada mesa a um ambiente."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {tables.length > 0 ? (
                <div className="space-y-2">
                  {tables.map((t) => {
                    const envName = t.environment_id ? environments.find((e) => e.id === t.environment_id)?.name : null;
                     return (
                      <div key={t.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div className="flex items-center gap-3 flex-1 flex-wrap">
                          <span className="font-medium">Mesa {t.table_number}</span>
                          <span className="text-sm text-muted-foreground">
                            {(t as any).min_capacity ?? 1}–{t.capacity} lugares
                          </span>
                          {envName && <Badge variant="secondary" className="text-xs">{envName}</Badge>}
                          <div className="flex items-center gap-1.5 ml-auto mr-2">
                            <Label className="text-xs text-muted-foreground whitespace-nowrap">Mín</Label>
                            <Input
                              type="number"
                              className="w-16 h-8 text-xs"
                              value={(t as any).min_capacity ?? 1}
                              min={1}
                              max={t.capacity}
                              onChange={async (e) => {
                                const val = Math.max(1, Math.min(t.capacity, +e.target.value));
                                await supabase.from("tables").update({ min_capacity: val } as any).eq("id", t.id);
                                setTables((prev) => prev.map((tb) => tb.id === t.id ? { ...tb, min_capacity: val } as any : tb));
                              }}
                            />
                          </div>
                        </div>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteTable(t.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Nenhuma mesa cadastrada.</p>
              )}

              <div className="flex items-end gap-3 rounded-lg border border-dashed p-3">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">Número/Nome</Label>
                  <Input value={newTable.table_number} onChange={(e) => setNewTable((f) => ({ ...f, table_number: e.target.value }))} placeholder="Ex: 01, A1..." maxLength={20} />
                </div>
                <div className="w-20 space-y-1">
                  <Label className="text-xs">Mín</Label>
                  <Input type="number" value={newTable.min_capacity} onChange={(e) => setNewTable((f) => ({ ...f, min_capacity: Math.max(1, +e.target.value) }))} min={1} />
                </div>
                <div className="w-20 space-y-1">
                  <Label className="text-xs">Máx</Label>
                  <Input type="number" value={newTable.capacity} onChange={(e) => setNewTable((f) => ({ ...f, capacity: Math.max(1, +e.target.value) }))} min={1} />
                </div>
                {environments.length > 0 && (
                  <div className="w-32 space-y-1">
                    <Label className="text-xs">Ambiente</Label>
                    <select
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      value={newTable.environment_id}
                      onChange={(e) => setNewTable((f) => ({ ...f, environment_id: e.target.value }))}
                    >
                      <option value="">Nenhum</option>
                      {environments.map((env) => (
                        <option key={env.id} value={env.id}>{env.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <Button size="icon" onClick={handleAddTable} disabled={!newTable.table_number.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </Section>

        {/* Blocked slots */}
        <Section value="blocks" group="regras">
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
                        <span className="ml-2 text-xs rounded-full border px-2 py-0.5 text-muted-foreground">
                          {(b as any).environment_id
                            ? (environments.find((e) => e.id === (b as any).environment_id)?.name ?? "Ambiente")
                            : "Restaurante inteiro"}
                        </span>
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

              <div className="space-y-3 rounded-lg border border-dashed p-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Data *</Label>
                    <Input type="date" value={newBlock.date} onChange={(e) => setNewBlock((f) => ({ ...f, date: e.target.value }))} min={new Date().toISOString().split("T")[0]} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Hora início</Label>
                    <Input type="time" value={newBlock.time_slot} onChange={(e) => setNewBlock((f) => ({ ...f, time_slot: e.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Hora fim</Label>
                    <Input type="time" value={newBlock.end_time} onChange={(e) => setNewBlock((f) => ({ ...f, end_time: e.target.value }))} />
                  </div>
                </div>
                {operatingMode !== "establishment" && environments.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs">Aplicar a</Label>
                    <select
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                      value={newBlock.environment_id}
                      onChange={(e) => setNewBlock((f) => ({ ...f, environment_id: e.target.value }))}
                    >
                      <option value="">Todo o restaurante</option>
                      {environments.map((env) => (
                        <option key={env.id} value={env.id}>{env.name}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex gap-3">
                  <Input value={newBlock.reason} onChange={(e) => setNewBlock((f) => ({ ...f, reason: e.target.value }))} placeholder="Motivo (opcional)" className="flex-1" maxLength={100} />
                  <Button onClick={handleAddBlock} disabled={!newBlock.date} className="gap-1"><Plus className="h-4 w-4" />Bloquear</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </Section>

        {/* Communication channels */}
        <Section value="communication" group="comunicacao">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Bell className="h-5 w-5" />Canais de comunicação</CardTitle>
              <CardDescription>Configure como e quando notificar seus clientes e você mesmo por Email e WhatsApp para cada tipo de evento.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Admin personal phone */}
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
                <Label htmlFor="admin-phone" className="font-medium flex items-center gap-2">
                  📱 Telefone pessoal para notificações
                </Label>
                <Input
                  id="admin-phone"
                  type="tel"
                  placeholder="(11) 99999-9999"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  className="max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Este número será usado <strong>prioritariamente</strong> para envio de notificações WhatsApp ao admin.
                  Se não preenchido, o sistema usará o telefone cadastrado do restaurante (<strong>{form.phone || "não definido"}</strong>) como fallback.
                </p>
              </div>

              {/* Admin notification section */}
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notificações para o admin</p>

              {(["new_reservation_admin", "cancellation_admin"] as const).map((eventType) => {
                const config = channels.find((c) => c.event_type === eventType);
                const adminLabels: Record<string, { title: string; icon: React.ReactNode; desc: string }> = {
                  new_reservation_admin: { title: "Nova reserva", icon: <span className="text-primary">📅</span>, desc: "Receba uma notificação quando uma nova reserva for criada." },
                  cancellation_admin: { title: "Reserva cancelada", icon: <span className="text-red-600">❌</span>, desc: "Receba uma notificação quando uma reserva for cancelada." },
                };
                const { title, icon, desc } = adminLabels[eventType];

                const toggleChannel = (channel: "email_enabled" | "whatsapp_enabled", v: boolean) => {
                  const existing = channels.find((c) => c.event_type === eventType);
                  if (existing) {
                    setChannels((prev) => prev.map((c) => c.event_type === eventType ? { ...c, [channel]: v } : c));
                  } else {
                    setChannels((prev) => [...prev, {
                      id: `__${eventType}__`,
                      restaurant_id: restaurant!.id,
                      event_type: eventType,
                      email_enabled: channel === "email_enabled" ? v : false,
                      whatsapp_enabled: channel === "whatsapp_enabled" ? v : false,
                      reminder_hours: 24,
                    }]);
                  }
                };

                return (
                  <div key={eventType} className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-3">
                    <div className="flex items-center gap-2 font-medium">{icon} {title}</div>
                    <p className="text-xs text-muted-foreground">{desc}</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex items-center justify-between rounded-md border bg-background p-3">
                        <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /><span className="text-sm">Email</span></div>
                        <Switch checked={config?.email_enabled ?? false} onCheckedChange={(v) => toggleChannel("email_enabled", v)} />
                      </div>
                      <div className="flex items-center justify-between rounded-md border bg-background p-3">
                        <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-muted-foreground" /><span className="text-sm">WhatsApp</span></div>
                        <Switch checked={config?.whatsapp_enabled ?? false} onCheckedChange={(v) => toggleChannel("whatsapp_enabled", v)} />
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {!config?.email_enabled && !config?.whatsapp_enabled
                        ? "⚠️ Nenhum canal ativo."
                        : config?.email_enabled && config?.whatsapp_enabled
                          ? "Notificação por Email e WhatsApp."
                          : config?.email_enabled ? "Notificação apenas por Email." : "Notificação apenas por WhatsApp."}
                    </p>
                  </div>
                );
              })}

              <hr className="border-border" />
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notificações para o cliente</p>

              {(["confirmation", "cancellation", "reminder_1", "reminder_2"] as const).map((eventType) => {
                const config = channels.find((c) => c.event_type === eventType);
                const labels: Record<string, { title: string; icon: React.ReactNode }> = {
                  confirmation: { title: "Confirmação de reserva", icon: <span className="text-green-600">✅</span> },
                  cancellation: { title: "Cancelamento de reserva", icon: <span className="text-red-600">❌</span> },
                  reminder_1: { title: "Lembrete 1", icon: <span className="text-blue-600">🔔</span> },
                  reminder_2: { title: "Lembrete 2", icon: <span className="text-amber-600">🔔</span> },
                };
                const { title, icon } = labels[eventType];
                const isReminder = eventType === "reminder_1" || eventType === "reminder_2";

                const toggleChannel = (channel: "email_enabled" | "whatsapp_enabled", v: boolean) => {
                  const existing = channels.find((c) => c.event_type === eventType);
                  if (existing) {
                    setChannels((prev) => prev.map((c) => c.event_type === eventType ? { ...c, [channel]: v } : c));
                  } else {
                    setChannels((prev) => [...prev, {
                      id: `__${eventType}__`,
                      restaurant_id: restaurant!.id,
                      event_type: eventType,
                      email_enabled: channel === "email_enabled" ? v : (eventType === "confirmation" || eventType === "cancellation"),
                      whatsapp_enabled: channel === "whatsapp_enabled" ? v : false,
                      reminder_hours: eventType === "reminder_1" ? 24 : 3,
                    }]);
                  }
                };

                return (
                  <div key={eventType} className="rounded-lg border p-4 space-y-3">
                    <div className="flex items-center gap-2 font-medium">
                      {icon} {title}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex items-center justify-between rounded-md border p-3">
                        <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" /><span className="text-sm">Email</span></div>
                        <Switch
                          checked={config?.email_enabled ?? (eventType === "confirmation" || eventType === "cancellation")}
                          onCheckedChange={(v) => toggleChannel("email_enabled", v)}
                        />
                      </div>
                      <div className="flex items-center justify-between rounded-md border p-3">
                        <div className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-muted-foreground" /><span className="text-sm">WhatsApp</span></div>
                        <Switch
                          checked={config?.whatsapp_enabled ?? false}
                          onCheckedChange={(v) => toggleChannel("whatsapp_enabled", v)}
                        />
                      </div>
                    </div>
                    {isReminder && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <Label className="text-sm whitespace-nowrap">Antecedência</Label>
                          <Input
                            type="number"
                            className="w-20"
                            value={config?.reminder_hours ?? (eventType === "reminder_1" ? 24 : 3)}
                            onChange={(e) => {
                              const val = Math.max(1, parseInt(e.target.value) || (eventType === "reminder_1" ? 24 : 3));
                              const existing = channels.find((c) => c.event_type === eventType);
                              if (existing) {
                                setChannels((prev) => prev.map((c) => c.event_type === eventType ? { ...c, reminder_hours: val } : c));
                              } else {
                                setChannels((prev) => [...prev, {
                                  id: `__${eventType}__`,
                                  restaurant_id: restaurant!.id,
                                  event_type: eventType,
                                  email_enabled: false,
                                  whatsapp_enabled: false,
                                  reminder_hours: val,
                                }]);
                              }
                            }}
                            min={1}
                          />
                          <span className="text-sm text-muted-foreground">horas antes</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <Label className="text-sm whitespace-nowrap">Modo</Label>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={(config?.mode ?? "informativo") === "informativo" ? "default" : "outline"}
                              className="text-xs h-8"
                              onClick={() => {
                                const existing = channels.find((c) => c.event_type === eventType);
                                if (existing) {
                                  setChannels((prev) => prev.map((c) => c.event_type === eventType ? { ...c, mode: "informativo" } : c));
                                } else {
                                  setChannels((prev) => [...prev, {
                                    id: `__${eventType}__`,
                                    restaurant_id: restaurant!.id,
                                    event_type: eventType,
                                    email_enabled: false,
                                    whatsapp_enabled: false,
                                    reminder_hours: eventType === "reminder_1" ? 24 : 3,
                                    mode: "informativo",
                                  }]);
                                }
                              }}
                            >
                              📢 Informativo
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant={(config?.mode ?? "informativo") === "interativo" ? "default" : "outline"}
                              className="text-xs h-8"
                              onClick={() => {
                                const existing = channels.find((c) => c.event_type === eventType);
                                if (existing) {
                                  setChannels((prev) => prev.map((c) => c.event_type === eventType ? { ...c, mode: "interativo" } : c));
                                } else {
                                  setChannels((prev) => [...prev, {
                                    id: `__${eventType}__`,
                                    restaurant_id: restaurant!.id,
                                    event_type: eventType,
                                    email_enabled: false,
                                    whatsapp_enabled: false,
                                    reminder_hours: eventType === "reminder_1" ? 24 : 3,
                                    mode: "interativo",
                                  }]);
                                }
                              }}
                            >
                              ✅ Solicitar confirmação
                            </Button>
                          </div>
                        </div>
                        {(config?.mode === "interativo") && (
                          <p className="text-xs text-amber-600 bg-amber-50 rounded-md p-2">
                            💡 O cliente receberá botões para confirmar presença ou cancelar a reserva diretamente pelo email.
                          </p>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {!config?.email_enabled && !config?.whatsapp_enabled
                        ? isReminder ? "Lembrete desativado." : "⚠️ Nenhum canal ativo."
                        : config?.email_enabled && config?.whatsapp_enabled
                          ? "Notificação por Email e WhatsApp."
                          : config?.email_enabled ? "Notificação apenas por Email." : "Notificação apenas por WhatsApp."}
                    </p>
                  </div>
                );
              })}

              <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
                <p>• Email só é enviado se o cliente tiver email cadastrado.</p>
                <p>• WhatsApp só é enviado se o cliente tiver telefone válido.</p>
                <p>• Se um canal falhar, o outro continua normalmente.</p>
              </div>

              <Button
                onClick={async () => {
                  if (!restaurant) return;
                  setSavingChannels(true);
                  let hasError = false;
                  for (const ch of channels) {
                    if (ch.id.startsWith("__")) {
                      // New channel - insert
                      const { error } = await (supabase.from("notification_channels").insert({
                        restaurant_id: ch.restaurant_id,
                        event_type: ch.event_type,
                        email_enabled: ch.email_enabled,
                        whatsapp_enabled: ch.whatsapp_enabled,
                        reminder_hours: ch.reminder_hours,
                        mode: ch.mode ?? "informativo",
                      } as any) as any);
                      if (error) hasError = true;
                      else {
                        const { data: refreshed } = await (supabase
                          .from("notification_channels")
                          .select("*")
                          .eq("restaurant_id", restaurant.id)
                          .eq("event_type", ch.event_type)
                          .maybeSingle() as any);
                        if (refreshed) {
                          setChannels((prev) =>
                            prev.map((c) => (c.id === ch.id ? refreshed : c))
                          );
                        }
                      }
                    } else {
                      const { error } = await (supabase.from("notification_channels").update({
                        email_enabled: ch.email_enabled,
                        whatsapp_enabled: ch.whatsapp_enabled,
                        reminder_hours: ch.reminder_hours,
                        mode: ch.mode ?? "informativo",
                      } as any).eq("id", ch.id) as any);
                      if (error) hasError = true;
                    }
                  }
                  // Save admin phone to profile
                  if (user) {
                    const { error: phoneErr } = await supabase
                      .from("profiles")
                      .update({ phone: adminPhone.trim() || null })
                      .eq("id", user.id);
                    if (phoneErr) hasError = true;
                  }

                  setSavingChannels(false);
                  if (hasError) toast.error("Erro ao salvar configuração");
                  else toast.success("Configuração de comunicação salva");
                }}
                disabled={savingChannels}
                className="gap-2"
              >
                <Save className="h-4 w-4" />{savingChannels ? "Salvando..." : "Salvar comunicação"}
              </Button>
            </CardContent>
          </Card>
        </Section>

        {/* Briefing */}
        <Section value="briefing" group="comunicacao">
          <BriefingSettings restaurantId={restaurant.id} />
        </Section>

        {/* Account */}
        <Section value="account" group="conta">
          <AccountSettings userEmail={user?.email ?? ""} />
        </Section>
      </div>
    </div>
  );
};

export default RestaurantSettings;
