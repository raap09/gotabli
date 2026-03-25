import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, DollarSign, ShoppingBag, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

const formatCents = (cents: number) =>
  `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

interface Props {
  restaurantId: string;
}

const ExperienceAnalytics = ({ restaurantId }: Props) => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [experiences, setExperiences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase
        .from("experience_bookings")
        .select("*, experiences(name)")
        .eq("restaurant_id", restaurantId),
      supabase
        .from("experiences")
        .select("id, name")
        .eq("restaurant_id", restaurantId),
    ]).then(([{ data: bk }, { data: exps }]) => {
      setBookings(bk ?? []);
      setExperiences(exps ?? []);
      setLoading(false);
    });
  }, [restaurantId]);

  if (loading) return null;

  const paidBookings = bookings.filter((b) => b.status === "paid");
  const totalRevenue = paidBookings.reduce((s, b) => s + b.total_amount_cents, 0);
  const totalBookings = bookings.length;
  const conversionRate = totalBookings > 0 ? Math.round((paidBookings.length / totalBookings) * 100) : 0;

  // Don't show section if no data at all
  if (totalBookings === 0 && experiences.length === 0) return null;

  // Revenue per experience
  const revenueByExp = experiences.map((exp) => {
    const expBookings = paidBookings.filter((b) => b.experience_id === exp.id);
    return {
      name: exp.name.length > 15 ? exp.name.slice(0, 15) + "…" : exp.name,
      receita: expBookings.reduce((s: number, b: any) => s + b.total_amount_cents, 0) / 100,
      vendas: expBookings.length,
    };
  }).filter((e) => e.vendas > 0);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        Experiências
      </h3>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <DollarSign className="h-4 w-4 text-primary" />
            <p className="mt-2 text-2xl font-bold">{formatCents(totalRevenue)}</p>
            <p className="text-xs text-muted-foreground">Receita total</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <ShoppingBag className="h-4 w-4 text-primary" />
            <p className="mt-2 text-2xl font-bold">{paidBookings.length}</p>
            <p className="text-xs text-muted-foreground">Vendas confirmadas</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <TrendingUp className="h-4 w-4 text-primary" />
            <p className="mt-2 text-2xl font-bold">{conversionRate}%</p>
            <p className="text-xs text-muted-foreground">Taxa de conversão</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <Sparkles className="h-4 w-4 text-primary" />
            <p className="mt-2 text-2xl font-bold">
              {paidBookings.length > 0 ? formatCents(Math.round(totalRevenue / paidBookings.length)) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">Ticket médio</p>
          </CardContent>
        </Card>
      </div>

      {revenueByExp.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Receita por experiência</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={revenueByExp}>
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} width={50} tickFormatter={(v) => `R$${v}`} />
                <Tooltip formatter={(v: number) => [`R$ ${v.toFixed(2)}`, "Receita"]} />
                <Bar dataKey="receita" radius={[4, 4, 0, 0]}>
                  {revenueByExp.map((_, i) => (
                    <Cell key={i} fill="hsl(var(--primary))" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ExperienceAnalytics;
