import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Eye, MousePointer } from "lucide-react";
import type { AnalyticsEvent } from "@/hooks/useSuperAdminIntelligence";

const eventTypeLabels: Record<string, string> = {
  login: "Login",
  reservation_created: "Reserva criada",
  reservation_confirmed: "Reserva confirmada",
  reservation_cancelled: "Reserva cancelada",
  reservation_edited: "Reserva editada",
  reservation_checkin: "Check-in",
  reservation_noshow: "No-show registrado",
  auto_confirm_toggled: "Confirmação automática",
  settings_accessed: "Configurações",
  analytics_accessed: "Relatórios",
  link_copied: "Link público copiado",
};

const ProductInsights = ({ events }: { events: AnalyticsEvent[] }) => {
  const topPages = useMemo(() => {
    const map = new Map<string, number>();
    events
      .filter((e) => e.event_type === "page_view" && e.page_path)
      .forEach((e) => map.set(e.page_path!, (map.get(e.page_path!) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([page, count]) => ({ page, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [events]);

  const topFeatures = useMemo(() => {
    const map = new Map<string, number>();
    events
      .filter((e) => e.event_type !== "page_view")
      .forEach((e) => map.set(e.event_type, (map.get(e.event_type) ?? 0) + 1));
    return Array.from(map.entries())
      .map(([feature, count]) => ({
        feature,
        label: eventTypeLabels[feature] ?? feature,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [events]);

  return (
    <div>
      <h3 className="font-serif text-lg font-semibold mb-4">Product Insights</h3>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-serif">
              <Eye className="h-4 w-4" /> Páginas mais acessadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topPages.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Sem dados</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topPages} layout="vertical">
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="page" type="category" width={120} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Acessos" radius={[0, 4, 4, 0]}>
                    {topPages.map((_, i) => (
                      <Cell key={i} fill="hsl(var(--primary))" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-serif">
              <MousePointer className="h-4 w-4" /> Funcionalidades mais usadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topFeatures.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Sem dados</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topFeatures} layout="vertical">
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis dataKey="label" type="category" width={140} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Usos" radius={[0, 4, 4, 0]}>
                    {topFeatures.map((_, i) => (
                      <Cell key={i} fill="hsl(var(--accent))" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ProductInsights;
