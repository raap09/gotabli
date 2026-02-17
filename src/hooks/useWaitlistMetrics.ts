import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface WaitlistMetrics {
  // KPIs
  totalSeated: number;
  totalCancelled: number;
  totalNoShow: number;
  avgWaitMinutes: number;
  perfectMatchRate: number; // % where score >= 80
  occupancyEfficiency: number; // avg people/capacity ratio when seated
  conversionRate: number; // seated / (seated + cancelled + no_show)
  avgIdleMinutes: number; // avg time between entries being called and seated

  // Chart data: entries per day
  dailyData: { date: string; seated: number; cancelled: number; noShow: number }[];

  // Top match reasons
  topReasons: { reason: string; count: number }[];
}

interface UseWaitlistMetricsParams {
  restaurantId: string | null;
  periodDays?: number;
}

export const useWaitlistMetrics = ({ restaurantId, periodDays = 30 }: UseWaitlistMetricsParams) => {
  const [metrics, setMetrics] = useState<WaitlistMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);

    const since = new Date();
    since.setDate(since.getDate() - periodDays);
    const sinceStr = since.toISOString();

    const [entriesRes, matchLogsRes, tablesRes] = await Promise.all([
      supabase
        .from("waitlist_entries" as any)
        .select("*")
        .eq("restaurant_id", restaurantId)
        .gte("joined_at", sinceStr),
      supabase
        .from("waitlist_match_logs" as any)
        .select("*")
        .eq("restaurant_id", restaurantId)
        .gte("created_at", sinceStr),
      supabase
        .from("tables")
        .select("id, capacity, min_capacity")
        .eq("restaurant_id", restaurantId),
    ]);

    const entries = (entriesRes.data as any[]) ?? [];
    const matchLogs = (matchLogsRes.data as any[]) ?? [];
    const tablesMap = new Map<string, { capacity: number; min_capacity: number | null }>();
    (tablesRes.data ?? []).forEach((t: any) => tablesMap.set(t.id, { capacity: t.capacity, min_capacity: t.min_capacity }));

    const seated = entries.filter((e) => e.status === "seated");
    const cancelled = entries.filter((e) => e.status === "cancelled");
    const noShow = entries.filter((e) => e.status === "no_show");
    const completed = seated.length + cancelled.length + noShow.length;

    // Average wait time (for seated entries)
    let totalWaitMs = 0;
    let waitCount = 0;
    for (const e of seated) {
      if (e.seated_at && e.joined_at) {
        totalWaitMs += new Date(e.seated_at).getTime() - new Date(e.joined_at).getTime();
        waitCount++;
      }
    }
    const avgWaitMinutes = waitCount > 0 ? Math.round(totalWaitMs / waitCount / 60000) : 0;

    // Avg idle time (called_at to seated_at)
    let totalIdleMs = 0;
    let idleCount = 0;
    for (const e of seated) {
      if (e.called_at && e.seated_at) {
        totalIdleMs += new Date(e.seated_at).getTime() - new Date(e.called_at).getTime();
        idleCount++;
      }
    }
    const avgIdleMinutes = idleCount > 0 ? Math.round(totalIdleMs / idleCount / 60000) : 0;

    // Occupancy efficiency: avg(people_count / table_capacity) for seated entries
    let efficiencySum = 0;
    let efficiencyCount = 0;
    for (const e of seated) {
      if (e.assigned_table_id && tablesMap.has(e.assigned_table_id)) {
        const table = tablesMap.get(e.assigned_table_id)!;
        efficiencySum += e.people_count / table.capacity;
        efficiencyCount++;
      }
    }
    const occupancyEfficiency = efficiencyCount > 0 ? Math.round((efficiencySum / efficiencyCount) * 100) : 0;

    // Perfect match rate (score >= 80 among accepted logs)
    const acceptedLogs = matchLogs.filter((l: any) => l.was_accepted);
    const perfectMatches = acceptedLogs.filter((l: any) => l.score >= 80);
    const perfectMatchRate = acceptedLogs.length > 0 ? Math.round((perfectMatches.length / acceptedLogs.length) * 100) : 0;

    // Conversion rate
    const conversionRate = completed > 0 ? Math.round((seated.length / completed) * 100) : 0;

    // Daily breakdown
    const dailyMap = new Map<string, { seated: number; cancelled: number; noShow: number }>();
    for (const e of entries) {
      const date = (e.joined_at as string).split("T")[0];
      if (!dailyMap.has(date)) dailyMap.set(date, { seated: 0, cancelled: 0, noShow: 0 });
      const d = dailyMap.get(date)!;
      if (e.status === "seated") d.seated++;
      else if (e.status === "cancelled") d.cancelled++;
      else if (e.status === "no_show") d.noShow++;
    }
    const dailyData = Array.from(dailyMap.entries())
      .map(([date, vals]) => ({ date, ...vals }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Top match reasons
    const reasonMap = new Map<string, number>();
    for (const l of acceptedLogs) {
      const reason = (l.reason as string) || "Sem motivo";
      reasonMap.set(reason, (reasonMap.get(reason) ?? 0) + 1);
    }
    const topReasons = Array.from(reasonMap.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    setMetrics({
      totalSeated: seated.length,
      totalCancelled: cancelled.length,
      totalNoShow: noShow.length,
      avgWaitMinutes,
      perfectMatchRate,
      occupancyEfficiency,
      conversionRate,
      avgIdleMinutes,
      dailyData,
      topReasons,
    });
    setLoading(false);
  }, [restaurantId, periodDays]);

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  return { metrics, loading, refresh: fetchMetrics };
};
