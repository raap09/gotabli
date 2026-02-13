import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Users, CalendarDays } from "lucide-react";
import type { RetentionData } from "@/hooks/useSuperAdminIntelligence";

const RetentionMetrics = ({ retention }: { retention: RetentionData }) => {
  const chartData = [
    { segment: "Ativo (0-7d)", count: retention.active.count, percent: retention.active.percent },
    { segment: "Dormente (8-30d)", count: retention.dormant.count, percent: retention.dormant.percent },
    { segment: "Inativo (>30d)", count: retention.inactive.count, percent: retention.inactive.percent },
  ];

  const colors = ["hsl(var(--accent))", "hsl(var(--warning))", "hsl(var(--destructive))"];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-serif">
            <Users className="h-4 w-4" /> Segmentação da Base
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} layout="vertical">
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis dataKey="segment" type="category" width={130} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value: number, _name: string, props: any) =>
                  [`${value} (${props.payload.percent}%)`, "Restaurantes"]
                }
              />
              <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={colors[i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col items-center justify-center p-6 text-center h-full">
          <CalendarDays className="h-8 w-8 text-primary mb-2" />
          <p className="text-3xl font-bold">{retention.reservationsPerActive}</p>
          <p className="text-xs text-muted-foreground mt-1">Reservas / Restaurante Ativo (7d)</p>
          <p className="text-[10px] text-muted-foreground mt-2">Indicador de intensidade de uso</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default RetentionMetrics;
