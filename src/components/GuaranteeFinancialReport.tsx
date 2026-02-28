import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Download, Shield, ArrowUpRight, ArrowDownRight, Minus, ChevronLeft, ChevronRight } from "lucide-react";
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  restaurantId: string;
}

interface GuaranteeTx {
  id: string;
  reservation_id: string;
  amount_cents: number;
  status: string;
  currency: string;
  hold_at: string | null;
  captured_at: string | null;
  voided_at: string | null;
  released_at: string | null;
  capture_reason: string | null;
  release_reason: string | null;
  created_at: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: typeof ArrowUpRight }> = {
  hold: { label: "Retido", color: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300", icon: Minus },
  captured: { label: "Capturado", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300", icon: ArrowUpRight },
  voided: { label: "Estornado", color: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300", icon: ArrowDownRight },
  released: { label: "Liberado", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300", icon: ArrowDownRight },
};

const formatCurrency = (cents: number) =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

export default function GuaranteeFinancialReport({ restaurantId }: Props) {
  const [transactions, setTransactions] = useState<GuaranteeTx[]>([]);
  const [reservationNames, setReservationNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [policyEnabled, setPolicyEnabled] = useState<boolean | null>(null);

  const selectedMonth = useMemo(() => subMonths(new Date(), monthOffset), [monthOffset]);
  const monthStart = startOfMonth(selectedMonth).toISOString();
  const monthEnd = endOfMonth(selectedMonth).toISOString();

  // Check if guarantee policy is enabled
  useEffect(() => {
    supabase
      .from("guarantee_policies")
      .select("is_enabled")
      .eq("restaurant_id", restaurantId)
      .maybeSingle()
      .then(({ data }) => setPolicyEnabled(data?.is_enabled ?? false));
  }, [restaurantId]);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("guarantee_transactions")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .gte("created_at", monthStart)
        .lte("created_at", monthEnd)
        .order("created_at", { ascending: false });

      const txs = (data ?? []) as GuaranteeTx[];
      setTransactions(txs);

      // Fetch guest names
      if (txs.length > 0) {
        const ids = [...new Set(txs.map((t) => t.reservation_id))];
        const { data: reservations } = await supabase
          .from("reservations")
          .select("id, guest_name")
          .in("id", ids);
        const map: Record<string, string> = {};
        (reservations ?? []).forEach((r) => { map[r.id] = r.guest_name; });
        setReservationNames(map);
      }
      setLoading(false);
    };
    fetch();
  }, [restaurantId, monthStart, monthEnd]);

  const filtered = useMemo(
    () => statusFilter === "all" ? transactions : transactions.filter((t) => t.status === statusFilter),
    [transactions, statusFilter]
  );

  const summary = useMemo(() => {
    const s = { hold: 0, captured: 0, voided: 0, released: 0, total: 0 };
    transactions.forEach((t) => {
      s.total += t.amount_cents;
      if (t.status in s) (s as any)[t.status] += t.amount_cents;
    });
    return s;
  }, [transactions]);

  // Hide entirely if policy not enabled and no historical transactions
  if (policyEnabled === false && transactions.length === 0) return null;
  if (policyEnabled === null) return null;

  const exportCSV = () => {
    const header = "Data,Cliente,Valor,Status,Motivo\n";
    const rows = filtered.map((t) => {
      const date = format(new Date(t.created_at), "dd/MM/yyyy HH:mm");
      const name = reservationNames[t.reservation_id] || "-";
      const value = (t.amount_cents / 100).toFixed(2);
      const status = statusConfig[t.status]?.label || t.status;
      const reason = t.capture_reason || t.release_reason || "-";
      return `${date},"${name}",${value},${status},${reason}`;
    }).join("\n");

    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `garantias-${format(selectedMonth, "yyyy-MM")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const monthLabel = format(selectedMonth, "MMMM yyyy", { locale: ptBR });

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-lg font-serif">
            <Shield className="h-5 w-5 text-primary" />
            Relatório Financeiro de Garantias
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonthOffset((p) => p + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[120px] text-center text-sm font-medium capitalize">{monthLabel}</span>
            <Button variant="ghost" size="icon" className="h-8 w-8" disabled={monthOffset === 0} onClick={() => setMonthOffset((p) => p - 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Retido (ativo)</p>
            <p className="text-lg font-bold text-blue-600">{formatCurrency(summary.hold)}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Capturado (no-show)</p>
            <p className="text-lg font-bold text-red-600">{formatCurrency(summary.captured)}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Estornado</p>
            <p className="text-lg font-bold text-amber-600">{formatCurrency(summary.voided)}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Liberado (check-in)</p>
            <p className="text-lg font-bold text-emerald-600">{formatCurrency(summary.released)}</p>
          </div>
        </div>

        {/* Filters & export */}
        <div className="flex items-center gap-3">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Filtrar status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="hold">Retido</SelectItem>
              <SelectItem value="captured">Capturado</SelectItem>
              <SelectItem value="voided">Estornado</SelectItem>
              <SelectItem value="released">Liberado</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="ml-auto gap-1.5" onClick={exportCSV} disabled={filtered.length === 0}>
            <Download className="h-4 w-4" /> Exportar CSV
          </Button>
        </div>

        {/* Table */}
        {loading ? (
          <div className="h-32 animate-pulse rounded-lg bg-muted" />
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma transação de garantia neste período.</p>
        ) : (
          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Motivo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((t) => {
                  const cfg = statusConfig[t.status] || statusConfig.hold;
                  const Icon = cfg.icon;
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="text-sm whitespace-nowrap">
                        {format(new Date(t.created_at), "dd/MM/yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="font-medium">
                        {reservationNames[t.reservation_id] || "—"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {formatCurrency(t.amount_cents)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`gap-1 ${cfg.color}`}>
                          <Icon className="h-3 w-3" />
                          {cfg.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {t.capture_reason === "no_show" && "No-show"}
                        {t.capture_reason === "late_cancel" && "Cancelamento tardio"}
                        {t.release_reason === "checked_in" && "Check-in realizado"}
                        {t.release_reason === "admin_cancel" && "Cancelado pelo admin"}
                        {(t.status === "voided") && (t.release_reason || "Estorno")}
                        {!t.capture_reason && !t.release_reason && t.status === "hold" && "Aguardando"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-right">
          {filtered.length} transação(ões) • Total movimentado: {formatCurrency(summary.total)}
        </p>
      </CardContent>
    </Card>
  );
}
