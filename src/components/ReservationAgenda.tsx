import { useState, useMemo, useEffect } from "react";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, addWeeks, subWeeks, addMonths, subMonths, isToday, isSameMonth } from "date-fns";
import { parseLocalDate } from "@/lib/utils";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  ChevronLeft, ChevronRight, CalendarDays, Clock, Users, Pencil, Check, X,
  UserCheck, XCircle, Search, AlertTriangle, Tag, MapPin, Copy, Link2,
} from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;
type CustomerRow = Tables<"customers">;
type EnvironmentRow = Tables<"environments">;
type ViewMode = "weekly" | "monthly";

const statusConfig: Record<string, { label: string; color: string; dot: string }> = {
  pending: { label: "A confirmar", color: "bg-amber-100 text-amber-800 border-amber-400/50 dark:bg-amber-900/30 dark:text-amber-300", dot: "bg-amber-500" },
  confirmed: { label: "Confirmada", color: "bg-emerald-100 text-emerald-800 border-emerald-400/50 dark:bg-emerald-900/30 dark:text-emerald-300", dot: "bg-emerald-500" },
  checked_in: { label: "Check-in", color: "bg-blue-100 text-blue-900 border-blue-400/50 dark:bg-blue-900/30 dark:text-blue-300", dot: "bg-blue-600" },
  late: { label: "Atrasado", color: "bg-red-100 text-red-800 border-red-400/50 dark:bg-red-900/30 dark:text-red-300", dot: "bg-red-500" },
};

interface ReservationAgendaProps {
  reservations: ReservationRow[];
  restaurantId: string;
  noShowToleranceMinutes?: number;
  onConfirm: (id: string) => void;
  onCancel: (reservation: ReservationRow) => void;
  onCheckIn: (id: string) => void;
  onNoShow: (id: string) => void;
  onEdit: (reservation: ReservationRow) => void;
  onUpdate: () => void;
  publicUrl?: string | null;
  onCopyLink?: () => void;
}

