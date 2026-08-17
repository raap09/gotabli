import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateTimeSlotsForDay, isOperatingDay, getOperatingHoursForDay } from "@/lib/operating-hours";
import type { OperatingDays } from "@/lib/operating-hours";
import type { Tables } from "@/integrations/supabase/types";

export type AvailabilityMode = "tables" | "environments" | "establishment";

interface UseAvailabilityParams {
  restaurantId: string;
  date: string;
  peopleCount: number;
  operatingDays: OperatingDays;
  tableDurationMinutes: number;
  maxCapacityPerSlot: number | null;
}

type SlotOccupancy = {
  time_slot: string;
  slot_start_minutes: number;
  slot_end_minutes: number;
  people_count: number;
  preferred_environment_id: string | null;
  table_id: string | null;
};

const timeToMin = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

/**
 * Mirrors the server-side buyout window logic in create_reservation_safe:
 * full shift (period containing the slot, overnight-aware) → custom duration → table duration.
 */
const getExclusiveWindow = (
  env: { exclusive_blocks_full_shift?: boolean | null; exclusive_block_duration_minutes?: number | null },
  slot: string,
  operatingDays: OperatingDays,
  date: string,
  tableDurationMinutes: number
): { start: number; end: number } => {
  const slotStart = timeToMin(slot);

  if (env.exclusive_blocks_full_shift) {
    const hours = date ? getOperatingHoursForDay(operatingDays, date) : null;
    if (hours) {
      const periods: Array<[string, string]> = [[hours.open, hours.close]];
      if (hours.open2 && hours.close2) periods.push([hours.open2, hours.close2]);
      for (const [open, close] of periods) {
        const start = timeToMin(open);
        let end = timeToMin(close);
        if (end <= start) end += 1440;
        if (slotStart >= start && slotStart < end) return { start, end };
      }
    }
    return { start: 0, end: 1440 };
  }

  const span = env.exclusive_block_duration_minutes ?? tableDurationMinutes;
  return { start: slotStart, end: slotStart + span };
};

/** Filter occupancy records that overlap with a given slot */
const getOverlappingOccupancy = (
  occupancy: SlotOccupancy[],
  slotTime: string,
  durationMins: number
): SlotOccupancy[] => {
  const [h, m] = slotTime.split(":").map(Number);
  const slotStart = h * 60 + m;
  const slotEnd = slotStart + durationMins;

  return occupancy.filter(
    (r) => r.slot_start_minutes < slotEnd && r.slot_end_minutes > slotStart
  );
};

