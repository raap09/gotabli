import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AlertTriangle, CheckSquare, Square } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface PendingSetupBannerProps {
  restaurantId: string;
}

interface ChecklistItem {
  label: string;
  done: boolean;
}

const PendingSetupBanner = ({ restaurantId }: PendingSetupBannerProps) => {
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkSetup = async () => {
      const [
        { data: restaurant },
        { data: tables },
        { data: experiences },
      ] = await Promise.all([
        supabase.from("restaurants").select("operating_days, auto_confirm_reservations").eq("id", restaurantId).maybeSingle(),
        supabase.from("tables").select("id").eq("restaurant_id", restaurantId).limit(1),
        supabase.from("experiences").select("id").eq("restaurant_id", restaurantId).eq("is_active", true).limit(1),
      ]);

      const operatingDays = restaurant?.operating_days as Record<string, unknown> | null;
      const hasHours = operatingDays && Object.keys(operatingDays).length > 0;
      const hasTables = (tables?.length ?? 0) > 0;
      const hasAutoConfirm = restaurant?.auto_confirm_reservations === true;
      const hasExperiences = (experiences?.length ?? 0) > 0;

      setChecklist([
        { label: "Horários configurados", done: !!hasHours },
        { label: "Mesas cadastradas", done: hasTables },
        { label: "Confirmação automática ativada", done: hasAutoConfirm },
        { label: "Primeira experiência criada (opcional)", done: hasExperiences },
      ]);
      setLoading(false);
    };
    checkSetup();
  }, [restaurantId]);

  if (loading) return null;

  const doneCount = checklist.filter((c) => c.done).length;
  const totalRequired = checklist.length - 1; // Last one is optional
  const progressPercent = Math.round((Math.min(doneCount, totalRequired) / totalRequired) * 100);

  return (
    <div className="mb-6 rounded-lg border border-yellow-500/30 bg-yellow-50 dark:bg-yellow-950/20 p-4 space-y-3">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0" />
        <div className="flex-1">
          <p className="font-medium text-yellow-800 dark:text-yellow-200">
            Seu restaurante ainda não está público. Complete a configuração para agilizar sua aprovação.
          </p>
        </div>
      </div>
      <Progress value={progressPercent} className="h-2" />
      <div className="grid gap-1.5 sm:grid-cols-2">
        {checklist.map((item) => (
          <div key={item.label} className="flex items-center gap-2 text-sm">
            {item.done ? (
              <CheckSquare className="h-4 w-4 text-green-600 dark:text-green-400 shrink-0" />
            ) : (
              <Square className="h-4 w-4 text-muted-foreground shrink-0" />
            )}
            <span className={item.done ? "text-muted-foreground line-through" : "text-foreground"}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default PendingSetupBanner;
