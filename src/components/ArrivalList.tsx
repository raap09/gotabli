import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CalendarDays, Clock, Users, UserCheck, XCircle, Search } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type ReservationRow = Tables<"reservations">;

interface ArrivalListProps {
  reservations: ReservationRow[];
  onUpdate: () => void;
}

const ArrivalList = ({ reservations, onUpdate }: ArrivalListProps) => {
  const [search, setSearch] = useState("");
  const today = new Date().toISOString().split("T")[0];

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
          {filtered.map((r) => (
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
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{r.guest_name}</span>
                    {r.status === "checked_in" ? (
                      <Badge variant="default" className="gap-1 bg-green-600">
                        <UserCheck className="h-3 w-3" /> Check-in
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Confirmada</Badge>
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
                  </div>
                  {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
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
          ))}
        </div>
      )}
    </div>
  );
};

export default ArrivalList;
