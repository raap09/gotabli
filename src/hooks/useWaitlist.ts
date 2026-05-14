import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";

export interface WaitlistEntry {
  id: string;
  restaurant_id: string;
  guest_name: string;
  guest_phone: string;
  guest_email: string;
  people_count: number;
  preferred_environment_id: string | null;
  notes: string | null;
  status: "waiting" | "called" | "seated" | "cancelled" | "no_show";
  joined_at: string;
  called_at: string | null;
  seated_at: string | null;
  cancelled_at: string | null;
  assigned_table_id: string | null;
  reservation_id: string | null;
  user_id: string | null;
}

export interface WaitlistMatch {
  waitlist_entry_id: string;
  guest_name: string;
  people_count: number;
  wait_minutes: number;
  score: number;
  match_reason: string;
}

export interface WaitlistEnvironmentMatch extends WaitlistMatch {
  prefers_this_environment: boolean;
}

interface UseWaitlistParams {
  restaurantId: string | null;
}

export const useWaitlist = ({ restaurantId }: UseWaitlistParams) => {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [tables, setTables] = useState<(Tables<"tables"> & { min_capacity?: number })[]>([]);
  const [environments, setEnvironments] = useState<Tables<"environments">[]>([]);
  const [loading, setLoading] = useState(true);
  const [operatingMode, setOperatingMode] = useState<"tables" | "environments" | "establishment">("establishment");

  useEffect(() => {
    if (!restaurantId) return;
    supabase
      .from("establishment_config")
      .select("config")
      .eq("establishment_id", restaurantId)
      .maybeSingle()
      .then(({ data }) => {
        const mode = (data?.config as any)?.operating_mode;
        if (mode === "tables" || mode === "environments" || mode === "establishment") {
          setOperatingMode(mode);
        }
      });
  }, [restaurantId]);

  const fetchAll = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);

    const [entriesRes, tablesRes, envsRes] = await Promise.all([
      supabase
        .from("waitlist_entries" as any)
        .select("*")
        .eq("restaurant_id", restaurantId)
        .in("status", ["waiting", "called"])
        .order("joined_at", { ascending: true }),
      supabase
        .from("tables")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("is_available", true)
        .order("table_number"),
      supabase
        .from("environments")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true),
    ]);

    setEntries((entriesRes.data as any as WaitlistEntry[]) ?? []);
    setTables(tablesRes.data ?? []);
    setEnvironments(envsRes.data ?? []);
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => {
    fetchAll();

    if (!restaurantId) return;

    // Realtime subscription for waitlist changes
    const channel = supabase
      .channel(`waitlist-${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "waitlist_entries",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        () => fetchAll()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAll, restaurantId]);

  const addToWaitlist = useCallback(
    async (data: {
      guest_name: string;
      guest_phone: string;
      guest_email?: string;
      people_count: number;
      preferred_environment_id?: string | null;
      notes?: string;
    }) => {
      if (!restaurantId) return null;
      const { data: entry, error } = await supabase
        .from("waitlist_entries" as any)
        .insert({
          restaurant_id: restaurantId,
          guest_name: data.guest_name,
          guest_phone: data.guest_phone,
          guest_email: data.guest_email || "",
          people_count: data.people_count,
          preferred_environment_id: data.preferred_environment_id || null,
          notes: data.notes || null,
        })
        .select()
        .single();

      if (error) {
        toast.error("Erro ao adicionar à fila");
        return null;
      }
      toast.success(`${data.guest_name} adicionado à fila`);

      // Fire-and-forget: notify guest with status link (email + WhatsApp)
      supabase.functions
        .invoke("notify-waitlist-joined", { body: { entryId: (entry as any).id } })
        .catch((err) => console.error("Waitlist join notification error:", err));

      await fetchAll();
      return entry as any as WaitlistEntry;
    },
    [restaurantId, fetchAll]
  );

  const getSuggestions = useCallback(
    async (tableId: string): Promise<WaitlistMatch[]> => {
      const { data, error } = await supabase.rpc("suggest_waitlist_match", {
        _table_id: tableId,
        _limit: 5,
      } as any);
      if (error) {
        console.error("Error fetching suggestions:", error);
        return [];
      }
      return (data as any as WaitlistMatch[]) ?? [];
    },
    []
  );

  const getSuggestionsByEnvironment = useCallback(
    async (environmentId: string): Promise<WaitlistEnvironmentMatch[]> => {
      const { data, error } = await supabase.rpc(
        "suggest_waitlist_match_by_environment" as any,
        {
          _environment_id: environmentId,
          _limit: 5,
        } as any
      );
      if (error) {
        console.error("Error fetching environment suggestions:", error);
        return [];
      }
      return (data as any as WaitlistEnvironmentMatch[]) ?? [];
    },
    []
  );

  const logEnvironmentMatch = useCallback(
    async (params: {
      entryId: string;
      environmentId: string;
      score: number;
      rank: number;
      reason: string;
      wasAccepted: boolean;
      algorithm?: string | null;
    }) => {
      if (!restaurantId) return;
      const { error } = await supabase.from("waitlist_match_logs" as any).insert({
        restaurant_id: restaurantId,
        environment_id: params.environmentId,
        table_id: null,
        waitlist_entry_id: params.entryId,
        score: params.score,
        rank: params.rank,
        reason: params.reason,
        was_accepted: params.wasAccepted,
        algorithm_used: params.algorithm ?? null,
      } as any);
      if (error) {
        console.error("Error logging environment match:", error);
      }
    },
    [restaurantId]
  );

  const callEntry = useCallback(
    async (entryId: string, tableId?: string | null) => {
      const updatePayload: Record<string, unknown> = {
        status: "called",
        called_at: new Date().toISOString(),
      };
      if (tableId) {
        updatePayload.assigned_table_id = tableId;
      }
      const { error } = await supabase
        .from("waitlist_entries" as any)
        .update(updatePayload)
        .eq("id", entryId);

      if (error) {
        toast.error("Erro ao chamar cliente");
        return false;
      }
      toast.success("Cliente chamado!");

      // Notify guest (email, WhatsApp, in-app) — fire and forget
      supabase.functions.invoke("notify-waitlist-called", {
        body: { entryId },
      }).catch((err) => console.error("Waitlist notification error:", err));

      await fetchAll();
      return true;
    },
    [fetchAll]
  );

  const seatEntry = useCallback(
    async (entryId: string) => {
      if (!restaurantId) return false;

      // Get entry data
      const { data: entry } = await supabase
        .from("waitlist_entries" as any)
        .select("*")
        .eq("id", entryId)
        .single();

      if (!entry) {
        toast.error("Entrada não encontrada");
        return false;
      }

      const e = entry as any as WaitlistEntry;

      // Create reservation
      const today = new Date().toISOString().split("T")[0];
      const now = new Date();
      const timeSlot = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      const { data: reservation, error: resError } = await supabase
        .from("reservations")
        .insert({
          restaurant_id: restaurantId,
          guest_name: e.guest_name,
          guest_phone: e.guest_phone,
          guest_email: e.guest_email,
          people_count: e.people_count,
          date: today,
          time_slot: timeSlot,
          status: "checked_in",
          checked_in_at: new Date().toISOString(),
          table_id: e.assigned_table_id,
          preferred_environment_id: e.preferred_environment_id,
          source: "waitlist" as any,
          source_details: "fila_inteligente",
          waitlist_entry_id: entryId,
          notes: e.notes,
          user_id: e.user_id,
        })
        .select()
        .single();

      if (resError) {
        toast.error("Erro ao criar reserva");
        return false;
      }

      // Update waitlist entry
      const { error: updateError } = await supabase
        .from("waitlist_entries" as any)
        .update({
          status: "seated",
          seated_at: new Date().toISOString(),
          reservation_id: (reservation as any).id,
        })
        .eq("id", entryId);

      if (updateError) {
        console.error("seatEntry: falha ao atualizar waitlist_entries", updateError);
        toast.error("Erro ao atualizar status da fila");
        return false;
      }

      // Log match
      if (e.assigned_table_id) {
        const { error: logError } = await supabase.from("waitlist_match_logs" as any).insert({
          restaurant_id: restaurantId,
          table_id: e.assigned_table_id,
          waitlist_entry_id: entryId,
          score: 0,
          rank: 1,
          reason: "Aceito pelo admin",
          was_accepted: true,
        });
        if (logError) {
          console.error("seatEntry: falha ao registrar match log", logError);
        }
      }

      toast.success(`${e.guest_name} acomodado com sucesso!`);
      await fetchAll();
      return true;
    },
    [restaurantId, fetchAll]
  );

  const cancelEntry = useCallback(
    async (entryId: string) => {
      const { error } = await supabase
        .from("waitlist_entries" as any)
        .update({
          status: "cancelled",
          cancelled_at: new Date().toISOString(),
        })
        .eq("id", entryId);

      if (error) {
        toast.error("Erro ao cancelar");
        return false;
      }
      toast.success("Removido da fila");
      await fetchAll();
      return true;
    },
    [fetchAll]
  );

  const noShowEntry = useCallback(
    async (entryId: string) => {
      const { error } = await supabase
        .from("waitlist_entries" as any)
        .update({ status: "no_show" })
        .eq("id", entryId);

      if (error) {
        toast.error("Erro ao registrar no-show");
        return false;
      }
      toast.success("No-show registrado");
      await fetchAll();
      return true;
    },
    [fetchAll]
  );

  const waitingCount = entries.filter((e) => e.status === "waiting").length;
  const calledCount = entries.filter((e) => e.status === "called").length;

  return {
    entries,
    tables,
    environments,
    loading,
    operatingMode,
    waitingCount,
    calledCount,
    addToWaitlist,
    getSuggestions,
    getSuggestionsByEnvironment,
    logEnvironmentMatch,
    callEntry,
    seatEntry,
    cancelEntry,
    noShowEntry,
    refresh: fetchAll,
  };
};
