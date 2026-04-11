import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, TrendingDown, DollarSign, AlertTriangle, CheckCircle } from "lucide-react";
import { subDays, format } from "date-fns";

interface Props {
  restaurantId: string;
}

interface GuaranteeTx {
  id: string;
  reservation_id: string;
  amount_cents: number;
  status: string;
  created_at: string;
  capture_reason: string | null;
  release_reason: string | null;
}

interface Reservation {
  id: string;
  status: string;
  date: string;
  created_at: string;
}

const GuaranteeMetricsPanel = ({ restaurantId }: Props) => {
  const [transactions, setTransactions] = useState<GuaranteeTx[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [policyEnabled, setPolicyEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const [txRes, resRes, policyRes] = await Promise.all([
        supabase
          .from("guarantee_transactions")
          .select("id, reservation_id, amount_cents, status, created_at, capture_reason, release_reason")
          .eq("restaurant_id", restaurantId),
        supabase
          .from("reservations")
          .select("id, status, date, created_at")
          .eq("restaurant_id", restaurantId),
        supabase
          .from("guarantee_policies")
          .select("is_enabled")
          .eq("restaurant_id", restaurantId)
          .maybeSingle(),
      ]);
      setTransactions(txRes.data ?? []);
      setReservations(resRes.data ?? []);
      setPolicyEnabled(policyRes.data?.is_enabled ?? false);
      setLoading(false);
    };
    fetch();
  }, [restaurantId]);

  const metrics = useMemo(() => {
    if (transactions.length === 0 && reservations.length === 0) return null;

    const now = new Date();
    const d90 = subDays(now, 90);

    // Reservation IDs that have guarantee
    const guaranteeReservationIds = new Set(transactions.map(t => t.reservation_id));

    // All reservations in last 90 days
    const recent = reservations.filter(r => new Date(r.created_at) >= d90);
    const recentWithGuarantee = recent.filter(r => guaranteeReservationIds.has(r.id));
    const recentWithout = recent.filter(r => !guaranteeReservationIds.has(r.id));

    // No-show rates
    const noShowWith = recentWithGuarantee.filter(r => r.status === "no_show").length;
    const noShowWithout = recentWithout.filter(r => r.status === "no_show").length;
    const rateWith = recentWithGuarantee.length > 0
      ? Math.round((noShowWith / recentWithGuarantee.length) * 100)
      : 0;
    const rateWithout = recentWithout.length > 0
      ? Math.round((noShowWithout / recentWithout.length) * 100)
      : 0;

    // Financial metrics from transactions
    const totalProtected = transactions
      .filter(t => t.status === "hold")
      .reduce((s, t) => s + t.amount_cents, 0);

    const totalCaptured = transactions
      .filter(t => t.status === "captured")
      .reduce((s, t) => s + t.amount_cents, 0);

    const totalReleased = transactions
      .filter(t => t.status === "released" || t.status === "voided")
      .reduce((s, t) => s + t.amount_cents, 0);

    const totalHolds = transactions.length;
    const activeHolds = transactions.filter(t => t.status === "hold").length;

    return {
      rateWith,
      rateWithout,
      noShowWith,
      noShowWithout,
      countWith: recentWithGuarantee.length,
      countWithout: recentWithout.length,
      totalProtected,
      totalCaptured,
      totalReleased,
      totalHolds,
      activeHolds,
    };
  }, [transactions, reservations]);

  if (loading) return null;
  if (!metrics) return null;
  if (!policyEnabled && metrics.totalHolds === 0) return null;

  const fmt = (cents: number) =>
    `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

  const reduction = metrics.rateWithout > 0
    ? Math.round(((metrics.rateWithout - metrics.rateWith) / metrics.rateWithout) * 100)
    : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Shield className="h-5 w-5 text-primary" />
        <h3 className="font-semibold text-lg">Métricas de Garantia</h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* No-show comparison */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingDown className="h-4 w-4 text-green-600" />
              <span className="text-sm text-muted-foreground">No-show com garantia</span>
            </div>
            <p className="text-2xl font-bold">{metrics.rateWith}%</p>
            <p className="text-xs text-muted-foreground mt-1">
              vs {metrics.rateWithout}% sem garantia
              {reduction !== null && reduction > 0 && (
                <span className="text-green-600 font-medium"> (↓{reduction}%)</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {metrics.noShowWith}/{metrics.countWith} com · {metrics.noShowWithout}/{metrics.countWithout} sem
            </p>
          </CardContent>
        </Card>

        {/* Active holds */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="h-4 w-4 text-blue-600" />
              <span className="text-sm text-muted-foreground">Valor protegido</span>
            </div>
            <p className="text-2xl font-bold">{fmt(metrics.totalProtected)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {metrics.activeHolds} hold{metrics.activeHolds !== 1 ? "s" : ""} ativo{metrics.activeHolds !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>

        {/* Captured */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-4 w-4 text-orange-500" />
              <span className="text-sm text-muted-foreground">Valor capturado</span>
            </div>
            <p className="text-2xl font-bold">{fmt(metrics.totalCaptured)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Cobrado por no-show / cancelamento tardio
            </p>
          </CardContent>
        </Card>

        {/* Released */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="text-sm text-muted-foreground">Valor devolvido</span>
            </div>
            <p className="text-2xl font-bold">{fmt(metrics.totalReleased)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Liberado após check-in ou cancelamento no prazo
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default GuaranteeMetricsPanel;