export const useAvailability = ({
  restaurantId,
  date,
  peopleCount,
  operatingDays,
  tableDurationMinutes,
  maxCapacityPerSlot,
}: UseAvailabilityParams) => {
  const [tables, setTables] = useState<Tables<"tables">[]>([]);
  const [environments, setEnvironments] = useState<(Tables<"environments"> & { max_capacity?: number | null })[]>([]);
  const [occupancy, setOccupancy] = useState<SlotOccupancy[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<Tables<"blocked_slots">[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);

  const mode: AvailabilityMode = useMemo(() => {
    if (!dataLoaded) return "establishment";
    if (tables.length > 0) return "tables";
    if (environments.length > 0) return "environments";
    return "establishment";
  }, [tables.length, environments.length, dataLoaded]);

  const hasEnvironments = environments.length > 0;

  useEffect(() => {
    if (!restaurantId) return;
    setLoading(true);

    const fetchAll = async () => {
      const tablesQ = supabase.from("tables").select("*").eq("restaurant_id", restaurantId).eq("is_available", true).order("table_number");
      const envsQ = supabase.from("environments").select("*").eq("restaurant_id", restaurantId).eq("is_active", true).order("name");

      if (date) {
        const occQ = supabase.rpc("get_slot_occupancy", {
          _restaurant_id: restaurantId,
          _date: date,
        });
        const blockQ = supabase.from("blocked_slots").select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", date);

        const [tRes, eRes, oRes, bRes] = await Promise.all([tablesQ, envsQ, occQ, blockQ]);
        setTables(tRes.data ?? []);
        setEnvironments(eRes.data ?? []);
        setOccupancy((oRes.data as SlotOccupancy[] | null) ?? []);
        setBlockedSlots(bRes.data ?? []);
      } else {
        const [tRes, eRes] = await Promise.all([tablesQ, envsQ]);
        setTables(tRes.data ?? []);
        setEnvironments(eRes.data ?? []);
        setOccupancy([]);
        setBlockedSlots([]);
      }
      setDataLoaded(true);
      setLoading(false);
    };

    fetchAll();
  }, [restaurantId, date]);

  const allSlots = useMemo(() => {
    if (!date || !isOperatingDay(operatingDays, date)) return [];
    return generateTimeSlotsForDay(operatingDays, date);
  }, [operatingDays, date]);

  const isSlotBlocked = useCallback((slot: string): boolean => {
    const slotMin = timeToMin(slot);
    // Only global blocks (environment_id === null) hide the slot entirely.
    return blockedSlots.some((b) => {
      if ((b as any).environment_id) return false;
      if (!b.time_slot) return true;
      const blockStart = timeToMin(b.time_slot);
      const blockEnd = b.end_time ? timeToMin(b.end_time) : blockStart + 30;
      return slotMin >= blockStart && slotMin < blockEnd;
    });
  }, [blockedSlots]);

  /** True if a given environment is blocked at the given slot. */
  const isEnvBlocked = useCallback((slot: string, envId: string): boolean => {
    const slotMin = timeToMin(slot);
    return blockedSlots.some((b) => {
      if ((b as any).environment_id !== envId) return false;
      if (!b.time_slot) return true;
      const blockStart = timeToMin(b.time_slot);
      const blockEnd = b.end_time ? timeToMin(b.end_time) : blockStart + 30;
      return slotMin >= blockStart && slotMin < blockEnd;
    });
  }, [blockedSlots]);

  /** TABLES MODE: get free tables for a given slot, optionally filtered by environment */
  const getAvailableTablesForSlot = useCallback((slot: string, envId?: string | null): Tables<"tables">[] => {
    if (mode !== "tables") return [];
    const overlapping = getOverlappingOccupancy(occupancy, slot, tableDurationMinutes);
    const occupiedTableIds = new Set(
      overlapping
        .filter((r) => r.table_id !== null)
        .map((r) => r.table_id!)
    );
    return tables.filter((t) => {
      if (occupiedTableIds.has(t.id)) return false;
      if (t.capacity < peopleCount) return false;
      if (envId && t.environment_id !== envId) return false;
      // Tables attached to a blocked environment are unavailable.
      // Tables with environment_id === null are only affected by global blocks.
      if (t.environment_id && isEnvBlocked(slot, t.environment_id)) return false;
      if (!envId && hasEnvironments) return true;
      return true;
    });
  }, [mode, occupancy, tables, peopleCount, tableDurationMinutes, hasEnvironments, isEnvBlocked]);

  /** ENVIRONMENTS MODE: exclusive (buyout) environment is either free or fully taken */
  const isExclusiveEnvTaken = useCallback((slot: string, env: any): boolean => {
    const { start, end } = getExclusiveWindow(env, slot, operatingDays, date, tableDurationMinutes);
    return occupancy.some((r) => {
      if (r.preferred_environment_id !== env.id) return false;
      if (env.exclusive_blocks_full_shift) {
        return r.slot_start_minutes >= start && r.slot_start_minutes < end;
      }
      const span = env.exclusive_block_duration_minutes ?? tableDurationMinutes;
      return r.slot_start_minutes < end && r.slot_start_minutes + span > start;
    });
  }, [occupancy, operatingDays, date, tableDurationMinutes]);

  /** ENVIRONMENTS MODE: get environments with remaining capacity for a slot */
  const getAvailableEnvironmentsForSlot = useCallback((slot: string): typeof environments => {
    if (mode === "tables") {
      if (!hasEnvironments) return [];
      return environments.filter((env) =>
        getAvailableTablesForSlot(slot, env.id).length > 0
      );
    }
    if (mode === "environments") {
      const overlapping = getOverlappingOccupancy(occupancy, slot, tableDurationMinutes);
      return environments.filter((env) => {
        if (isEnvBlocked(slot, env.id)) return false;
        const minPeople = (env as any).min_people as number | null;
        if (minPeople != null && peopleCount < minPeople) return false;
        if ((env as any).is_exclusive) return !isExclusiveEnvTaken(slot, env);
        const cap = (env as any).max_capacity as number | null;
        if (cap == null) return true;
        const occupied = overlapping
          .filter((r) => r.preferred_environment_id === env.id)
          .reduce((sum, r) => sum + r.people_count, 0);
        return occupied + peopleCount <= cap;
      });
    }
    return [];
  }, [mode, environments, occupancy, peopleCount, tableDurationMinutes, getAvailableTablesForSlot, hasEnvironments, isEnvBlocked, isExclusiveEnvTaken]);

  /** Get remaining capacity for a slot */
  const getRemainingCapacity = useCallback((slot: string, envId?: string | null): number | null => {
    const overlapping = getOverlappingOccupancy(occupancy, slot, tableDurationMinutes);

    if (mode === "establishment") {
      if (maxCapacityPerSlot == null) return null;
      const occupied = overlapping.reduce((sum, r) => sum + r.people_count, 0);
      return Math.max(0, maxCapacityPerSlot - occupied);
    }
    if (mode === "environments" && envId) {
      const env = environments.find((e) => e.id === envId);
      if ((env as any)?.is_exclusive) {
        return isExclusiveEnvTaken(slot, env) ? 0 : ((env as any).max_capacity ?? null);
      }
      const cap = (env as any)?.max_capacity as number | null;
      if (cap == null) return null;
      const occupied = overlapping
        .filter((r) => r.preferred_environment_id === envId)
        .reduce((sum, r) => sum + r.people_count, 0);
      return Math.max(0, cap - occupied);
    }
    return null;
  }, [mode, environments, occupancy, tableDurationMinutes, maxCapacityPerSlot, isExclusiveEnvTaken]);

  /** Find the best table to auto-assign (smallest that fits) */
  const findBestTable = useCallback((slot: string, envId?: string | null): Tables<"tables"> | null => {
    const available = getAvailableTablesForSlot(slot, envId);
    if (available.length === 0) return null;
    return available.sort((a, b) => a.capacity - b.capacity)[0];
  }, [getAvailableTablesForSlot]);

  const availableSlots = useMemo(() => {
    if (!date || loading || !dataLoaded) return [];

    return allSlots.filter((slot) => {
      if (isSlotBlocked(slot)) return false;

      switch (mode) {
        case "tables":
          return getAvailableTablesForSlot(slot).length > 0;
        case "environments":
          return getAvailableEnvironmentsForSlot(slot).length > 0;
        case "establishment": {
          if (maxCapacityPerSlot == null) return true;
          const overlapping = getOverlappingOccupancy(occupancy, slot, tableDurationMinutes);
          const occupied = overlapping.reduce((sum, r) => sum + r.people_count, 0);
          return occupied + peopleCount <= maxCapacityPerSlot;
        }
        default:
          return true;
      }
    });
  }, [allSlots, date, loading, dataLoaded, mode, isSlotBlocked, getAvailableTablesForSlot, getAvailableEnvironmentsForSlot, occupancy, peopleCount, maxCapacityPerSlot, tableDurationMinutes]);

  return {
    mode,
    loading,
    dataLoaded,
    allSlots,
    availableSlots,
    environments,
    tables,
    hasEnvironments,
    getAvailableTablesForSlot,
    getAvailableEnvironmentsForSlot,
    getRemainingCapacity,
    isExclusiveEnvTaken,
    findBestTable,
  };
};
