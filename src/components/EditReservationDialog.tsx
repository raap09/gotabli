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
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil, Info, Trash2, Shield } from "lucide-react";
import { toast } from "sonner";
import { isOperatingDay } from "@/lib/operating-hours";
import { useAvailability, type AvailabilityMode } from "@/hooks/useAvailability";
import type { Tables } from "@/integrations/supabase/types";
import { sendReservationEmail, notifyAdminCancellation } from "@/lib/email";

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
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [activeHold, setActiveHold] = useState<{ id: string; amount_cents: number } | null>(null);
  const [form, setForm] = useState({
    date: reservation.date,
    time_slot: reservation.time_slot,
    people_count: reservation.people_count,
    notes: reservation.notes || "",
    table_id: reservation.table_id ?? "",
    preferred_environment_id: reservation.preferred_environment_id ?? "",
  });

  // Reset form when reservation changes
  useEffect(() => {
    setForm({
      date: reservation.date,
      time_slot: reservation.time_slot,
      people_count: reservation.people_count,
      notes: reservation.notes || "",
      table_id: reservation.table_id ?? "",
      preferred_environment_id: reservation.preferred_environment_id ?? "",
    });
  }, [
    reservation.id, reservation.date, reservation.time_slot,
    reservation.people_count, reservation.notes,
    reservation.table_id, reservation.preferred_environment_id,
  ]);

  // Detect active guarantee hold on open
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("guarantee_transactions")
        .select("id, amount_cents, status")
        .eq("reservation_id", reservation.id)
        .eq("status", "hold")
        .maybeSingle();
      if (!cancelled) {
        setActiveHold(data ? { id: data.id, amount_cents: data.amount_cents } : null);
      }
    })();
    return () => { cancelled = true; };
  }, [open, reservation.id]);

  const operatingDays = (restaurant.operating_days ?? {}) as Record<string, { open: string; close: string }>;

  const {
    mode,
    loading: availLoading,
    availableSlots,
    tables: allTables,
    environments: allEnvironments,
    hasEnvironments,
    getAvailableTablesForSlot,
    getAvailableEnvironmentsForSlot,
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
  const sameSlot =
    form.date === reservation.date && form.time_slot === reservation.time_slot;

  // Compute what changed
  const getChanges = () => {
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (form.date !== reservation.date) changes.date = { from: reservation.date, to: form.date };
    if (form.time_slot !== reservation.time_slot) changes.time_slot = { from: reservation.time_slot, to: form.time_slot };
    if (form.people_count !== reservation.people_count) changes.people_count = { from: reservation.people_count, to: form.people_count };
    if ((form.notes || "") !== (reservation.notes || "")) changes.notes = { from: reservation.notes, to: form.notes };
    if ((form.table_id || null) !== (reservation.table_id || null))
      changes.table_id = { from: reservation.table_id, to: form.table_id || null };
    if ((form.preferred_environment_id || null) !== (reservation.preferred_environment_id || null))
      changes.preferred_environment_id = {
        from: reservation.preferred_environment_id,
        to: form.preferred_environment_id || null,
      };
    return changes;
  };

  const hasChanges = Object.keys(getChanges()).length > 0;

  const isSlotAvailableForEdit = (slot: string): boolean => {
    if (form.date === reservation.date && slot === reservation.time_slot) return true;
    return availableSlots.includes(slot);
  };

  const slotsForPicker = form.date && dateIsOperating
    ? [...new Set([...availableSlots, ...(form.date === reservation.date ? [reservation.time_slot] : [])])].sort()
    : [];

  // Environments visible in the picker: available list + the current one iff same slot
  const environmentOptions = (() => {
    const list =
      mode === "environments"
        ? getAvailableEnvironmentsForSlot(form.time_slot)
        : hasEnvironments
          ? allEnvironments
          : [];
    const byId = new Map(list.map((e) => [e.id, e]));
    if (sameSlot && reservation.preferred_environment_id) {
      const current = allEnvironments.find((e) => e.id === reservation.preferred_environment_id);
      if (current && !byId.has(current.id)) byId.set(current.id, current);
    }
    return Array.from(byId.values());
  })();

  // Tables visible in the picker (tables mode only)
  const tableOptions = (() => {
    if (mode !== "tables" || !form.time_slot) return [];
    const list = getAvailableTablesForSlot(
      form.time_slot,
      form.preferred_environment_id || null,
    );
    const byId = new Map(list.map((t) => [t.id, t]));
    if (sameSlot && reservation.table_id) {
      const current = allTables.find((t) => t.id === reservation.table_id);
      if (current && !byId.has(current.id)) {
        // Only inject the current table when the env filter still matches (or none set)
        if (!form.preferred_environment_id || current.environment_id === form.preferred_environment_id) {
          byId.set(current.id, current);
        }
      }
    }
    return Array.from(byId.values()).sort((a, b) => a.capacity - b.capacity);
  })();

  const timeToMin = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + (m || 0);
  };

  /** Check overlap for a specific table across a new date/slot (used when moving reservation). */
  const isTableOccupiedElsewhere = async (
    tableId: string, date: string, slot: string,
  ): Promise<boolean> => {
    const duration = restaurant.table_duration_minutes ?? 90;
    const start = timeToMin(slot);
    const end = start + duration;
    const { data } = await supabase
      .from("reservations")
      .select("id, time_slot")
      .eq("restaurant_id", restaurant.id)
      .eq("date", date)
      .eq("table_id", tableId)
      .in("status", ["pending", "confirmed", "checked_in"])
      .neq("id", reservation.id);
    if (!data || data.length === 0) return false;
    return data.some((r) => {
      const s = timeToMin(r.time_slot);
      const e = s + duration;
      return s < end && e > start;
    });
  };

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

    // Validate availability when placement-related fields changed
    const placementChanged =
      !!(changes.date || changes.time_slot || changes.people_count ||
         changes.table_id || changes.preferred_environment_id);

    if (placementChanged) {
      if (!isSlotAvailableForEdit(form.time_slot)) {
        toast.error("Horário indisponível para a nova configuração"); return;
      }

      // TABLES MODE
      if (mode === "tables") {
        // If admin picked a specific table, validate that specific choice
        if (form.table_id) {
          const t = allTables.find((x) => x.id === form.table_id);
          if (!t) { toast.error("Mesa selecionada não encontrada"); return; }
          // capacity warning (not blocking)
          if (t.capacity < form.people_count) {
            const ok = window.confirm(
              `A mesa selecionada acomoda ${t.capacity} pessoas e a reserva é para ${form.people_count}. Confirmar mesmo assim?`
            );
            if (!ok) return;
          }
          // conflict check if date/slot/table_id changed (i.e. moving the reservation to a new placement)
          const placementMoved =
            !!(changes.date || changes.time_slot || changes.table_id);
          if (placementMoved) {
            const busy = await isTableOccupiedElsewhere(t.id, form.date, form.time_slot);
            if (busy) {
              toast.error("Mesa já ocupada por outra reserva neste horário");
              return;
            }
          }
        } else {
          // no manual table → rely on auto-assign; ensure any table exists
          const best = findBestTable(form.time_slot, form.preferred_environment_id || null);
          if (!best && !sameSlot) {
            toast.error("Não há mesa disponível para este horário"); return;
          }
        }
      }

      // ENVIRONMENTS MODE
      if (mode === "environments") {
        const envId = form.preferred_environment_id || null;
        if (!envId) { toast.error("Selecione um ambiente"); return; }
        const remaining = getRemainingCapacity(form.time_slot, envId);
        if (remaining !== null) {
          const sameEnvSameSlot =
            sameSlot && envId === reservation.preferred_environment_id;
          const adjusted = sameEnvSameSlot
            ? remaining + reservation.people_count
            : remaining;
          if (adjusted < form.people_count) {
            toast.error("Capacidade insuficiente no ambiente para este horário"); return;
          }
        }
      }

      // ESTABLISHMENT MODE
      if (mode === "establishment") {
        const remaining = getRemainingCapacity(form.time_slot);
        if (remaining !== null) {
          const adjusted = sameSlot ? remaining + reservation.people_count : remaining;
          if (adjusted < form.people_count) {
            toast.error("Capacidade insuficiente para este horário"); return;
          }
        }
      }
    }

    setLoading(true);

    const updateData: Record<string, unknown> = {
      date: form.date,
      time_slot: form.time_slot,
      people_count: form.people_count,
      notes: form.notes.trim() || null,
      preferred_environment_id: form.preferred_environment_id || null,
    };

    if (mode === "tables") {
      if (form.table_id) {
        updateData.table_id = form.table_id;
      } else if (changes.date || changes.time_slot || changes.people_count || changes.preferred_environment_id) {
        const best = findBestTable(form.time_slot, form.preferred_environment_id || null);
        updateData.table_id = best ? best.id : null;
      }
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

  const handleCancelReservation = async () => {
    if (!user) return;
    setCancelling(true);

    // 1. Void the guarantee hold FIRST if active — abort cancellation on failure
    if (activeHold) {
      try {
        const { data, error } = await supabase.functions.invoke("manage-guarantee", {
          body: { action: "void", reservation_id: reservation.id, reason: "admin_cancel" },
        });
        if (error || (data && data.success === false && !data.skipped)) {
          toast.error("Não foi possível liberar a garantia. Tente novamente ou acesse Taxa Garantida.");
          setCancelling(false);
          setConfirmCancelOpen(false);
          return;
        }
      } catch (err) {
        console.error(err);
        toast.error("Falha ao liberar garantia. Cancelamento abortado.");
        setCancelling(false);
        setConfirmCancelOpen(false);
        return;
      }
    }

    // 2. Mark reservation as cancelled
    const { error } = await supabase
      .from("reservations")
      .update({ status: "cancelled" } as any)
      .eq("id", reservation.id);

    if (error) {
      toast.error("Erro ao cancelar reserva");
      setCancelling(false);
      setConfirmCancelOpen(false);
      return;
    }

    // 3. Audit + notifications
    await supabase.from("reservation_audit_logs" as any).insert({
      reservation_id: reservation.id,
      restaurant_id: restaurant.id,
      changed_by: user.id,
      action: "cancel",
      changes: {
        status: { from: reservation.status, to: "cancelled" },
        guarantee_released: !!activeHold,
      },
    });

    sendReservationEmail("cancellation", reservation.id);
    notifyAdminCancellation(reservation.id);

    toast.success(
      activeHold ? "Reserva cancelada e garantia liberada" : "Reserva cancelada"
    );
    setCancelling(false);
    setConfirmCancelOpen(false);
    onOpenChange(false);
    onUpdated();
  };

  const canCancel =
    reservation.status !== "cancelled" && reservation.status !== "no_show";
  const holdAmountBRL = activeHold
    ? (activeHold.amount_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    : null;

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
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

        {activeHold && (
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Reserva com garantia ativa ({holdAmountBRL}). Ao cancelar, o valor será
              liberado do cartão do cliente.
            </span>
          </div>
        )}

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
                  updateField("table_id", "");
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
                  updateField("table_id", "");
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
              <Select
                value={form.time_slot}
                onValueChange={(v) => {
                  updateField("time_slot", v);
                  updateField("table_id", "");
                }}
              >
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

          {/* Environment picker (environments mode, or tables mode when hasEnvironments) */}
          {(mode === "environments" || (mode === "tables" && hasEnvironments)) && form.time_slot && (
            <div className="space-y-2">
              <Label>
                Ambiente {mode === "environments" ? "*" : <span className="text-muted-foreground font-normal">(opcional)</span>}
              </Label>
              <Select
                value={form.preferred_environment_id || "__none__"}
                onValueChange={(v) => {
                  updateField("preferred_environment_id", v === "__none__" ? "" : v);
                  updateField("table_id", "");
                }}
              >
                <SelectTrigger><SelectValue placeholder="Selecione o ambiente" /></SelectTrigger>
                <SelectContent>
                  {mode === "tables" && (
                    <SelectItem value="__none__">Sem preferência</SelectItem>
                  )}
                  {environmentOptions.map((env) => {
                    const isCurrent = env.id === reservation.preferred_environment_id && sameSlot;
                    const cap = (env as any).max_capacity as number | null | undefined;
                    const remaining =
                      mode === "environments" ? getRemainingCapacity(form.time_slot, env.id) : null;
                    return (
                      <SelectItem key={env.id} value={env.id}>
                        {env.name}
                        {isCurrent ? " (atual)" : ""}
                        {remaining !== null ? ` — ${remaining} vagas` : cap ? ` — cap. ${cap}` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Table picker (tables mode) */}
          {mode === "tables" && form.time_slot && (
            <div className="space-y-2">
              <Label>Mesa <span className="text-muted-foreground font-normal">(deixe em branco para atribuir automaticamente)</span></Label>
              <Select
                value={form.table_id || "__auto__"}
                onValueChange={(v) => updateField("table_id", v === "__auto__" ? "" : v)}
              >
                <SelectTrigger><SelectValue placeholder="Atribuir automaticamente" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__auto__">Atribuir automaticamente</SelectItem>
                  {tableOptions.map((t) => {
                    const isCurrent = t.id === reservation.table_id && sameSlot;
                    const tooSmall = t.capacity < form.people_count;
                    return (
                      <SelectItem key={t.id} value={t.id}>
                        Mesa {t.table_number} — cap. {t.capacity}
                        {isCurrent ? " (atual)" : ""}
                        {tooSmall ? ` • cabe ${t.capacity}` : ""}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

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

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {canCancel ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={loading || cancelling}
              >
                <Trash2 className="mr-1 h-4 w-4" />
                Cancelar reserva
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading || cancelling}
              >
                Fechar
              </Button>
              <Button
                type="submit"
                disabled={loading || cancelling || !hasChanges || (form.date !== "" && !dateIsOperating)}
              >
                {loading ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar esta reserva?</AlertDialogTitle>
          <AlertDialogDescription>
            {activeHold
              ? `A reserva será cancelada e a pré-autorização de ${holdAmountBRL} será liberada do cartão do cliente. Esta ação não pode ser desfeita.`
              : "A reserva será marcada como cancelada e o cliente será notificado. Esta ação não pode ser desfeita."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={cancelling}>Voltar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); handleCancelReservation(); }}
            disabled={cancelling}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {cancelling ? "Cancelando..." : "Confirmar cancelamento"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
};

export default EditReservationDialog;
