import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Mail, MessageSquare, CheckCircle2, XCircle, Clock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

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
  confirmation: "Confirmação",
  cancellation: "Cancelamento",
  reminder: "Lembrete",
};

const channelIcons: Record<string, React.ReactNode> = {
  email: <Mail className="h-4 w-4" />,
  whatsapp: <MessageSquare className="h-4 w-4" />,
};

interface Props {
  restaurantId: string;
}

const CommunicationLogs = ({ restaurantId }: Props) => {
  const [logs, setLogs] = useState<CommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterChannel, setFilterChannel] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchLogs = async () => {
      const { data, error } = await supabase
        .from("communication_logs")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(200);

      if (!error) setLogs(data ?? []);
      setLoading(false);
    };
    fetchLogs();
  }, [restaurantId]);

  const filtered = logs.filter((log) => {
    if (filterChannel !== "all" && log.channel !== filterChannel) return false;
    if (filterStatus !== "all" && log.status !== filterStatus) return false;
    if (search && !log.recipient.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  if (loading) {
    return <div className="h-32 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por destinatário..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterChannel} onValueChange={setFilterChannel}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="Canal" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos canais</SelectItem>
            <SelectItem value="email">Email</SelectItem>
            <SelectItem value="whatsapp">WhatsApp</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos status</SelectItem>
            <SelectItem value="sent">Enviado</SelectItem>
            <SelectItem value="failed">Falhou</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary */}
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span>{filtered.length} registro(s)</span>
        <span className="flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
          {filtered.filter((l) => l.status === "sent").length} enviados
        </span>
        <span className="flex items-center gap-1">
          <XCircle className="h-3.5 w-3.5 text-destructive" />
          {filtered.filter((l) => l.status === "failed").length} falhas
        </span>
      </div>

      {/* Logs */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          Nenhum registro de comunicação encontrado.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((log) => (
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
                        {eventTypeLabels[log.event_type] ?? log.event_type}
                      </Badge>
                      <Badge variant="secondary" className="capitalize">
                        {log.channel}
                      </Badge>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{log.recipient}</p>
                    {log.error_message && (
                      <p className="text-xs text-destructive">{log.error_message}</p>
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
    </div>
  );
};

export default CommunicationLogs;