const ReservationAgenda = ({
  reservations, restaurantId, noShowToleranceMinutes = 15, onConfirm, onCancel, onCheckIn, onNoShow, onEdit, onUpdate,
  publicUrl, onCopyLink,
}: ReservationAgendaProps) => {
  const [viewMode, setViewMode] = useState<ViewMode>("weekly");
  const [anchor, setAnchor] = useState(new Date());
  const [selectedReservation, setSelectedReservation] = useState<ReservationRow | null>(null);
  const isFromWaitlist = (r: ReservationRow) =>
    (r.source as string) === "waitlist" || r.source_details === "fila_inteligente" || !!(r as any).waitlist_entry_id;
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [environments, setEnvironments] = useState<EnvironmentRow[]>([]);

  useEffect(() => {
    if (!restaurantId) return;
    Promise.all([
      supabase.from("customers").select("*").eq("restaurant_id", restaurantId),
      supabase.from("environments").select("*").eq("restaurant_id", restaurantId),
    ]).then(([{ data: c }, { data: e }]) => {
      setCustomers(c ?? []);
      setEnvironments(e ?? []);
    });
  }, [restaurantId]);

  const envName = (id: string | null | undefined) =>
    id ? environments.find((e) => e.id === id)?.name : null;

  const getCustomerByPhone = (phone: string | null): CustomerRow | undefined => {
    if (!phone) return undefined;
    const normalized = phone.replace(/\D/g, "");
    return customers.find((c) => c.phone?.replace(/\D/g, "") === normalized);
  };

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

  // ─── Late detection ───
  const isLate = (r: ReservationRow): boolean => {
    if (r.status !== "confirmed") return false;
    const today = format(new Date(), "yyyy-MM-dd");
    if (r.date !== today) return false;
    const [hh, mm] = r.time_slot.split(":").map(Number);
    if (isNaN(hh) || isNaN(mm)) return false;
    const slotTime = new Date();
    slotTime.setHours(hh, mm, 0, 0);
    const deadline = new Date(slotTime.getTime() + noShowToleranceMinutes * 60 * 1000);
    return new Date() > deadline;
  };

  const cfg = (status: string, reservation?: ReservationRow) => {
    if (reservation && isLate(reservation)) return statusConfig.late;
    return statusConfig[status] || statusConfig.pending;
  };

  const todayKey = format(new Date(), "yyyy-MM-dd");
  const isTodayInView = days.some((d) => isToday(d));
  const todayReservations = reservationsByDate.get(todayKey) || [];
  const todayWaiting = todayReservations.filter((r) => r.status === "confirmed" && !isLate(r));
  const todayLate = todayReservations.filter((r) => isLate(r));
  const todayCheckedIn = todayReservations.filter((r) => r.status === "checked_in");
  const todayPending = todayReservations.filter((r) => r.status === "pending");

  const filterFn = (r: ReservationRow) =>
    r.guest_name.toLowerCase().includes(search.toLowerCase()) ||
    r.guest_phone?.includes(search);

  // ─── Day stats helper ───
  const getDayStats = (dateKey: string) => {
    const dayRes = reservationsByDate.get(dateKey) || [];
    const people = dayRes.reduce((sum, r) => sum + r.people_count, 0);
    const pending = dayRes.filter((r) => r.status === "pending").length;
    return { people, pending, count: dayRes.length };
  };

  // ─── Arrival card ───
  const renderArrivalCard = (r: ReservationRow) => {
    const customer = getCustomerByPhone(r.guest_phone);
    const visitCount = customer?.total_reservations ?? 0;
    const noShowCount = customer?.total_no_shows ?? 0;
    const tags = customer?.tags ?? [];
    const prefEnv = envName(r.preferred_environment_id) || envName(customer?.preferred_environment_id);
    const isCheckedIn = r.status === "checked_in";
    const late = isLate(r);
    const c = cfg(r.status, r);

    return (
      <Card
        key={r.id}
        className={`transition-all ${isCheckedIn ? "border-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/10" : late ? "border-red-500/40 bg-red-50/30 dark:bg-red-950/10" : ""}`}
      >
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold truncate">{r.guest_name}</span>
              <Badge className={`text-[10px] px-1.5 py-0 ${c.color}`}>{c.label}</Badge>
              {isFromWaitlist(r) && (
                <span
                  title="Acomodado via Fila de Espera"
                  className="shrink-0 inline-flex items-center rounded-full border border-[#D84315]/40 bg-[#D84315]/10 px-2 py-0.5 text-[10px] font-medium text-[#D84315]"
                >
                  Via Fila
                </span>
              )}
              {visitCount > 1 && (
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {visitCount}ª visita
                </span>
              )}
              {noShowCount > 0 && (
                <span className="shrink-0 flex items-center gap-0.5 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {noShowCount} no-show{noShowCount > 1 ? "s" : ""}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{r.time_slot}</span>
              <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{r.people_count}p</span>
              {r.guest_phone && <span className="text-xs">{r.guest_phone}</span>}
              {prefEnv ? (
                <span className="flex items-center gap-1 text-xs text-primary">
                  <MapPin className="h-3 w-3" />{prefEnv}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-xs text-muted-foreground/60">
                  <MapPin className="h-3 w-3" />Sem preferência de ambiente
                </span>
              )}
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    <Tag className="h-2 w-2" />{tag}
                  </span>
                ))}
                {tags.length > 3 && <span className="text-[10px] text-muted-foreground">+{tags.length - 3}</span>}
              </div>
            )}
            {(r.notes || customer?.notes) && (
              <div className="text-xs text-muted-foreground/80 space-y-0.5">
                {r.notes && <p>💬 {r.notes}</p>}
                {customer?.notes && <p className="italic">📝 {customer.notes}</p>}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {r.status === "pending" && (
              <>
                <Button size="sm" onClick={() => onConfirm(r.id)} className="gap-1">
                  <Check className="h-3 w-3" /> Confirmar
                </Button>
                <Button size="sm" variant="destructive" onClick={() => onCancel(r)} className="gap-1">
                  <X className="h-3 w-3" /> Recusar
                </Button>
              </>
            )}
            {r.status === "confirmed" && (
              <>
                <Button size="sm" onClick={() => onCheckIn(r.id)} className="gap-1">
                  <UserCheck className="h-3 w-3" /> Check-in
                </Button>
                <Button size="sm" variant="outline" onClick={() => onNoShow(r.id)} className="gap-1 text-destructive hover:text-destructive">
                  <XCircle className="h-3 w-3" /> No-show
                </Button>
              </>
            )}
            {isCheckedIn && r.checked_in_at && (
              <span className="flex items-center gap-1 text-xs text-emerald-600">
                <UserCheck className="h-3.5 w-3.5" />
                {format(new Date(r.checked_in_at), "HH:mm")}
              </span>
            )}
            <Button size="sm" variant="ghost" onClick={() => onEdit(r)} className="gap-1 h-8 w-8 p-0">
              <Pencil className="h-3 w-3" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  // ─── Calendar chip ───
  const renderReservationChip = (r: ReservationRow, compact = false) => {
    const c = cfg(r.status, r);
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

  // ─── Weekly view ───
  const renderWeekly = () => (
    <div className="space-y-0">
      <div className="grid gap-2 sm:gap-3 grid-cols-2 sm:grid-cols-4 md:grid-cols-7">
        {days.map((day) => {
          const key = format(day, "yyyy-MM-dd");
          const dayReservations = reservationsByDate.get(key) || [];
          const today = isToday(day);
          const stats = getDayStats(key);

          return (
            <div
              key={key}
              className={`min-h-[130px] rounded-lg border p-2 transition-colors ${
                today
                  ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                  : "bg-card"
              }`}
            >
              {/* Day header */}
              <div className="mb-2 text-center">
                <div className={`text-[10px] uppercase font-medium ${today ? "text-primary" : "text-muted-foreground"}`}>
                  {format(day, "EEE", { locale: ptBR })}
                </div>
                <div className="flex items-center justify-center gap-1 mt-0.5">
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${
                    today ? "bg-primary text-primary-foreground" : ""
                  }`}>
                    {format(day, "d")}
                  </span>
                  {today && (
                    <Badge variant="default" className="text-[9px] px-1.5 py-0 h-4 leading-none">
                      Hoje
                    </Badge>
                  )}
                </div>

                {/* Day stats */}
                {stats.count > 0 && (
                  <div className="flex items-center justify-center gap-2 mt-1.5 text-[10px]">
                    <span className="flex items-center gap-0.5 text-emerald-600 font-medium">
                      <Users className="h-2.5 w-2.5" />{stats.people}
                    </span>
                    {stats.pending > 0 && (
                      <span className="flex items-center gap-0.5 text-amber-600 font-medium">
                        <Clock className="h-2.5 w-2.5" />{stats.pending}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Reservations */}
              <div className="space-y-1">
                {today ? (
                  <p className="text-center text-[10px] text-primary font-medium">
                    {dayReservations.length} reserva{dayReservations.length !== 1 ? "s" : ""} ↓
                  </p>
                ) : (
                  <>
                    {dayReservations.map((r) => renderReservationChip(r))}
                    {dayReservations.length === 0 && (
                      <p className="mt-2 text-center text-[10px] text-muted-foreground/40">—</p>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Today's arrival list */}
      {isTodayInView && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-semibold">
              Hoje — {format(new Date(), "dd/MM/yyyy")}
            </h3>
            <div className="flex items-center gap-2">
              {todayLate.length > 0 && (
                <Badge variant="outline" className="border-red-400/50 text-red-700 gap-1">
                  <AlertTriangle className="h-3 w-3" />{todayLate.length} atrasado{todayLate.length > 1 ? "s" : ""}
                </Badge>
              )}
              {todayPending.length > 0 && (
                <Badge variant="outline" className="border-amber-400/50 text-amber-700 gap-1">
                  <Clock className="h-3 w-3" />{todayPending.length} pendente{todayPending.length > 1 ? "s" : ""}
                </Badge>
              )}
              <Badge variant="outline">{todayWaiting.length} aguardando</Badge>
              <Badge variant="secondary" className="gap-1">
                <UserCheck className="h-3 w-3" />{todayCheckedIn.length}
              </Badge>
            </div>
          </div>

          {todayReservations.length > 3 && (
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou telefone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
          )}

          {todayReservations.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-muted-foreground">Nenhuma reserva para hoje.</p>
              {publicUrl && onCopyLink && (
                <Button variant="outline" onClick={onCopyLink} className="gap-1.5">
                  <Copy className="h-3.5 w-3.5" /> Divulgar link de reservas
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {todayReservations.filter(filterFn).map((r) => renderArrivalCard(r))}
              {todayReservations.filter(filterFn).length === 0 && search && (
                <div className="py-6 text-center text-muted-foreground">
                  Nenhum resultado para "{search}".
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );

  // ─── Monthly view ───
  const renderMonthly = () => {
    const weeks: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    return (
      <div className="overflow-hidden rounded-lg border">
        <div className="grid grid-cols-7 border-b bg-muted/30">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
            <div key={d} className="p-2 text-center text-xs font-medium text-muted-foreground">{d}</div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b last:border-b-0">
            {week.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const dayReservations = reservationsByDate.get(key) || [];
              const today = isToday(day);
              const inMonth = isSameMonth(day, anchor);
              const stats = getDayStats(key);
              return (
                <div
                  key={key}
                  className={`min-h-[90px] border-r p-1.5 last:border-r-0 ${
                    today ? "bg-primary/5 ring-1 ring-inset ring-primary/20" : !inMonth ? "bg-muted/20" : "bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className={`text-xs ${
                      today ? "font-bold text-primary" : !inMonth ? "text-muted-foreground/40" : "text-muted-foreground"
                    }`}>
                      {format(day, "d")}
                      {today && <span className="ml-1 text-[9px] font-medium">Hoje</span>}
                    </div>
                    {stats.count > 0 && (
                      <div className="flex items-center gap-1 text-[9px]">
                        <span className="text-emerald-600">{stats.people}p</span>
                        {stats.pending > 0 && <span className="text-amber-600">{stats.pending}⏳</span>}
                      </div>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {dayReservations.slice(0, 3).map((r) => renderReservationChip(r, true))}
                    {dayReservations.length > 3 && (
                      <p className="text-center text-[10px] text-muted-foreground">+{dayReservations.length - 3} mais</p>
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

  // ─── Legend ───
  const renderLegend = () => (
    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
      {Object.entries(statusConfig).map(([key, val]) => (
        <div key={key} className="flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-full ${val.dot}`} />
          <span>{val.label}</span>
        </div>
      ))}
    </div>
  );

  // ─── Detail dialog ───
  const renderDetailDialog = () => {
    if (!selectedReservation) return null;
    const r = selectedReservation;
    const c = cfg(r.status, r);
    const customer = getCustomerByPhone(r.guest_phone);

    return (
      <Dialog open={!!selectedReservation} onOpenChange={(open) => { if (!open) setSelectedReservation(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif">Detalhes da Reserva</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-lg font-semibold">{r.guest_name}</span>
              <Badge className={c.color}>{c.label}</Badge>
              {isFromWaitlist(r) && (
                <span
                  title="Acomodado via Fila de Espera"
                  className="inline-flex items-center rounded-full border border-[#D84315]/40 bg-[#D84315]/10 px-2 py-0.5 text-[10px] font-medium text-[#D84315]"
                >
                  Via Fila
                </span>
              )}
              {customer && customer.total_reservations > 1 && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {customer.total_reservations}ª visita
                </span>
              )}
              {customer && customer.total_no_shows > 0 && (
                <span className="flex items-center gap-0.5 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {customer.total_no_shows} no-show{customer.total_no_shows > 1 ? "s" : ""}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/50 p-3">
              <div className="flex items-center gap-1.5 text-sm">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
                {format(parseLocalDate(r.date), "dd/MM/yyyy")}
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
            {(envName(r.preferred_environment_id) || envName(customer?.preferred_environment_id)) ? (
              <p className="flex items-center gap-1.5 text-sm text-primary">
                <MapPin className="h-3.5 w-3.5" />
                {envName(r.preferred_environment_id) || envName(customer?.preferred_environment_id)}
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground/60">
                <MapPin className="h-3.5 w-3.5" />
                Sem preferência de ambiente
              </p>
            )}
            {r.guest_phone && <p className="text-sm text-muted-foreground">📞 {r.guest_phone}</p>}
            {r.guest_email && <p className="text-sm text-muted-foreground">✉️ {r.guest_email}</p>}
            {r.notes && <p className="text-sm text-muted-foreground">💬 {r.notes}</p>}
            {customer?.notes && <p className="text-sm text-muted-foreground italic">📝 {customer.notes}</p>}
            {customer?.tags && customer.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {customer.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    <Tag className="h-2 w-2" />{tag}
                  </span>
                ))}
              </div>
            )}
            {isFromWaitlist(r) && (
              <div className="rounded-lg border border-[#D84315]/30 bg-[#D84315]/5 p-3 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#D84315]">Origem</p>
                <p className="text-sm text-foreground">Fila de Espera</p>
                {(r as any).waitlist_entry_id && (
                  <p className="text-[11px] font-mono text-muted-foreground break-all">
                    Entry: {(r as any).waitlist_entry_id}
                  </p>
                )}
              </div>
            )}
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
                  <Button size="sm" onClick={() => { onCheckIn(r.id); setSelectedReservation(null); }} className="gap-1">
                    <UserCheck className="h-3 w-3" /> Check-in
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => { onNoShow(r.id); setSelectedReservation(null); }} className="gap-1 text-destructive hover:text-destructive">
                    <XCircle className="h-3 w-3" /> No-show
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
        <div className="py-12 text-center space-y-3">
          <p className="text-muted-foreground">Nenhuma reserva ativa neste período.</p>
          {publicUrl && onCopyLink && (
            <Button variant="outline" onClick={onCopyLink} className="gap-1.5">
              <Copy className="h-3.5 w-3.5" /> Divulgar link de reservas
            </Button>
          )}
        </div>
      )}

      {/* Detail dialog */}
      {renderDetailDialog()}
    </div>
  );
};

export default ReservationAgenda;
