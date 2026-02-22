import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle, TrendingDown, CalendarX, LogOut, CreditCard,
  Clock, CircleAlert, XCircle
} from "lucide-react";
import type { CriticalAlert } from "@/hooks/useSuperAdminIntelligence";
import type { FinancialKPIs } from "@/hooks/useSuperAdminFinancials";
import type { Tables } from "@/integrations/supabase/types";

interface Props {
  alerts: CriticalAlert[];
  financialKPIs: FinancialKPIs;
}

interface EnrichedAlert {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  severity: "critical" | "warning" | "info";
  category: string;
}

const StrategicAlerts = ({ alerts, financialKPIs }: Props) => {
  const enrichedAlerts: EnrichedAlert[] = [];

  // Financial alerts
  financialKPIs.trialsEndingSoon.forEach((t, i) => {
    enrichedAlerts.push({
      id: `trial-${i}`,
      icon: <Clock className="h-4 w-4" />,
      title: t.restaurant.name,
      description: `Trial expira em ${t.daysLeft} dia(s)`,
      severity: t.daysLeft <= 2 ? "critical" : "warning",
      category: "Trial",
    });
  });

  if (financialKPIs.paymentFailures > 0) {
    enrichedAlerts.push({
      id: "payment-failures",
      icon: <CreditCard className="h-4 w-4" />,
      title: "Falhas de Pagamento",
      description: `${financialKPIs.paymentFailures} cobrança(s) falharam`,
      severity: "critical",
      category: "Financeiro",
    });
  }

  if (financialKPIs.churnMonthlyAbsolute > 0) {
    enrichedAlerts.push({
      id: "churn-recent",
      icon: <XCircle className="h-4 w-4" />,
      title: "Churn Recente",
      description: `${financialKPIs.churnMonthlyAbsolute} cancelamento(s) nos últimos 30 dias (R$ ${(financialKPIs.churnRevenueLost / 100).toFixed(0)} perdidos)`,
      severity: financialKPIs.churnMonthlyAbsolute >= 3 ? "critical" : "warning",
      category: "Financeiro",
    });
  }

  // Operational alerts (from existing CriticalAlerts)
  const alertIcons: Record<string, React.ReactNode> = {
    no_login: <LogOut className="h-4 w-4" />,
    reservation_drop: <TrendingDown className="h-4 w-4" />,
    high_cancellation: <CircleAlert className="h-4 w-4" />,
    no_reservation: <CalendarX className="h-4 w-4" />,
  };

  const alertCategories: Record<string, string> = {
    no_login: "Engajamento",
    reservation_drop: "Operacional",
    high_cancellation: "Operacional",
    no_reservation: "Ativação",
  };

  alerts.forEach((alert, i) => {
    enrichedAlerts.push({
      id: `op-${alert.restaurantId}-${alert.type}-${i}`,
      icon: alertIcons[alert.type] ?? <AlertTriangle className="h-4 w-4" />,
      title: alert.restaurantName,
      description: alert.reason,
      severity: alert.type === "reservation_drop" ? "critical" : "warning",
      category: alertCategories[alert.type] ?? "Operacional",
    });
  });

  // Sort: critical first
  enrichedAlerts.sort((a, b) => {
    const order = { critical: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  const criticalCount = enrichedAlerts.filter(a => a.severity === "critical").length;
  const warningCount = enrichedAlerts.filter(a => a.severity === "warning").length;

  if (enrichedAlerts.length === 0) {
    return (
      <Card className="border-accent/30 bg-accent/5">
        <CardContent className="flex items-center gap-3 p-5">
          <span className="text-accent text-lg">✅</span>
          <p className="text-sm font-medium text-accent">Nenhum alerta estratégico hoje</p>
        </CardContent>
      </Card>
    );
  }

  const severityColors = {
    critical: "bg-destructive/5 border-destructive/20 text-destructive",
    warning: "bg-warning/5 border-warning/20 text-warning",
    info: "bg-muted border-muted-foreground/20 text-muted-foreground",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" /> Alertas Estratégicos
        </h3>
        {criticalCount > 0 && <Badge variant="destructive" className="text-[10px]">{criticalCount} críticos</Badge>}
        {warningCount > 0 && <Badge variant="secondary" className="text-[10px]">{warningCount} avisos</Badge>}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {enrichedAlerts.slice(0, 12).map(alert => (
          <Card key={alert.id} className={`${severityColors[alert.severity]} border`}>
            <CardContent className="flex items-start gap-3 p-3">
              <span className="mt-0.5 shrink-0">{alert.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{alert.title}</p>
                  <Badge variant="outline" className="text-[9px] shrink-0">{alert.category}</Badge>
                </div>
                <p className="text-xs opacity-80 mt-0.5">{alert.description}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {enrichedAlerts.length > 12 && (
        <p className="text-center text-xs text-muted-foreground">
          +{enrichedAlerts.length - 12} alertas adicionais
        </p>
      )}
    </div>
  );
};

export default StrategicAlerts;
