import { useState, useMemo, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Mail, Send, CheckCircle2, Clock, User } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;
type Restaurant = Tables<"restaurants">;

interface Props {
  profiles: Profile[];
  restaurants: Restaurant[];
}

interface IncompleteUser {
  profile: Profile;
  stage: "no_restaurant" | "no_approval" | "no_reservation";
  daysSinceCreation: number;
  remindersSent: number[];
}

const stageLabels: Record<string, string> = {
  no_restaurant: "Sem restaurante",
  no_approval: "Aguardando aprovação",
  no_reservation: "Sem reservas",
};

const stageColors: Record<string, string> = {
  no_restaurant: "bg-destructive text-destructive-foreground",
  no_approval: "bg-warning text-warning-foreground",
  no_reservation: "bg-secondary text-secondary-foreground",
};

const OnboardingRemindersPanel = ({ profiles, restaurants }: Props) => {
  const [sentReminders, setSentReminders] = useState<{ user_id: string; reminder_step: number; sent_at: string }[]>([]);
  const [sending, setSending] = useState<string | null>(null);
  const [loadingReminders, setLoadingReminders] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("onboarding_reminders")
        .select("user_id, reminder_step, sent_at");
      setSentReminders((data as any) ?? []);
      setLoadingReminders(false);
    };
    fetch();
  }, []);

  const incompleteUsers = useMemo<IncompleteUser[]>(() => {
    const now = new Date();

    return profiles
      .filter((p) => !(p as any).deleted_at)
      .map((p) => {
        const userRests = restaurants.filter((r) => r.owner_user_id === p.id);
        const hasRestaurant = userRests.length > 0;
        const hasApproved = userRests.some((r) => r.status === "approved");

        let stage: IncompleteUser["stage"];
        if (!hasRestaurant) stage = "no_restaurant";
        else if (!hasApproved) stage = "no_approval";
        else stage = "no_reservation"; // we can't fully check reservations here

        // If approved, they might be complete - skip for now (edge function handles this)
        if (hasApproved) return null;

        const daysSinceCreation = Math.floor(
          (now.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24)
        );

        const userReminders = sentReminders
          .filter((r) => r.user_id === p.id)
          .map((r) => r.reminder_step);

        return {
          profile: p,
          stage,
          daysSinceCreation,
          remindersSent: userReminders,
        };
      })
      .filter(Boolean) as IncompleteUser[];
  }, [profiles, restaurants, sentReminders]);

  const handleManualSend = async (userId: string, step: number) => {
    setSending(`${userId}_${step}`);
    try {
      const { error } = await supabase.functions.invoke("send-onboarding-reminders", {
        body: { userId, step },
      });
      if (error) throw error;
      toast.success("Email de onboarding enviado com sucesso");
      // Refresh reminders
      const { data } = await supabase
        .from("onboarding_reminders")
        .select("user_id, reminder_step, sent_at");
      setSentReminders((data as any) ?? []);
    } catch (err: any) {
      toast.error("Erro ao enviar email: " + (err?.message ?? "Desconhecido"));
    }
    setSending(null);
  };

  const metrics = useMemo(() => {
    const total = profiles.filter((p) => !(p as any).deleted_at).length;
    const incomplete = incompleteUsers.length;
    const complete = total - incomplete;
    const completionRate = total > 0 ? Math.round((complete / total) * 100) : 0;
    const totalReminders = sentReminders.length;
    return { total, incomplete, complete, completionRate, totalReminders };
  }, [profiles, incompleteUsers, sentReminders]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-serif">
          <Mail className="h-4 w-4" /> Onboarding & Lembretes
          {incompleteUsers.length > 0 && (
            <Badge variant="secondary" className="text-[10px]">{incompleteUsers.length} incompletos</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold">{metrics.completionRate}%</p>
            <p className="text-xs text-muted-foreground">Taxa de ativação</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold">{metrics.incomplete}</p>
            <p className="text-xs text-muted-foreground">Cadastros incompletos</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold">{metrics.complete}</p>
            <p className="text-xs text-muted-foreground">Cadastros completos</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold">{metrics.totalReminders}</p>
            <p className="text-xs text-muted-foreground">Emails enviados</p>
          </div>
        </div>

        {/* Incomplete users list */}
        {loadingReminders ? (
          <div className="h-20 animate-pulse rounded bg-muted" />
        ) : incompleteUsers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Todos os usuários completaram o onboarding 🎉
          </p>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-auto">
            {incompleteUsers.slice(0, 30).map((u) => (
              <div key={u.profile.id} className="rounded-lg border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground" />
                    <span className="text-sm font-medium truncate">{u.profile.name}</span>
                    <Badge className={`text-[10px] ${stageColors[u.stage]}`}>
                      {stageLabels[u.stage]}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                    <Clock className="h-3 w-3" /> {u.daysSinceCreation}d
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{u.profile.email}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3].map((step) => {
                    const wasSent = u.remindersSent.includes(step);
                    const isLoading = sending === `${u.profile.id}_${step}`;
                    return (
                      <Button
                        key={step}
                        size="sm"
                        variant={wasSent ? "secondary" : "outline"}
                        className="h-7 text-[10px] gap-1"
                        disabled={!!sending}
                        onClick={() => handleManualSend(u.profile.id, step)}
                      >
                        {wasSent ? (
                          <CheckCircle2 className="h-3 w-3 text-primary" />
                        ) : isLoading ? (
                          <div className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        Email {step}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
            {incompleteUsers.length > 30 && (
              <p className="text-center text-xs text-muted-foreground">
                Mostrando 30 de {incompleteUsers.length}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default OnboardingRemindersPanel;
