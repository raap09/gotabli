import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Rocket } from "lucide-react";
import type { RestaurantIntel } from "@/hooks/useSuperAdminIntelligence";

const stageConfig = {
  new: { label: "Novo", color: "bg-destructive text-destructive-foreground" },
  activating: { label: "Ativando", color: "bg-warning text-warning-foreground" },
  almost_active: { label: "Quase ativo", color: "bg-primary text-primary-foreground" },
  active: { label: "Ativo", color: "bg-accent text-accent-foreground" },
};

const gapBadgeColors: Record<string, string> = {
  "Sem agenda": "border-destructive/40 text-destructive",
  "Sem mesas": "border-warning/40 text-warning",
  "Nunca criou reserva": "border-destructive/40 text-destructive",
  "Sem confirmação ativa": "border-muted-foreground/40 text-muted-foreground",
};

const OnboardingIntelligence = ({ restaurantIntel }: { restaurantIntel: RestaurantIntel[] }) => {
  const incomplete = restaurantIntel
    .filter((r) => r.onboardingScore < 100)
    .sort((a, b) => a.onboardingScore - b.onboardingScore);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-serif">
          <Rocket className="h-4 w-4" /> Onboarding Intelligence
          {incomplete.length > 0 && (
            <Badge variant="secondary" className="text-[10px]">{incomplete.length} pendentes</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {incomplete.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Todos os restaurantes completaram o onboarding 🎉
          </p>
        ) : (
          <div className="space-y-2">
            {incomplete.slice(0, 15).map((r) => {
              const cfg = stageConfig[r.onboardingStage];
              return (
                <div key={r.restaurant.id} className="rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{r.restaurant.name}</span>
                      <Badge className={`text-[10px] ${cfg.color}`}>{cfg.label}</Badge>
                    </div>
                    <span className="text-xs font-semibold">{r.onboardingScore}%</span>
                  </div>
                  <Progress value={r.onboardingScore} className="mt-2 h-1.5" />
                  {r.onboardingGaps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {r.onboardingGaps.map((gap) => (
                        <Badge
                          key={gap}
                          variant="outline"
                          className={`text-[10px] ${gapBadgeColors[gap] ?? ""}`}
                        >
                          {gap}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {incomplete.length > 15 && (
              <p className="text-center text-xs text-muted-foreground pt-1">
                Mostrando 15 de {incomplete.length}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default OnboardingIntelligence;
