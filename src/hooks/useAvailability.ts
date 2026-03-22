import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { generateTimeSlotsForDay, isOperatingDay } from "@/lib/operating-hours";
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

const timeToMin = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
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
  const [reservations, setReservations] = useState<Tables<"reservations">[]>([]);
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

  // Fetch structural data (tables, environments) once, reservations when date changes
  useEffect(() => {
    if (!restaurantId) return;
    setLoading(true);

    const fetchAll = async () => {
      const tablesQ = supabase.from("tables").select("*").eq("restaurant_id", restaurantId).eq("is_available", true).order("table_number");
      const envsQ = supabase.from("environments").select("*").eq("restaurant_id", restaurantId).eq("is_active", true).order("name");

      if (date) {
        const resQ = supabase.from("reservations").select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", date)
          .in("status", ["pending", "confirmed", "checked_in"]);
        const blockQ = supabase.from("blocked_slots").select("*")
          .eq("restaurant_id", restaurantId)
          .eq("date", date);

        const [tRes, eRes, rRes, bRes] = await Promise.all([tablesQ, envsQ, resQ, blockQ]);
        setTables(tRes.data ?? []);
        setEnvironments(eRes.data ?? []);
        setReservations(rRes.data ?? []);
        setBlockedSlots(bRes.data ?? []);
      } else {
        const [tRes, eRes] = await Promise.all([tablesQ, envsQ]);
        setTables(tRes.data ?? []);
        setEnvironments(eRes.data ?? []);
        setReservations([]);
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
    return blockedSlots.some((b) => {
      if (!b.time_slot) return true; // whole day blocked
      const blockStart = timeToMin(b.time_slot);
      const blockEnd = b.end_time ? timeToMin(b.end_time) : blockStart + 30;
      return slotMin >= blockStart && slotMin < blockEnd;
    });
  }, [blockedSlots]);

  const reservationOverlaps = useCallback((rSlot: string, proposedSlot: string): boolean => {
    const rMin = timeToMin(rSlot);
    const sMin = timeToMin(proposedSlot);
    return sMin >= rMin && sMin < rMin + tableDurationMinutes;
  }, [tableDurationMinutes]);

  /** TABLES MODE: get free tables for a given slot, optionally filtered by environment */
  const getAvailableTablesForSlot = useCallback((slot: string, envId?: string | null): Tables<"tables">[] => {
    if (mode !== "tables") return [];
    const occupiedTableIds = new Set(
      reservations
        .filter((r) => r.table_id && reservationOverlaps(r.time_slot, slot))
        .map((r) => r.table_id)
    );
    return tables.filter((t) => {
      if (occupiedTableIds.has(t.id)) return false;
      if (t.capacity < peopleCount) return false;
      if (envId && t.environment_id !== envId) return false;
      if (!envId && hasEnvironments) return true; // show all envs if none selected
      return true;
    });
  }, [mode, reservations, tables, peopleCount, reservationOverlaps, hasEnvironments]);

  /** ENVIRONMENTS MODE: get environments with remaining capacity for a slot */
  const getAvailableEnvironmentsForSlot = useCallback((slot: string): typeof environments => {
    if (mode === "tables") {
      // In tables mode, return environments that have at least one free table
      if (!hasEnvironments) return [];
      return environments.filter((env) =>
        getAvailableTablesForSlot(slot, env.id).length > 0
      );
    }
    if (mode === "environments") {
      return environments.filter((env) => {
        const cap = (env as any).max_capacity as number | null;
        if (cap == null) return true; // no limit configured
        const occupied = reservations
          .filter((r) => r.preferred_environment_id === env.id && reservationOverlaps(r.time_slot, slot))
          .reduce((sum, r) => sum + r.people_count, 0);
        return occupied + peopleCount <= cap;
      });
    }
    return [];
  }, [mode, environments, reservations, peopleCount, reservationOverlaps, getAvailableTablesForSlot, hasEnvironments]);

  /** Get remaining capacity for a slot */
  const getRemainingCapacity = useCallback((slot: string, envId?: string | null): number | null => {
    if (mode === "establishment") {
      if (maxCapacityPerSlot == null) return null; // unlimited
      const occupied = reservations
        .filter((r) => reservationOverlaps(r.time_slot, slot))
        .reduce((sum, r) => sum + r.people_count, 0);
      return Math.max(0, maxCapacityPerSlot - occupied);
    }
    if (mode === "environments" && envId) {
      const env = environments.find((e) => e.id === envId);
      const cap = (env as any)?.max_capacity as number | null;
      if (cap == null) return null;
      const occupied = reservations
        .filter((r) => r.preferred_environment_id === envId && reservationOverlaps(r.time_slot, slot))
        .reduce((sum, r) => sum + r.people_count, 0);
      return Math.max(0, cap - occupied);
    }
    return null;
  }, [mode, environments, reservations, reservationOverlaps, maxCapacityPerSlot]);

  /** Find the best table to auto-assign (smallest that fits) */
  const findBestTable = useCallback((slot: string, envId?: string | null): Tables<"tables"> | null => {
    const available = getAvailableTablesForSlot(slot, envId);
    if (available.length === 0) return null;
    // Pick the smallest table that fits
    return available.sort((a, b) => a.capacity - b.capacity)[0];
  }, [getAvailableTablesForSlot]);

  // Calculate available slots based on mode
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
          const occupied = reservations
            .filter((r) => reservationOverlaps(r.time_slot, slot))
            .reduce((sum, r) => sum + r.people_count, 0);
          return occupied + peopleCount <= maxCapacityPerSlot;
        }
        default:
          return true;
      }
    });
  }, [allSlots, date, loading, dataLoaded, mode, isSlotBlocked, getAvailableTablesForSlot, getAvailableEnvironmentsForSlot, reservations, peopleCount, maxCapacityPerSlot, reservationOverlaps]);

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
    findBestTable,
  };
};
