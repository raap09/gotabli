import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Clock, Users, UserCheck, XCircle, Search, AlertTriangle, Tag, MapPin } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;
type CustomerRow = Tables<"customers">;
type EnvironmentRow = Tables<"environments">;

interface ArrivalListProps {
  reservations: ReservationRow[];
  restaurantId: string;
  onUpdate: () => void;
}

const ArrivalList = ({ reservations, restaurantId, onUpdate }: ArrivalListProps) => {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [environments, setEnvironments] = useState<EnvironmentRow[]>([]);
  const today = new Date().toISOString().split("T")[0];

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

  // Only confirmed (waiting) arrivals — no checked_in, no no_show
  const waiting = reservations
    .filter((r) => r.date === today && r.status === "confirmed")
    .sort((a, b) => a.time_slot.localeCompare(b.time_slot));

  // Already checked in
  const checkedIn = reservations
    .filter((r) => r.date === today && r.status === "checked_in")
    .sort((a, b) => {
      // Sort by check-in time, most recent first
      const aTime = a.checked_in_at ?? "";
      const bTime = b.checked_in_at ?? "";
      return bTime.localeCompare(aTime);
    });

  const allArrivals = [...waiting, ...checkedIn];

  const filterFn = (r: ReservationRow) =>
    r.guest_name.toLowerCase().includes(search.toLowerCase()) ||
    r.guest_phone?.includes(search);

  const filteredWaiting = waiting.filter(filterFn);
  const filteredCheckedIn = checkedIn.filter(filterFn);

  const handleCheckIn = async (id: string) => {
    const { error } = await supabase
      .from("reservations")
      .update({ status: "checked_in" as const, checked_in_at: new Date().toISOString() } as any)
      .eq("id", id);
    if (error) {
      toast.error("Erro ao registrar check-in");
    } else {
      toast.success("Check-in registrado!");
      onUpdate();
    }
  };

  const handleNoShow = async (id: string) => {
    const { error } = await supabase
      .from("reservations")
      .update({ status: "no_show" as const } as any)
      .eq("id", id);
    if (error) {
      toast.error("Erro ao registrar no-show");
    } else {
      toast.success("No-show registrado");
      onUpdate();
    }
  };

  const renderCard = (r: ReservationRow, showActions: boolean) => {
    const customer = getCustomerByPhone(r.guest_phone);
    const visitCount = customer?.total_reservations ?? 0;
    const noShowCount = customer?.total_no_shows ?? 0;
    const tags = customer?.tags ?? [];
    const prefEnv = envName(r.preferred_environment_id) || envName(customer?.preferred_environment_id);
    const isCheckedIn = r.status === "checked_in";

    return (
      <Card
        key={r.id}
        className={isCheckedIn ? "border-green-500/30 bg-green-50/30 dark:bg-green-950/10" : ""}
      >
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Left: guest info */}
          <div className="min-w-0 flex-1 space-y-1.5">
            {/* Row 1: Name + status badges */}
            <div className="flex items-center gap-2">
              <span className="font-semibold truncate">{r.guest_name}</span>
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

            {/* Row 2: Time, people, phone, environment */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />{r.time_slot}
              </span>
              <span className="flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />{r.people_count}p
              </span>
              {r.guest_phone && <span className="text-xs">{r.guest_phone}</span>}
              {prefEnv && (
                <span className="flex items-center gap-1 text-xs text-primary">
                  <MapPin className="h-3 w-3" />{prefEnv}
                </span>
              )}
            </div>

            {/* Row 3: Tags (compact) */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-0.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                  >
                    <Tag className="h-2 w-2" />{tag}
                  </span>
                ))}
                {tags.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">+{tags.length - 3}</span>
                )}
              </div>
            )}

            {/* Row 4: Notes (reservation + customer) */}
            {(r.notes || customer?.notes) && (
              <div className="text-xs text-muted-foreground/80 space-y-0.5">
                {r.notes && <p>💬 {r.notes}</p>}
                {customer?.notes && <p className="italic">📝 {customer.notes}</p>}
              </div>
            )}
          </div>

          {/* Right: actions */}
          <div className="flex shrink-0 items-center gap-2">
            {showActions && r.status === "confirmed" && (
              <>
                <Button size="sm" onClick={() => handleCheckIn(r.id)} className="gap-1">
                  <UserCheck className="h-3 w-3" /> Check-in
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleNoShow(r.id)}
                  className="gap-1 text-destructive hover:text-destructive"
                >
                  <XCircle className="h-3 w-3" /> No-show
                </Button>
              </>
            )}
            {isCheckedIn && r.checked_in_at && (
              <span className="flex items-center gap-1 text-xs text-green-600">
                <UserCheck className="h-3.5 w-3.5" />
                {format(new Date(r.checked_in_at), "HH:mm")}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold">
          Chegadas — {format(new Date(), "dd/MM/yyyy")}
        </h2>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{waiting.length} aguardando</Badge>
          <Badge variant="secondary" className="gap-1">
            <UserCheck className="h-3 w-3" />{checkedIn.length}
          </Badge>
        </div>
      </div>

      {/* Search */}
      {allArrivals.length > 3 && (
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

      {allArrivals.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          Nenhuma chegada prevista para hoje.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: Waiting (confirmed) */}
          {filteredWaiting.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Aguardando chegada ({filteredWaiting.length})
              </h3>
              <div className="space-y-2">
                {filteredWaiting.map((r) => renderCard(r, true))}
              </div>
            </div>
          )}

          {/* Section 2: Checked in */}
          {filteredCheckedIn.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Já fizeram check-in ({filteredCheckedIn.length})
              </h3>
              <div className="space-y-2">
                {filteredCheckedIn.map((r) => renderCard(r, false))}
              </div>
            </div>
          )}

          {/* Empty search result */}
          {filteredWaiting.length === 0 && filteredCheckedIn.length === 0 && search && (
            <div className="py-8 text-center text-muted-foreground">
              Nenhum resultado para "{search}".
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ArrivalList;
