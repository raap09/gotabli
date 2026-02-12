import { useState, useMemo } from "react";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, addWeeks, subWeeks, addMonths, subMonths, isSameDay, isToday, isSameMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, CalendarDays, Clock, Users, Pencil, Check, X, UserCheck } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;
type ViewMode = "weekly" | "monthly";

const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
  pending: { label: "A confirmar", color: "bg-yellow-500/10 text-yellow-700 border-yellow-500/30", dot: "bg-yellow-500" },
  confirmed: { label: "Confirmada", color: "bg-green-500/10 text-green-700 border-green-500/30", dot: "bg-green-500" },
  checked_in: { label: "Check-in", color: "bg-blue-500/10 text-blue-700 border-blue-500/30", dot: "bg-blue-500" },
};

interface ReservationAgendaProps {
  reservations: ReservationRow[];
  onConfirm: (id: string) => void;
  onCancel: (reservation: ReservationRow) => void;
  onCheckIn: (id: string) => void;
  onEdit: (reservation: ReservationRow) => void;
}

const ReservationAgenda = ({ reservations, onConfirm, onCancel, onCheckIn, onEdit }: ReservationAgendaProps) => {
  const [viewMode, setViewMode] = useState<ViewMode>("weekly");
  const [anchor, setAnchor] = useState(new Date());
  const [selectedReservation, setSelectedReservation] = useState<ReservationRow | null>(null);

  // Filter out cancelled and no_show
  const visibleReservations = useMemo(
    () => reservations.filter((r) => r.status !== "cancelled" && r.status !== "no_show"),
    [reservations]
  );

  const days = useMemo(() => {
    if (viewMode === "weekly") {
      const start = startOfWeek(anchor, { weekStartsOn: 1 });
      const end = endOfWeek(anchor, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end });
    }
    const start = startOfMonth(anchor);
    const end = endOfMonth(anchor);
    // Pad to full weeks
    const calStart = startOfWeek(start, { weekStartsOn: 1 });
    const calEnd = endOfWeek(end, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
  }, [viewMode, anchor]);

  const reservationsByDate = useMemo(() => {
    const map = new Map<string, ReservationRow[]>();
    visibleReservations.forEach((r) => {
      const key = r.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    });
    // Sort each day by time
    map.forEach((list) => list.sort((a, b) => a.time_slot.localeCompare(b.time_slot)));
    return map;
  }, [visibleReservations]);

  const navigate = (dir: -1 | 1) => {
    if (viewMode === "weekly") {
      setAnchor(dir === 1 ? addWeeks(anchor, 1) : subWeeks(anchor, 1));
    } else {
      setAnchor(dir === 1 ? addMonths(anchor, 1) : subMonths(anchor, 1));
    }
  };

  const goToday = () => setAnchor(new Date());

  const periodLabel = viewMode === "weekly"
    ? `${format(days[0], "dd MMM", { locale: ptBR })} — ${format(days[days.length - 1], "dd MMM yyyy", { locale: ptBR })}`
    : format(anchor, "MMMM yyyy", { locale: ptBR });

  const cfg = (status: string) => statusConfig[status] || statusConfig.pending;

  const renderReservationChip = (r: ReservationRow, compact = false) => {
    const c = cfg(r.status);
    return (
      <button
        key={r.id}
        onClick={() => setSelectedReservation(r)}
        className={`w-full rounded-md border px-2 py-1 text-left text-xs transition-all hover:shadow-sm ${c.color}`}
      >
        <div className="flex items-center gap-1.5">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.dot}`} />
          {compact ? (
            <span className="truncate font-medium">{r.time_slot} {r.guest_name}</span>
          ) : (
            <>
              <span className="font-medium">{r.time_slot}</span>
              <span className="truncate">{r.guest_name}</span>
              <span className="ml-auto shrink-0 text-[10px]">{r.people_count}p</span>
            </>
          )}
        </div>
      </button>
    );
  };

  // Weekly view: day-by-day list
  const renderWeekly = () => (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((day) => {
        const key = format(day, "yyyy-MM-dd");
        const dayReservations = reservationsByDate.get(key) || [];
        const today = isToday(day);
        return (
          <div
            key={key}
            className={`min-h-[120px] rounded-lg border p-2 transition-colors ${
              today ? "border-primary/40 bg-primary/5" : "bg-card"
            }`}
          >
            <div className={`mb-2 text-center text-xs font-medium ${today ? "text-primary" : "text-muted-foreground"}`}>
              <div className="uppercase">{format(day, "EEE", { locale: ptBR })}</div>
              <div className={`mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                today ? "bg-primary text-primary-foreground font-bold" : ""
              }`}>
                {format(day, "d")}
              </div>
            </div>
            <div className="space-y-1">
              {dayReservations.map((r) => renderReservationChip(r))}
            </div>
            {dayReservations.length === 0 && (
              <p className="mt-2 text-center text-[10px] text-muted-foreground/50">—</p>
            )}
          </div>
        );
      })}
    </div>
  );

  // Monthly view: compact grid
  const renderMonthly = () => {
    const weeks: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    return (
      <div className="overflow-hidden rounded-lg border">
        {/* Header */}
        <div className="grid grid-cols-7 border-b bg-muted/30">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
            <div key={d} className="p-2 text-center text-xs font-medium text-muted-foreground">
              {d}
            </div>
          ))}
        </div>
        {/* Rows */}
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
            {week.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const dayReservations = reservationsByDate.get(key) || [];
              const today = isToday(day);
              const inMonth = isSameMonth(day, anchor);
              return (
                <div
                  key={key}
                  className={`min-h-[90px] border-r p-1.5 last:border-r-0 ${
                    today ? "bg-primary/5" : !inMonth ? "bg-muted/20" : "bg-card"
                  }`}
                >
                  <div className={`mb-1 text-right text-xs ${
                    today ? "font-bold text-primary" : !inMonth ? "text-muted-foreground/40" : "text-muted-foreground"
                  }`}>
                    {format(day, "d")}
                  </div>
                  <div className="space-y-0.5">
                    {dayReservations.slice(0, 3).map((r) => renderReservationChip(r, true))}
                    {dayReservations.length > 3 && (
                      <p className="text-center text-[10px] text-muted-foreground">
                        +{dayReservations.length - 3} mais
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  // Legend
  const renderLegend = () => (
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
      {Object.entries(statusConfig).map(([key, val]) => (
        <div key={key} className="flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${val.dot}`} />
          <span>{val.label}</span>
        </div>
      ))}
    </div>
  );

  // Detail dialog
  const renderDetailDialog = () => {
    if (!selectedReservation) return null;
    const r = selectedReservation;
    const c = cfg(r.status);
    return (
      <Dialog open={!!selectedReservation} onOpenChange={(open) => { if (!open) setSelectedReservation(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Detalhes da Reserva</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold">{r.guest_name}</span>
              <Badge className={c.color}>{c.label}</Badge>
            </div>
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/50 p-3">
              <div className="flex items-center gap-1.5 text-sm">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                {format(new Date(r.date + "T00:00:00"), "dd/MM/yyyy")}
              </div>
              <div className="flex items-center gap-1.5 text-sm">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                {r.time_slot}
              </div>
              <div className="flex items-center gap-1.5 text-sm">
                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                {r.people_count} pessoa{r.people_count > 1 ? "s" : ""}
              </div>
            </div>
            {r.guest_phone && (
              <p className="text-sm text-muted-foreground">📞 {r.guest_phone}</p>
            )}
            {r.guest_email && (
              <p className="text-sm text-muted-foreground">✉️ {r.guest_email}</p>
            )}
            {r.notes && (
              <p className="text-sm text-muted-foreground">💬 {r.notes}</p>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-2 border-t pt-4">
              {r.status !== "cancelled" && r.status !== "no_show" && (
                <Button size="sm" variant="outline" onClick={() => { setSelectedReservation(null); onEdit(r); }} className="gap-1">
                  <Pencil className="h-3 w-3" /> Editar
                </Button>
              )}
              {r.status === "pending" && (
                <>
                  <Button size="sm" onClick={() => { onConfirm(r.id); setSelectedReservation(null); }} className="gap-1">
                    <Check className="h-3 w-3" /> Confirmar
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => { onCancel(r); setSelectedReservation(null); }} className="gap-1">
                    <X className="h-3 w-3" /> Recusar
                  </Button>
                </>
              )}
              {r.status === "confirmed" && (
                <>
                  <Button size="sm" variant="outline" onClick={() => { onCheckIn(r.id); setSelectedReservation(null); }} className="gap-1">
                    <UserCheck className="h-3 w-3" /> Check-in
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => { onCancel(r); setSelectedReservation(null); }} className="gap-1">
                    <X className="h-3 w-3" /> Cancelar
                  </Button>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border p-0.5">
            <Button
              size="sm"
              variant={viewMode === "weekly" ? "default" : "ghost"}
              onClick={() => setViewMode("weekly")}
              className="h-8 rounded-md px-3 text-xs"
            >
              Semanal
            </Button>
            <Button
              size="sm"
              variant={viewMode === "monthly" ? "default" : "ghost"}
              onClick={() => setViewMode("monthly")}
              className="h-8 rounded-md px-3 text-xs"
            >
              Mensal
            </Button>
          </div>
          <Button size="sm" variant="outline" onClick={goToday} className="h-8 text-xs">
            Hoje
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" onClick={() => navigate(-1)} className="h-8 w-8">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[180px] text-center text-sm font-medium capitalize">
            {periodLabel}
          </span>
          <Button size="icon" variant="ghost" onClick={() => navigate(1)} className="h-8 w-8">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {renderLegend()}
      </div>

      {/* Calendar */}
      {viewMode === "weekly" ? renderWeekly() : renderMonthly()}

      {/* Empty state */}
      {visibleReservations.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          Nenhuma reserva ativa neste período.
        </div>
      )}

      {/* Detail dialog */}
      {renderDetailDialog()}
    </div>
  );
};

export default ReservationAgenda;
