import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Mail, MessageSquare, CheckCircle2, XCircle, Clock } from "lucide-react";
import { format } from "date-fns";

interface CommunicationLog {
  id: string;
  reservation_id: string;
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
};

const channelIcons: Record<string, React.ReactNode> = {
  email: <Mail className="h-3.5 w-3.5" />,
  whatsapp: <MessageSquare className="h-3.5 w-3.5" />,
};

interface Props {
  restaurantId: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
}

const CustomerCommunicationLogs = ({ restaurantId, customerPhone, customerEmail }: Props) => {
  const [logs, setLogs] = useState<CommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      if (!customerPhone && !customerEmail) {
        setLoading(false);
        return;
      }

      // Fetch logs matching this customer's phone or email
      let query = supabase
        .from("communication_logs")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(50);

      // We need to filter by recipient containing phone or email
      // Since recipient can be email or phone, we use an OR filter
      const conditions: string[] = [];
      if (customerEmail) conditions.push(`recipient.ilike.%${customerEmail}%`);
      if (customerPhone) {
        const digits = customerPhone.replace(/\D/g, "").slice(-8);
        if (digits) conditions.push(`recipient.ilike.%${digits}%`);
      }

      if (conditions.length > 0) {
        query = query.or(conditions.join(","));
      }

      const { data, error } = await query;
      if (!error) setLogs(data ?? []);
      setLoading(false);
    };
    fetchLogs();
  }, [restaurantId, customerPhone, customerEmail]);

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

  if (loading) return <div className="h-12 animate-pulse rounded bg-muted" />;

  if (logs.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhuma comunicação registrada.</p>;
  }

  return (
    <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border p-2">
      {logs.map((log) => (
        <div
          key={log.id}
          className="flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs hover:bg-muted/50"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className={log.channel === "email" ? "text-blue-600" : "text-green-600"}>
              {channelIcons[log.channel] ?? <Mail className="h-3.5 w-3.5" />}
            </span>
            <Badge
              variant={log.status === "sent" ? "default" : "destructive"}
              className="text-[10px] px-1.5 py-0"
            >
              {log.status === "sent" ? "Enviado" : "Falhou"}
            </Badge>
            <span className="text-muted-foreground">
              {eventTypeLabels[displayEventTypeByLogId.get(log.id) ?? log.event_type] ?? (displayEventTypeByLogId.get(log.id) ?? log.event_type)}
            </span>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground whitespace-nowrap">
            <Clock className="h-3 w-3" />
            {format(new Date(log.created_at), "dd/MM/yy HH:mm")}
          </div>
        </div>
      ))}
    </div>
  );
};

export default CustomerCommunicationLogs;
