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

  const arrivals = reservations
    .filter((r) => r.date === today && (r.status === "confirmed" || r.status === "checked_in"))
    .sort((a, b) => a.time_slot.localeCompare(b.time_slot));

  const filtered = arrivals.filter((r) =>
    r.guest_name.toLowerCase().includes(search.toLowerCase()) ||
    r.guest_phone?.includes(search)
  );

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-semibold">
          Chegadas de hoje — {format(new Date(), "dd/MM/yyyy")}
        </h2>
        <Badge variant="outline">{arrivals.length} reservas</Badge>
      </div>

      {arrivals.length > 3 && (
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

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {arrivals.length === 0
            ? "Nenhuma chegada prevista para hoje."
            : "Nenhum resultado encontrado."}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const customer = getCustomerByPhone(r.guest_phone);
            const visitCount = customer?.total_reservations ?? 0;
            const noShowCount = customer?.total_no_shows ?? 0;
            const tags = customer?.tags ?? [];

            return (
              <Card
                key={r.id}
                className={
                  r.status === "checked_in"
                    ? "border-green-400/50 bg-green-50/50 dark:bg-green-950/20"
                    : ""
                }
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{r.guest_name}</span>
                      {r.status === "checked_in" ? (
                        <Badge variant="default" className="gap-1 bg-green-600">
                          <UserCheck className="h-3 w-3" /> Check-in
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Confirmada</Badge>
                      )}
                      {/* Visit count indicator */}
                      {visitCount > 1 && (
                        <Badge variant="outline" className="gap-1 text-xs">
                          {visitCount}ª visita
                        </Badge>
                      )}
                      {/* No-show warning */}
                      {noShowCount > 0 && (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <AlertTriangle className="h-3 w-3" />
                          {noShowCount} no-show{noShowCount > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />{r.time_slot}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />{r.people_count}p
                      </span>
                      {r.guest_phone && <span>{r.guest_phone}</span>}
                      {envName(customer?.preferred_environment_id) && (
                        <span className="flex items-center gap-1 text-primary">
                          <MapPin className="h-3.5 w-3.5" />{envName(customer?.preferred_environment_id)}
                        </span>
                      )}
                    </div>
                    {/* Customer tags */}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-xs gap-1">
                            <Tag className="h-2.5 w-2.5" />{tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
                    {customer?.notes && (
                      <p className="text-xs text-muted-foreground italic">📝 {customer.notes}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {r.status === "confirmed" && (
                      <>
                        <Button size="sm" onClick={() => handleCheckIn(r.id)} className="gap-1">
                          <UserCheck className="h-3 w-3" /> Check-in
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleNoShow(r.id)}
                          className="gap-1"
                        >
                          <XCircle className="h-3 w-3" /> No-show
                        </Button>
                      </>
                    )}
                    {r.status === "checked_in" && r.checked_in_at && (
                      <span className="text-xs text-muted-foreground">
                        às {format(new Date(r.checked_in_at), "HH:mm")}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ArrivalList;
