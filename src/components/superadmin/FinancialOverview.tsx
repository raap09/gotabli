import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, TrendingDown, Users, ArrowUpRight, Crown, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import type { FinancialKPIs } from "@/hooks/useSuperAdminFinancials";

const fmt = (cents: number) => `R$ ${(cents / 100).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;

const FinancialOverview = ({ kpis }: { kpis: FinancialKPIs }) => {
  const {
    mrrTotal, mrrBase, mrrAddons, mrrGrowthPercent, arpu,
    trialToActivePercent, revenueByAddon, churnMonthlyPercent,
    churnMonthlyAbsolute, churnRevenueLost, avgDaysToChurn,
    foundersCount, foundersRetention, nonFoundersRetention,
  } = kpis;

  const pieData = [
    { name: "Base", value: mrrBase, fill: "hsl(var(--primary))" },
    { name: "Add-ons", value: mrrAddons, fill: "hsl(var(--accent))" },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-4">
      <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
        <DollarSign className="h-5 w-5 text-primary" /> Financeiro
      </h3>

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">MRR Total</p>
            <div className="flex items-end gap-2">
              <p className="text-2xl font-bold">{fmt(mrrTotal)}</p>
              {mrrGrowthPercent !== null && (
                <span className={`flex items-center gap-0.5 text-xs font-semibold mb-1 ${mrrGrowthPercent >= 0 ? "text-accent" : "text-destructive"}`}>
                  {mrrGrowthPercent >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {mrrGrowthPercent >= 0 ? "+" : ""}{mrrGrowthPercent}%
                </span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">ARPU Médio</p>
            <p className="text-2xl font-bold">{fmt(arpu)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">por restaurante pagante</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Conversão Trial → Pago</p>
            <div className="flex items-end gap-2">
              <p className="text-2xl font-bold">{trialToActivePercent}%</p>
              <ArrowUpRight className="h-4 w-4 text-accent mb-1" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-destructive/20">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Churn Mensal</p>
            <p className="text-2xl font-bold">{churnMonthlyPercent}%</p>
            <p className="text-[10px] text-muted-foreground mt-1">
              {churnMonthlyAbsolute} cancelamento(s) · {fmt(churnRevenueLost)} perdido
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Breakdown + Add-on Revenue */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-serif flex items-center gap-2">
              <BarChart3 className="h-4 w-4" /> Receita Base vs Add-ons
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
            {pieData.length > 0 ? (
              <div className="flex items-center gap-6">
                <PieChart width={140} height={140}>
                  <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={2}>
                    {pieData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => fmt(v)} />
                </PieChart>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-primary" />
                    <span>Base: {fmt(mrrBase)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-accent" />
                    <span>Add-ons: {fmt(mrrAddons)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="py-8 text-sm text-muted-foreground">Sem receita ativa</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-serif">Receita por Add-on</CardTitle>
          </CardHeader>
          <CardContent>
            {revenueByAddon.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <BarChart data={revenueByAddon} layout="vertical">
                  <XAxis type="number" tickFormatter={(v) => fmt(v)} tick={{ fontSize: 10 }} />
                  <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => fmt(v)} />
                  <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                    {revenueByAddon.map((_, i) => <Cell key={i} fill="hsl(var(--accent))" />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhum add-on com receita</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Retention Comparison */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 text-center">
            <Crown className="h-5 w-5 text-warning mx-auto mb-1" />
            <p className="text-2xl font-bold">{foundersRetention}%</p>
            <p className="text-xs text-muted-foreground">Retenção Founders ({foundersCount})</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="h-5 w-5 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{nonFoundersRetention}%</p>
            <p className="text-xs text-muted-foreground">Retenção Não-Founders</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingDown className="h-5 w-5 text-destructive mx-auto mb-1" />
            <p className="text-2xl font-bold">{avgDaysToChurn !== null ? `${avgDaysToChurn}d` : "—"}</p>
            <p className="text-xs text-muted-foreground">Tempo Médio até Churn</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default FinancialOverview;
