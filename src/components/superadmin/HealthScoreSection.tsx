import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Heart, BarChart3 } from "lucide-react";
import type { RestaurantIntel } from "@/hooks/useSuperAdminIntelligence";

const statusConfig = {
  healthy: { label: "Saudável", color: "bg-accent text-accent-foreground" },
  at_risk: { label: "Em risco", color: "bg-warning text-warning-foreground" },
  inactive: { label: "Inativo", color: "bg-destructive text-destructive-foreground" },
};

const HealthScoreSection = ({ restaurantIntel, onViewTimeline }: { restaurantIntel: RestaurantIntel[]; onViewTimeline?: (restaurant: RestaurantIntel["restaurant"]) => void }) => {
  const [filter, setFilter] = useState("all");

  const filtered = restaurantIntel
    .filter((r) => filter === "all" || r.healthStatus === filter)
    .sort((a, b) => a.healthScore - b.healthScore);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base font-serif">
            <Heart className="h-4 w-4" /> Health Score por Restaurante
          </CardTitle>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="healthy">Saudáveis</SelectItem>
              <SelectItem value="at_risk">Em risco</SelectItem>
              <SelectItem value="inactive">Inativos</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhum restaurante neste filtro</p>
        ) : (
          <div className="space-y-2">
            {filtered.slice(0, 15).map((r) => {
              const cfg = statusConfig[r.healthStatus];
              return (
                <div key={r.restaurant.id} className="flex items-center gap-3 rounded-lg border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{r.restaurant.name}</span>
                      <Badge className={`text-[10px] ${cfg.color}`}>{cfg.label}</Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Progress value={r.healthScore} className="h-1.5 flex-1" />
                      <span className="text-xs font-semibold w-8 text-right">{r.healthScore}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
                      {r.hasLoginLast7d && <span>✓ Login 7d</span>}
                      {r.hasReservationLast7d && <span>✓ Reservas 7d</span>}
                      {r.hasAgenda && <span>✓ Agenda</span>}
                      {r.hasAutoConfirm && <span>✓ Auto-confirm</span>}
                    </div>
                  </div>
                  {onViewTimeline && (
                    <Button size="sm" variant="ghost" className="shrink-0 gap-1 text-xs" onClick={() => onViewTimeline(r.restaurant)}>
                      <BarChart3 className="h-3 w-3" /> Detalhes
                    </Button>
                  )}
                </div>
              );
            })}
            {filtered.length > 15 && (
              <p className="text-center text-xs text-muted-foreground pt-1">
                Mostrando 15 de {filtered.length}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default HealthScoreSection;
