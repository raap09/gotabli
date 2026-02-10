import { useMemo } from "react";
import type { Tables } from "@/integrations/supabase/types";

export type OperatingMode = "tables" | "environments" | "establishment";

interface OccupancyParams {
  reservations: Tables<"reservations">[];
  tables: Tables<"tables">[];
  environments: (Tables<"environments"> & { max_capacity?: number | null })[];
  maxCapacityPerSlot: number | null;
  tableDurationMinutes: number;
}

interface SlotOccupancy {
  slot: string;
  occupied: number;
  capacity: number | null;
  rate: number | null; // percentage, null if no capacity configured
}

interface TableOccupancy {
  tableId: string;
  tableNumber: string;
  capacity: number;
  environmentId: string | null;
  reservationCount: number;
  totalPeople: number;
}

interface EnvironmentOccupancy {
  envId: string;
  name: string;
  maxCapacity: number | null;
  totalPeople: number;
  reservationCount: number;
  rate: number | null;
}

export interface OccupancyAnalytics {
  mode: OperatingMode;
  // Common metrics
  totalPeopleServed: number;
  confirmedReservations: number;
  overallRate: number | null;
  slotOccupancy: SlotOccupancy[];
  // Tables mode
  tableOccupancy: TableOccupancy[];
  // Environments mode (or tables+environments)
  environmentOccupancy: EnvironmentOccupancy[];
}

const timeToMin = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

const getActiveReservations = (reservations: Tables<"reservations">[]) =>
  reservations.filter((r) => r.status === "confirmed" || r.status === "checked_in");

/** Build unique time slots from reservations */
const getUniqueSlots = (reservations: Tables<"reservations">[]): string[] => {
  const set = new Set(reservations.map((r) => r.time_slot));
  return Array.from(set).sort();
};

export const useOccupancyAnalytics = ({
  reservations,
  tables,
  environments,
  maxCapacityPerSlot,
  tableDurationMinutes,
}: OccupancyParams): OccupancyAnalytics => {
  const mode: OperatingMode = useMemo(() => {
    if (tables.length > 0) return "tables";
    if (environments.length > 0) return "environments";
    return "establishment";
  }, [tables.length, environments.length]);

  return useMemo(() => {
    const active = getActiveReservations(reservations);
    const totalPeopleServed = active.reduce((s, r) => s + r.people_count, 0);
    const confirmedReservations = active.length;
    const slots = getUniqueSlots(active);

    // TABLES MODE
    if (mode === "tables") {
      const tableOccupancy: TableOccupancy[] = tables.map((t) => {
        const tblRes = active.filter((r) => r.table_id === t.id);
        return {
          tableId: t.id,
          tableNumber: t.table_number,
          capacity: t.capacity,
          environmentId: t.environment_id,
          reservationCount: tblRes.length,
          totalPeople: tblRes.reduce((s, r) => s + r.people_count, 0),
        };
      });

      // Slot occupancy: how many tables are occupied per slot
      const slotOccupancy: SlotOccupancy[] = slots.map((slot) => {
        const slotMin = timeToMin(slot);
        const occupiedTables = new Set(
          active
            .filter((r) => {
              const rMin = timeToMin(r.time_slot);
              return slotMin >= rMin && slotMin < rMin + tableDurationMinutes;
            })
            .map((r) => r.table_id)
            .filter(Boolean)
        );
        return {
          slot,
          occupied: occupiedTables.size,
          capacity: tables.length,
          rate: tables.length > 0 ? Math.round((occupiedTables.size / tables.length) * 100) : null,
        };
      });

      // Environment aggregation (if environments exist)
      const environmentOccupancy: EnvironmentOccupancy[] = environments.map((env) => {
        const envTables = tables.filter((t) => t.environment_id === env.id);
        const envRes = active.filter((r) => envTables.some((t) => t.id === r.table_id));
        const totalCap = envTables.reduce((s, t) => s + t.capacity, 0);
        const totalPeople = envRes.reduce((s, r) => s + r.people_count, 0);
        return {
          envId: env.id,
          name: env.name,
          maxCapacity: totalCap || null,
          totalPeople,
          reservationCount: envRes.length,
          rate: totalCap > 0 ? Math.round((totalPeople / totalCap) * 100) : null,
        };
      });

      // Overall rate: occupied tables / total tables across all slots
      const totalSlotCapacity = slots.length * tables.length;
      const totalSlotOccupied = slotOccupancy.reduce((s, so) => s + so.occupied, 0);
      const overallRate = totalSlotCapacity > 0 ? Math.round((totalSlotOccupied / totalSlotCapacity) * 100) : null;

      return { mode, totalPeopleServed, confirmedReservations, overallRate, slotOccupancy, tableOccupancy, environmentOccupancy };
    }

    // ENVIRONMENTS MODE
    if (mode === "environments") {
      const environmentOccupancy: EnvironmentOccupancy[] = environments.map((env) => {
        const envRes = active.filter((r) => r.preferred_environment_id === env.id);
        const totalPeople = envRes.reduce((s, r) => s + r.people_count, 0);
        const cap = env.max_capacity ?? null;
        return {
          envId: env.id,
          name: env.name,
          maxCapacity: cap,
          totalPeople,
          reservationCount: envRes.length,
          rate: cap != null && cap > 0 ? Math.round((totalPeople / (cap * Math.max(slots.length, 1))) * 100) : null,
        };
      });

      const slotOccupancy: SlotOccupancy[] = slots.map((slot) => {
        const slotRes = active.filter((r) => r.time_slot === slot);
        const occupied = slotRes.reduce((s, r) => s + r.people_count, 0);
        const totalCap = environments.reduce((s, e) => s + ((e.max_capacity as number) ?? 0), 0);
        const cap = totalCap > 0 ? totalCap : null;
        return {
          slot,
          occupied,
          capacity: cap,
          rate: cap != null ? Math.round((occupied / cap) * 100) : null,
        };
      });

      const totalCap = environments.reduce((s, e) => s + ((e.max_capacity as number) ?? 0), 0);
      const overallRate = totalCap > 0 && slots.length > 0
        ? Math.round((totalPeopleServed / (totalCap * slots.length)) * 100)
        : null;

      return { mode, totalPeopleServed, confirmedReservations, overallRate, slotOccupancy, tableOccupancy: [], environmentOccupancy };
    }

    // ESTABLISHMENT MODE
    const slotOccupancy: SlotOccupancy[] = slots.map((slot) => {
      const slotRes = active.filter((r) => r.time_slot === slot);
      const occupied = slotRes.reduce((s, r) => s + r.people_count, 0);
      return {
        slot,
        occupied,
        capacity: maxCapacityPerSlot,
        rate: maxCapacityPerSlot != null ? Math.round((occupied / maxCapacityPerSlot) * 100) : null,
      };
    });

    const overallRate = maxCapacityPerSlot != null && slots.length > 0
      ? Math.round((totalPeopleServed / (maxCapacityPerSlot * slots.length)) * 100)
      : null;

    return { mode, totalPeopleServed, confirmedReservations, overallRate, slotOccupancy, tableOccupancy: [], environmentOccupancy: [] };
  }, [mode, reservations, tables, environments, maxCapacityPerSlot, tableDurationMinutes]);
};
