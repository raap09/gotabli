import { useMemo, Fragment } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getDay, parseISO } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

const dayLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

interface Props {
  reservations: Tables<"reservations">[];
}

const ReservationHeatmap = ({ reservations }: Props) => {
  const { grid, maxCount, hours } = useMemo(() => {
    // Build a map: day (0-6) × hour (string) → count
    const map = new Map<string, number>();
    const hourSet = new Set<string>();

    reservations.forEach((r) => {
      try {
        const day = getDay(parseISO(r.date));
        const hour = r.time_slot?.split(":")[0] ?? null;
        if (hour === null) return;
        hourSet.add(hour);
        const key = `${day}-${hour}`;
        map.set(key, (map.get(key) ?? 0) + 1);
      } catch {}
    });

    const hours = Array.from(hourSet).sort();
    let maxCount = 0;
    map.forEach((v) => { if (v > maxCount) maxCount = v; });

    return { grid: map, maxCount, hours };
  }, [reservations]);

  if (hours.length === 0) {
    return null;
  }

  const getOpacity = (count: number) => {
    if (maxCount === 0 || count === 0) return 0;
    return Math.max(0.15, count / maxCount);
  };

  return (
    <Card className="mt-4">
      <CardHeader className="pb-1 pt-3 px-3">
        <CardTitle className="text-xs">Mapa de Calor — Dia × Horário</CardTitle>
      </CardHeader>
      <CardContent className="px-3 pb-3 overflow-x-auto">
        <TooltipProvider delayDuration={100}>
          <div className="inline-grid gap-[2px]" style={{ gridTemplateColumns: `auto repeat(${hours.length}, 1fr)` }}>
            {/* Header row */}
            <div />
            {hours.map((h) => (
              <div key={h} className="text-[9px] text-muted-foreground text-center min-w-[28px]">
                {h}h
              </div>
            ))}

            {/* Data rows */}
            {dayLabels.map((dayLabel, dayIdx) => (
              <Fragment key={dayIdx}>
                <div key={`label-${dayIdx}`} className="text-[10px] font-medium text-muted-foreground pr-1 flex items-center">
                  {dayLabel}
                </div>
                {hours.map((hour) => {
                  const key = `${dayIdx}-${hour}`;
                  const count = grid.get(key) ?? 0;
                  return (
                    <Tooltip key={key}>
                      <TooltipTrigger asChild>
                        <div
                          className="h-6 min-w-[28px] rounded-[3px] transition-colors"
                          style={{
                            backgroundColor: count > 0
                              ? `hsl(var(--primary) / ${getOpacity(count)})`
                              : "hsl(var(--muted) / 0.4)",
                          }}
                        />
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs">
                        {dayLabel} {hour}h — {count} reserva{count !== 1 ? "s" : ""}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </TooltipProvider>
      </CardContent>
    </Card>
  );
};

export default ReservationHeatmap;
