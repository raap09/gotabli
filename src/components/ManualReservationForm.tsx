import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, AlertTriangle, User, MapPin } from "lucide-react";
import { toast } from "sonner";
import { generateTimeSlotsForDay, isOperatingDay } from "@/lib/operating-hours";
import type { Tables } from "@/integrations/supabase/types";

interface ManualReservationFormProps {
  restaurantId: string;
  operatingDays: Record<string, { open: string; close: string }>;
  onCreated: () => void;
}

const SOURCE_OPTIONS = [
  { value: "phone", label: "Telefone" },
  { value: "walkin", label: "Presencial" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "other", label: "Outro" },
];

const ManualReservationForm = ({ restaurantId, operatingDays, onCreated }: ManualReservationFormProps) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [matchedCustomer, setMatchedCustomer] = useState<Tables<"customers"> | null>(null);
  const [envNames, setEnvNames] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    guest_name: "",
    guest_phone: "",
    guest_email: "",
    date: "",
    time_slot: "",
    people_count: 2,
    notes: "",
    source_details: "phone",
    status: "confirmed",
  });

  const updateField = (field: string, value: string | number) =>
    setForm((f) => ({ ...f, [field]: value }));

  const resetForm = () => {
    setForm({
      guest_name: "",
      guest_phone: "",
      guest_email: "",
      date: "",
      time_slot: "",
      people_count: 2,
      notes: "",
      source_details: "phone",
      status: "confirmed",
    });
    setMatchedCustomer(null);
  };

  // Fetch environment names
  useEffect(() => {
    supabase.from("environments").select("id, name").eq("restaurant_id", restaurantId)
      .then(({ data }) => {
        const map: Record<string, string> = {};
        data?.forEach((e) => { map[e.id] = e.name; });
        setEnvNames(map);
      });
  }, [restaurantId]);

  // Debounced phone lookup
  useEffect(() => {
    const phone = form.guest_phone.replace(/\D/g, "");
    if (phone.length < 8) {
      setMatchedCustomer(null);
      return;
    }
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("customers")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .ilike("phone", `%${phone}%`)
        .limit(1)
        .maybeSingle();
      if (data) {
        setMatchedCustomer(data);
        if (!form.guest_name.trim()) {
          updateField("guest_name", data.name);
        }
        if (!form.guest_email.trim() && data.email) {
          updateField("guest_email", data.email);
        }
      } else {
        setMatchedCustomer(null);
      }
    }, 400);
    return () => clearTimeout(timeout);
  }, [form.guest_phone, restaurantId]);

  const availableSlots = form.date
    ? generateTimeSlotsForDay(operatingDays, form.date)
    : [];

  const dateIsOperating = form.date ? isOperatingDay(operatingDays, form.date) : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.guest_name.trim() || !form.date || !form.time_slot) {
      toast.error("Preencha nome, data e horário");
      return;
    }
    if (!form.guest_email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guest_email.trim())) {
      toast.error("Informe um e-mail válido");
      return;
    }

    if (!isOperatingDay(operatingDays, form.date)) {
      toast.error("O restaurante não funciona neste dia");
      return;
    }

    setLoading(true);
    const { error } = await supabase.from("reservations").insert({
      restaurant_id: restaurantId,
      guest_name: form.guest_name.trim(),
      guest_phone: form.guest_phone.trim(),
      guest_email: form.guest_email.trim(),
      date: form.date,
      time_slot: form.time_slot,
      people_count: form.people_count,
      notes: form.notes.trim() || null,
      source: "manual" as const,
      source_details: form.source_details,
      status: form.status as any,
    });
    setLoading(false);

    if (error) {
      console.error(error);
      toast.error("Erro ao criar reserva");
    } else {
      toast.success("Reserva criada com sucesso");
      resetForm();
      setOpen(false);
      onCreated();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Nova Reserva
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-serif">Nova Reserva Manual</DialogTitle>
          <DialogDescription>
            Adicione uma reserva feita por telefone, presencialmente ou outro canal.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="guest_name">Nome do cliente *</Label>
            <Input
              id="guest_name"
              value={form.guest_name}
              onChange={(e) => updateField("guest_name", e.target.value)}
              placeholder="Nome completo"
              maxLength={100}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="guest_email">E-mail do cliente *</Label>
            <Input
              id="guest_email"
              type="email"
              value={form.guest_email}
              onChange={(e) => updateField("guest_email", e.target.value)}
              placeholder="cliente@email.com"
              maxLength={255}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="guest_phone">Telefone</Label>
            <Input
              id="guest_phone"
              value={form.guest_phone}
              onChange={(e) => updateField("guest_phone", e.target.value)}
              placeholder="(11) 99999-9999"
              maxLength={20}
            />
            {matchedCustomer && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 p-2">
                <User className="h-3.5 w-3.5 text-primary" />
                <span className="text-xs font-medium">{matchedCustomer.name}</span>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                  {matchedCustomer.total_reservations}ª visita
                </Badge>
                {matchedCustomer.total_no_shows > 0 && (
                  <Badge variant="destructive" className="text-[10px] px-1.5 py-0 gap-0.5">
                    <AlertTriangle className="h-2.5 w-2.5" />
                    {matchedCustomer.total_no_shows} no-show
                  </Badge>
                )}
                {matchedCustomer.preferred_environment_id && envNames[matchedCustomer.preferred_environment_id] && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 gap-0.5">
                    <MapPin className="h-2.5 w-2.5" />
                    {envNames[matchedCustomer.preferred_environment_id]}
                  </Badge>
                )}
                {matchedCustomer.tags?.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Data *</Label>
              <Input
                id="date"
                type="date"
                value={form.date}
                onChange={(e) => {
                  updateField("date", e.target.value);
                  updateField("time_slot", ""); // Reset time when date changes
                }}
                min={new Date().toISOString().split("T")[0]}
                required
              />
              {form.date && !dateIsOperating && (
                <p className="text-xs text-destructive">Restaurante fechado neste dia</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="time_slot">Horário *</Label>
              {availableSlots.length > 0 ? (
                <Select value={form.time_slot} onValueChange={(v) => updateField("time_slot", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableSlots.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="time_slot"
                  type="time"
                  value={form.time_slot}
                  onChange={(e) => updateField("time_slot", e.target.value)}
                  disabled={form.date !== "" && !dateIsOperating}
                  required
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="people_count">Pessoas</Label>
              <Input
                id="people_count"
                type="number"
                value={form.people_count}
                onChange={(e) => updateField("people_count", Math.max(1, +e.target.value))}
                min={1}
                max={50}
              />
            </div>
            <div className="space-y-2">
              <Label>Origem</Label>
              <Select value={form.source_details} onValueChange={(v) => updateField("source_details", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SOURCE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Status inicial</Label>
            <Select value={form.status} onValueChange={(v) => updateField("status", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="confirmed">Confirmada</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Alergias, aniversário, preferências..."
              rows={2}
              maxLength={500}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading || (form.date !== "" && !dateIsOperating)}>
            {loading ? "Criando..." : "Criar Reserva"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ManualReservationForm;
