import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Check, Circle } from "lucide-react";
import type { Json } from "@/integrations/supabase/types";

interface ConfigPreviewCardProps {
  configDraft: Record<string, Json>;
  toolsCalled: string[];
}

interface ConfigGroup {
  label: string;
  check: (draft: Record<string, Json>, tools: string[]) => boolean;
  display: (draft: Record<string, Json>) => string | null;
}

const GROUPS: ConfigGroup[] = [
  {
    label: "Identificação",
    check: (d) => !!d.name && !!d.location,
    display: (d) => {
      if (!d.name) return null;
      return `${d.name}${d.location ? ` — ${d.location}` : ""}`;
    },
  },
  {
    label: "Horários de funcionamento",
    check: (d) => !!d.operating_days && Object.keys(d.operating_days as object || {}).length > 0,
    display: (d) => {
      if (!d.operating_days) return null;
      const days = d.operating_days as Record<string, { open: string; close: string }>;
      const dayNames: Record<string, string> = {
        "0": "Dom", "1": "Seg", "2": "Ter", "3": "Qua",
        "4": "Qui", "5": "Sex", "6": "Sáb",
      };
      return Object.entries(days)
        .filter(([, v]) => v != null)
        .map(([k, v]) => {
          if (Array.isArray(v)) {
            const slots = v.filter(Boolean).map((s: any) => `${s.start}–${s.end}`).join(", ");
            return `${dayNames[k] || k}: ${slots}`;
          }
          return `${dayNames[k] || k}: ${(v as any)?.open ?? "?"}–${(v as any)?.close ?? "?"}`;
        })
        .join(", ");
    },
  },
  {
    label: "Modo de ocupação",
    check: (d) => !!d.operating_mode,
    display: (d) => {
      const modes: Record<string, string> = {
        tables: "Por mesas",
        environments: "Por ambientes",
        establishment: "Por estabelecimento",
      };
      return d.operating_mode ? modes[d.operating_mode as string] || (d.operating_mode as string) : null;
    },
  },
  {
    label: "Duração da mesa",
    check: (d) => d.table_duration_minutes !== undefined,
    display: (d) =>
      d.table_duration_minutes !== undefined ? `${d.table_duration_minutes} minutos` : null,
  },
  {
    label: "Tolerância de no-show",
    check: (d) => d.no_show_tolerance_minutes !== undefined,
    display: (d) =>
      d.no_show_tolerance_minutes !== undefined ? `${d.no_show_tolerance_minutes} minutos` : null,
  },
  {
    label: "Fila de espera",
    check: (d) => d.waitlist_enabled !== undefined,
    display: (d) => {
      if (d.waitlist_enabled === undefined) return null;
      return d.waitlist_enabled ? "Ativada" : "Desativada";
    },
  },
  {
    label: "Mensagens personalizadas",
    check: (_d, tools) => tools.includes("set_messages"),
    display: (d) => {
      if (!d.confirmation_message && !d.cancellation_message) return null;
      return "Configuradas ✓";
    },
  },
];

const REQUIRED_FIELDS = [
  "name",
  "location",
  "operating_days",
  "operating_mode",
  "table_duration_minutes",
  "cancellation_hours",
  "waitlist_enabled",
];

const ConfigPreviewCard = ({ configDraft, toolsCalled }: ConfigPreviewCardProps) => {
  const completedCount = GROUPS.filter((g) => g.check(configDraft, toolsCalled)).length;
  const progress = Math.round((completedCount / GROUPS.length) * 100);

  const allRequiredFilled = REQUIRED_FIELDS.every((f) => {
    const val = configDraft[f];
    if (val === undefined || val === null) return false;
    if (typeof val === "object" && Object.keys(val as object).length === 0) return false;
    return true;
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Configuração</CardTitle>
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{completedCount} de {GROUPS.length} etapas</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {GROUPS.map((group, i) => {
          const done = group.check(configDraft, toolsCalled);
          const display = group.display(configDraft);
          return (
            <div key={i} className="flex items-start gap-2">
              {done ? (
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/40" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{group.label}</p>
                {display && (
                  <p className="truncate text-xs text-muted-foreground">{display}</p>
                )}
              </div>
            </div>
          );
        })}

        {allRequiredFilled && (
          <Button className="mt-4 w-full" size="sm">
            Confirmar e aplicar
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export default ConfigPreviewCard;
