import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

// Mock supabase BEFORE importing the hook.
const mockState = {
  tables: [] as any[],
  environments: [] as any[],
  occupancy: [] as any[],
  blockedSlots: [] as any[],
};

vi.mock("@/integrations/supabase/client", () => {
  const builder = (rows: any[]) => {
    const chain: any = {
      select: () => chain,
      eq: () => chain,
      order: () => Promise.resolve({ data: rows, error: null }),
      then: (cb: any) => Promise.resolve({ data: rows, error: null }).then(cb),
    };
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => {
        if (table === "tables") return builder(mockState.tables);
        if (table === "environments") return builder(mockState.environments);
        if (table === "blocked_slots") return builder(mockState.blockedSlots);
        return builder([]);
      },
      rpc: (_name: string) =>
        Promise.resolve({ data: mockState.occupancy, error: null }),
    },
  };
});

import { useAvailability } from "@/hooks/useAvailability";

const RID = "rest-1";
const DATE = "2030-06-15"; // a Saturday
const operatingDays = {
  // Saturday = 6
  "6": { open: "12:00", close: "16:00", enabled: true },
} as any;

beforeEach(() => {
  mockState.tables = [];
  mockState.environments = [];
  mockState.occupancy = [];
  mockState.blockedSlots = [];
});

describe("useAvailability — environment blocking", () => {
  it("ENVIRONMENTS mode: blocked environment is removed from available list", async () => {
    mockState.environments = [
      { id: "env-A", name: "Salão", restaurant_id: RID, is_active: true, max_capacity: 20 },
      { id: "env-B", name: "Varanda", restaurant_id: RID, is_active: true, max_capacity: 20 },
    ];
    mockState.blockedSlots = [
      { id: "b1", restaurant_id: RID, date: DATE, time_slot: null, end_time: null, environment_id: "env-A" },
    ];

    const { result } = renderHook(() =>
      useAvailability({
        restaurantId: RID,
        date: DATE,
        peopleCount: 2,
        operatingDays,
        tableDurationMinutes: 90,
        maxCapacityPerSlot: null,
      })
    );

    await waitFor(() => expect(result.current.dataLoaded).toBe(true));
    expect(result.current.mode).toBe("environments");

    const slot = result.current.allSlots[0];
    const envs = result.current.getAvailableEnvironmentsForSlot(slot).map((e: any) => e.id);
    expect(envs).not.toContain("env-A");
    expect(envs).toContain("env-B");
  });

  it("ENVIRONMENTS mode: env-block respects time window (only blocks during window)", async () => {
    mockState.environments = [
      { id: "env-A", name: "Salão", restaurant_id: RID, is_active: true, max_capacity: 20 },
    ];
    mockState.blockedSlots = [
      { id: "b1", restaurant_id: RID, date: DATE, time_slot: "13:00", end_time: "14:00", environment_id: "env-A" },
    ];

    const { result } = renderHook(() =>
      useAvailability({
        restaurantId: RID, date: DATE, peopleCount: 2,
        operatingDays, tableDurationMinutes: 90, maxCapacityPerSlot: null,
      })
    );
    await waitFor(() => expect(result.current.dataLoaded).toBe(true));

    const at12 = result.current.getAvailableEnvironmentsForSlot("12:00").map((e: any) => e.id);
    const at1330 = result.current.getAvailableEnvironmentsForSlot("13:30").map((e: any) => e.id);
    expect(at12).toContain("env-A");
    expect(at1330).not.toContain("env-A");
  });

  it("TABLES mode: tables in blocked environment disappear; tables with null env stay", async () => {
    mockState.environments = [
      { id: "env-A", name: "Salão", restaurant_id: RID, is_active: true, max_capacity: 20 },
      { id: "env-B", name: "Varanda", restaurant_id: RID, is_active: true, max_capacity: 20 },
    ];
    mockState.tables = [
      { id: "t-A1", restaurant_id: RID, environment_id: "env-A", capacity: 4, is_available: true, table_number: 1 },
      { id: "t-B1", restaurant_id: RID, environment_id: "env-B", capacity: 4, is_available: true, table_number: 2 },
      { id: "t-NULL", restaurant_id: RID, environment_id: null, capacity: 4, is_available: true, table_number: 3 },
    ];
    mockState.blockedSlots = [
      { id: "b1", restaurant_id: RID, date: DATE, time_slot: null, end_time: null, environment_id: "env-A" },
    ];

    const { result } = renderHook(() =>
      useAvailability({
        restaurantId: RID, date: DATE, peopleCount: 2,
        operatingDays, tableDurationMinutes: 90, maxCapacityPerSlot: null,
      })
    );
    await waitFor(() => expect(result.current.dataLoaded).toBe(true));
    expect(result.current.mode).toBe("tables");

    const slot = result.current.allSlots[0];
    const tableIds = result.current.getAvailableTablesForSlot(slot).map((t) => t.id);
    expect(tableIds).not.toContain("t-A1");      // blocked env
    expect(tableIds).toContain("t-B1");          // other env
    expect(tableIds).toContain("t-NULL");        // unassigned table — only global blocks affect it
  });

  it("TABLES mode: global block (null env) hides ALL tables including unassigned", async () => {
    mockState.environments = [
      { id: "env-A", name: "Salão", restaurant_id: RID, is_active: true, max_capacity: 20 },
    ];
    mockState.tables = [
      { id: "t-A1", restaurant_id: RID, environment_id: "env-A", capacity: 4, is_available: true, table_number: 1 },
      { id: "t-NULL", restaurant_id: RID, environment_id: null, capacity: 4, is_available: true, table_number: 2 },
    ];
    mockState.blockedSlots = [
      { id: "b1", restaurant_id: RID, date: DATE, time_slot: null, end_time: null, environment_id: null },
    ];

    const { result } = renderHook(() =>
      useAvailability({
        restaurantId: RID, date: DATE, peopleCount: 2,
        operatingDays, tableDurationMinutes: 90, maxCapacityPerSlot: null,
      })
    );
    await waitFor(() => expect(result.current.dataLoaded).toBe(true));

    // availableSlots filters out globally-blocked slots entirely
    expect(result.current.availableSlots.length).toBe(0);
  });

  it("ENVIRONMENTS mode: slot becomes unavailable if ALL envs are blocked", async () => {
    mockState.environments = [
      { id: "env-A", name: "Salão", restaurant_id: RID, is_active: true, max_capacity: 20 },
      { id: "env-B", name: "Varanda", restaurant_id: RID, is_active: true, max_capacity: 20 },
    ];
    mockState.blockedSlots = [
      { id: "b1", restaurant_id: RID, date: DATE, time_slot: null, end_time: null, environment_id: "env-A" },
      { id: "b2", restaurant_id: RID, date: DATE, time_slot: null, end_time: null, environment_id: "env-B" },
    ];

    const { result } = renderHook(() =>
      useAvailability({
        restaurantId: RID, date: DATE, peopleCount: 2,
        operatingDays, tableDurationMinutes: 90, maxCapacityPerSlot: null,
      })
    );
    await waitFor(() => expect(result.current.dataLoaded).toBe(true));
    expect(result.current.availableSlots.length).toBe(0);
  });
});