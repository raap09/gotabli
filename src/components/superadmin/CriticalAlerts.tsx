import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CircleAlert, TrendingDown, CalendarX, LogOut } from "lucide-react";
import type { CriticalAlert } from "@/hooks/useSuperAdminIntelligence";

const alertIcons: Record<string, React.ReactNode> = {
  no_login: <LogOut className="h-4 w-4" />,
  reservation_drop: <TrendingDown className="h-4 w-4" />,
  high_cancellation: <CircleAlert className="h-4 w-4" />,
  no_reservation: <CalendarX className="h-4 w-4" />,
};

const CriticalAlerts = ({ alerts }: { alerts: CriticalAlert[] }) => {
  if (alerts.length === 0) {
    return (
      <Card className="border-accent/30 bg-accent/5">
        <CardContent className="flex items-center gap-3 p-5">
          <span className="text-accent text-lg">✅</span>
          <p className="text-sm font-medium text-accent">Nenhum alerta crítico hoje</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-destructive/30">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-serif">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Alertas Críticos Hoje
          <Badge variant="destructive" className="text-[10px]">{alerts.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {alerts.slice(0, 10).map((alert, i) => (
            <div
              key={`${alert.restaurantId}-${alert.type}-${i}`}
              className="flex items-center justify-between rounded-lg border border-destructive/10 bg-destructive/5 p-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-destructive">{alertIcons[alert.type] ?? <AlertTriangle className="h-4 w-4" />}</span>
                <div>
                  <p className="text-sm font-medium">{alert.restaurantName}</p>
                  <p className="text-xs text-muted-foreground">{alert.reason}</p>
                </div>
              </div>
            </div>
          ))}
          {alerts.length > 10 && (
            <p className="text-center text-xs text-muted-foreground pt-1">
              +{alerts.length - 10} alertas adicionais
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default CriticalAlerts;
