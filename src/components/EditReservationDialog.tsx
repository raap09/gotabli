import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Pencil, Info } from "lucide-react";
import { toast } from "sonner";
import { isOperatingDay } from "@/lib/operating-hours";
import { useAvailability, type AvailabilityMode } from "@/hooks/useAvailability";
import type { Tables } from "@/integrations/supabase/types";
import { sendReservationEmail } from "@/lib/email";

type ReservationRow = Tables<"reservations">;

const MODE_LABELS: Record<AvailabilityMode, string> = {
  tables: "Controle por mesas",
  environments: "Controle por ambientes",
  establishment: "Controle global",
};

interface EditReservationDialogProps {
  reservation: ReservationRow;
  restaurant: Tables<"restaurants">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
}

const EditReservationDialog = ({
  reservation,
  restaurant,
  open,
  onOpenChange,
  onUpdated,
}: EditReservationDialogProps) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    date: reservation.date,
    time_slot: reservation.time_slot,
    people_count: reservation.people_count,
    notes: reservation.notes || "",
  });

  // Reset form when reservation changes
  useEffect(() => {
    setForm({
      date: reservation.date,
      time_slot: reservation.time_slot,
      people_count: reservation.people_count,
      notes: reservation.notes || "",
    });
  }, [reservation.id, reservation.date, reservation.time_slot, reservation.people_count, reservation.notes]);

  const operatingDays = (restaurant.operating_days ?? {}) as Record<string, { open: string; close: string }>;

  const {
    mode,
    loading: availLoading,
    availableSlots,
    getRemainingCapacity,
    findBestTable,
  } = useAvailability({
    restaurantId: restaurant.id,
    date: form.date,
    peopleCount: form.people_count,
    operatingDays,
    tableDurationMinutes: restaurant.table_duration_minutes,
    maxCapacityPerSlot: (restaurant as any).max_capacity_per_slot ?? null,
  });

  const updateField = (field: string, value: string | number) =>
    setForm((f) => ({ ...f, [field]: value }));

  const dateIsOperating = form.date ? isOperatingDay(operatingDays, form.date) : true;

  // Compute what changed
  const getChanges = () => {
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (form.date !== reservation.date) changes.date = { from: reservation.date, to: form.date };
    if (form.time_slot !== reservation.time_slot) changes.time_slot = { from: reservation.time_slot, to: form.time_slot };
    if (form.people_count !== reservation.people_count) changes.people_count = { from: reservation.people_count, to: form.people_count };
    if ((form.notes || "") !== (reservation.notes || "")) changes.notes = { from: reservation.notes, to: form.notes };
    return changes;
  };

  const hasChanges = Object.keys(getChanges()).length > 0;

  // Filter out the current reservation's slot from "occupied" count
  // The availability hook counts all reservations including this one,
  // so we need to consider that this slot is being "freed" by the edit
  const isSlotAvailableForEdit = (slot: string): boolean => {
    // If same date and slot as original, it's always valid (no change)
    if (form.date === reservation.date && slot === reservation.time_slot) return true;
    return availableSlots.includes(slot);
  };

  const slotsForPicker = form.date && dateIsOperating
    ? [...new Set([...availableSlots, ...(form.date === reservation.date ? [reservation.time_slot] : [])])].sort()
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!form.date || !form.time_slot) {
      toast.error("Preencha data e horário"); return;
    }
    if (!dateIsOperating) {
      toast.error("O restaurante não funciona neste dia"); return;
    }

    const changes = getChanges();
    if (Object.keys(changes).length === 0) {
      toast.info("Nenhuma alteração detectada");
      onOpenChange(false);
      return;
    }

    // Validate availability (only if date/time/people changed)
    if (changes.date || changes.time_slot || changes.people_count) {
      if (!isSlotAvailableForEdit(form.time_slot)) {
        toast.error("Horário indisponível para a nova configuração"); return;
      }

      // For tables mode, check if a table is available
      if (mode === "tables") {
        const best = findBestTable(form.time_slot, reservation.preferred_environment_id || null);
        // If same slot/date, the current table is fine
        if (!best && !(form.date === reservation.date && form.time_slot === reservation.time_slot)) {
          toast.error("Não há mesa disponível para este horário"); return;
        }
      }

      // For establishment mode, check capacity
      if (mode === "establishment") {
        const remaining = getRemainingCapacity(form.time_slot);
        if (remaining !== null) {
          // Add back the current reservation's people if same date
          const adjustedRemaining = form.date === reservation.date
            ? remaining + reservation.people_count
            : remaining;
          if (adjustedRemaining < form.people_count) {
            toast.error("Capacidade insuficiente para este horário"); return;
          }
        }
      }
    }

    setLoading(true);

    // Update reservation
    const updateData: Record<string, unknown> = {
      date: form.date,
      time_slot: form.time_slot,
      people_count: form.people_count,
      notes: form.notes.trim() || null,
    };

    // If tables mode and date/time changed, reassign table
    if (mode === "tables" && (changes.date || changes.time_slot || changes.people_count)) {
      const best = findBestTable(form.time_slot, reservation.preferred_environment_id || null);
      if (best) updateData.table_id = best.id;
    }

    const { error } = await supabase
      .from("reservations")
      .update(updateData as any)
      .eq("id", reservation.id);

    if (error) {
      console.error(error);
      toast.error("Erro ao atualizar reserva");
      setLoading(false);
      return;
    }

    // Log audit
    await supabase.from("reservation_audit_logs" as any).insert({
      reservation_id: reservation.id,
      restaurant_id: restaurant.id,
      changed_by: user.id,
      action: "edit",
      changes,
    });

    // Send modification notification to client
    sendReservationEmail("modification" as any, reservation.id);

    toast.success("Reserva atualizada com sucesso");
    setLoading(false);
    onOpenChange(false);
    onUpdated();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif">
            <Pencil className="h-4 w-4" />
            Editar Reserva
          </DialogTitle>
          <DialogDescription>
            {reservation.guest_name} — {reservation.date} às {reservation.time_slot}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          <Info className="h-3.5 w-3.5" />
          <span>{MODE_LABELS[mode]}</span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data *</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => {
                  updateField("date", e.target.value);
                  updateField("time_slot", "");
                }}
              />
              {form.date && !dateIsOperating && (
                <p className="text-xs text-destructive">Restaurante fechado neste dia</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Pessoas *</Label>
              <Input
                type="number"
                value={form.people_count}
                onChange={(e) => {
                  updateField("people_count", Math.max(1, +e.target.value));
                  updateField("time_slot", "");
                }}
                min={1}
                max={(restaurant as any).max_people_per_reservation ?? 50}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Horário *</Label>
            {availLoading ? (
              <div className="h-10 animate-pulse rounded-md bg-muted" />
            ) : slotsForPicker.length > 0 ? (
              <Select value={form.time_slot} onValueChange={(v) => updateField("time_slot", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  {slotsForPicker.map((s) => {
                    const isOriginal = s === reservation.time_slot && form.date === reservation.date;
                    const remaining = getRemainingCapacity(s);
                    return (
                      <SelectItem key={s} value={s}>
                        {s}
                        {isOriginal ? " (atual)" : ""}
                        {remaining !== null && !isOriginal ? ` (${remaining} vagas)` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            ) : form.date && dateIsOperating ? (
              <p className="text-sm text-muted-foreground">Sem horários disponíveis</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => updateField("notes", e.target.value)}
              placeholder="Alergias, aniversário, preferências..."
              rows={2}
              maxLength={500}
            />
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={loading || !hasChanges || (form.date !== "" && !dateIsOperating)}
            >
              {loading ? "Salvando..." : "Salvar Alterações"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditReservationDialog;
