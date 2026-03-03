import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Mail,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  AlertTriangle,
} from "lucide-react";
import { format, subDays } from "date-fns";
import { Link } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

interface CommunicationLog {
  id: string;
  reservation_id: string;
  restaurant_id: string;
  event_type: string;
  channel: string;
  recipient: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

const eventTypeLabels: Record<string, string> = {
  confirmation: "Confirmação de reserva",
  reconfirmation: "Reconfirmação / reenvio",
  cancellation: "Cancelamento de reserva",
  reminder: "Lembrete",
  reminder_1: "Lembrete 1 (informativo)",
  reminder_2: "Lembrete 2",
  reminder_interactive: "Lembrete interativo",
  reminder_confirmation: "Confirmação via lembrete",
  reminder_cancellation: "Cancelamento via lembrete",
  new_reservation_admin: "Notificação ao admin",
  cancellation_admin: "Cancelamento (admin)",
  modification: "Alteração de reserva",
  onboarding_step_1: "Onboarding #1",
  onboarding_step_2: "Onboarding #2",
  onboarding_step_3: "Onboarding #3",
};

const channelIcons: Record<string, React.ReactNode> = {
  email: <Mail className="h-4 w-4" />,
  whatsapp: <MessageSquare className="h-4 w-4" />,
};

const PAGE_SIZE = 50;

const SuperAdminCommunications = () => {
  const [logs, setLogs] = useState<CommunicationLog[]>([]);
  const [restaurants, setRestaurants] = useState<Tables<"restaurants">[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);

  // Filters
  const [filterRestaurant, setFilterRestaurant] = useState("all");
  const [filterChannel, setFilterChannel] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterEventType, setFilterEventType] = useState("all");
  const [filterPeriod, setFilterPeriod] = useState("30");
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase.from("restaurants").select("*").order("name").then(({ data }) => {
      setRestaurants(data ?? []);
    });
  }, []);

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      const since = subDays(new Date(), parseInt(filterPeriod)).toISOString();

      let query = supabase
        .from("communication_logs")
        .select("*", { count: "exact" })
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

      if (filterRestaurant !== "all") query = query.eq("restaurant_id", filterRestaurant);
      if (filterChannel !== "all") query = query.eq("channel", filterChannel);
      if (filterStatus !== "all") query = query.eq("status", filterStatus);
      if (filterEventType !== "all") query = query.eq("event_type", filterEventType);
      if (search) query = query.ilike("recipient", `%${search}%`);

      const { data, count, error } = await query;
      if (!error) {
        setLogs(data ?? []);
        setTotalCount(count ?? 0);
      }
      setLoading(false);
    };
    fetchLogs();
  }, [filterRestaurant, filterChannel, filterStatus, filterEventType, filterPeriod, search, page]);

  // Stats from current filtered set
  const stats = useMemo(() => {
    const sent = logs.filter((l) => l.status === "sent").length;
    const failed = logs.filter((l) => l.status === "failed").length;
    const emailCount = logs.filter((l) => l.channel === "email").length;
    const whatsappCount = logs.filter((l) => l.channel === "whatsapp").length;
    return {
      total: totalCount,
      sent,
      failed,
      failRate: logs.length > 0 ? Math.round((failed / logs.length) * 100) : 0,
      emailCount,
      whatsappCount,
    };
  }, [logs, totalCount]);

  const displayEventTypeByLogId = useMemo(() => {
    const byReservation = new Map<string, CommunicationLog[]>();

    logs.forEach((log) => {
      if (log.event_type !== "confirmation" || !log.reservation_id) return;
      const current = byReservation.get(log.reservation_id) ?? [];
      current.push(log);
      byReservation.set(log.reservation_id, current);
    });

    const result = new Map<string, string>();

    byReservation.forEach((items) => {
      const sorted = [...items].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
      sorted.forEach((item, index) => {
        if (index > 0) result.set(item.id, "reconfirmation");
      });
    });

    return result;
  }, [logs]);

  const restaurantName = (id: string) =>
    restaurants.find((r) => r.id === id)?.name ?? "—";

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  return (
    <div className="container py-12">
      <div className="mb-8 flex items-center gap-4">
        <Link to="/superadmin">
          <Button variant="ghost" size="icon" className="h-9 w-9">
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl font-bold">
            <ShieldCheck className="h-6 w-6 text-primary" />
            Comunicações — Debug
          </h1>
          <p className="text-sm text-muted-foreground">
            Análise agregada de entregas por restaurante
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total (período)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600">{stats.sent}</p>
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <CheckCircle2 className="h-3 w-3" /> Enviados (página)
            </p>
          </CardContent>
        </Card>
        <Card className={stats.failed > 0 ? "border-destructive/30" : ""}>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-destructive">{stats.failed}</p>
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <XCircle className="h-3 w-3" /> Falhas (página)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold">{stats.failRate}%</p>
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Taxa de falha
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Volume by channel */}
      <div className="mb-6 flex gap-4 text-sm">
        <span className="flex items-center gap-1.5 text-blue-600">
          <Mail className="h-4 w-4" /> {stats.emailCount} emails
        </span>
        <span className="flex items-center gap-1.5 text-green-600">
          <MessageSquare className="h-4 w-4" /> {stats.whatsappCount} WhatsApp
        </span>
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por destinatário..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            className="pl-9"
          />
        </div>
        <Select value={filterRestaurant} onValueChange={(v) => { setFilterRestaurant(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Restaurante" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos restaurantes</SelectItem>
            {restaurants.map((r) => (
              <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterPeriod} onValueChange={(v) => { setFilterPeriod(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
            <SelectItem value="365">Último ano</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterEventType} onValueChange={(v) => { setFilterEventType(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-[160px]">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos tipos</SelectItem>
            <SelectItem value="confirmation">Confirmação</SelectItem>
            <SelectItem value="cancellation">Cancelamento</SelectItem>
            <SelectItem value="reminder">Lembrete</SelectItem>
            <SelectItem value="onboarding_step_1">Onboarding #1</SelectItem>
            <SelectItem value="onboarding_step_2">Onboarding #2</SelectItem>
            <SelectItem value="onboarding_step_3">Onboarding #3</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterChannel} onValueChange={(v) => { setFilterChannel(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <SelectValue placeholder="Canal" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos canais</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="whatsapp">WhatsApp</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="sent">Enviado</SelectItem>
            <SelectItem value="failed">Falhou</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
      ) : logs.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          Nenhum registro encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <Card key={log.id} className={log.status === "failed" ? "border-destructive/30" : ""}>
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    log.channel === "email" ? "bg-blue-500/10 text-blue-600" : "bg-green-500/10 text-green-600"
                  }`}>
                    {channelIcons[log.channel] ?? <Mail className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={log.status === "sent" ? "default" : "destructive"}>
                        {log.status === "sent" ? "Enviado" : "Falhou"}
                      </Badge>
                      <Badge variant="outline">
                        {eventTypeLabels[displayEventTypeByLogId.get(log.id) ?? log.event_type] ?? (displayEventTypeByLogId.get(log.id) ?? log.event_type)}
                      </Badge>
                      <Badge variant="secondary" className="capitalize">
                        {log.channel}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{log.recipient}</p>
                    <p className="text-xs text-muted-foreground">
                      {restaurantName(log.restaurant_id)}
                    </p>
                    {log.error_message && (
                      <p className="text-xs text-destructive font-mono bg-destructive/5 rounded px-2 py-1">
                        {log.error_message}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                  <Clock className="h-3 w-3" />
                  {format(new Date(log.created_at), "dd/MM/yyyy HH:mm")}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Página {page + 1} de {totalPages} ({totalCount} registros)
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages - 1}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperAdminCommunications;
