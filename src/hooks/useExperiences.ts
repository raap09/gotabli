import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface Experience {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  image_url: string | null;
  type: "closed" | "addon";
  pricing_type: "per_person" | "per_reservation";
  price_cents: number;
  max_participants: number | null;
  duration_minutes: number;
  cancellation_hours: number;
  refund_policy: string;
  no_show_policy: string;
  is_active: boolean;
  available_days: number[];
  available_time_slots: string[];
  available_environment_ids: string[];
  available_dates: string[];
  min_group_size: number;
  max_group_size: number | null;
  requires_prepayment: boolean;
  platform_fee_payer?: "restaurant" | "guest";
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export type ExperienceInsert = Omit<Experience, "id" | "created_at" | "updated_at">;

export const useExperiences = (restaurantId: string | null) => {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("experiences")
      .select("*")
      .eq("restaurant_id", restaurantId)
      .order("sort_order", { ascending: true });
    if (error) {
      console.error("Error fetching experiences:", error);
    } else {
      setExperiences((data as unknown as Experience[]) ?? []);
    }
    setLoading(false);
  }, [restaurantId]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = async (exp: ExperienceInsert) => {
    const { error } = await supabase.from("experiences").insert(exp as any);
    if (error) { toast.error("Erro ao criar experiência: " + error.message); return false; }
    toast.success("Experiência criada!");
    await fetch();
    return true;
  };

  const update = async (id: string, updates: Partial<ExperienceInsert>) => {
    const { error } = await supabase.from("experiences").update(updates as any).eq("id", id);
    if (error) { toast.error("Erro ao atualizar experiência: " + error.message); return false; }
    toast.success("Experiência atualizada!");
    await fetch();
    return true;
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("experiences").delete().eq("id", id);
    if (error) { toast.error("Erro ao remover experiência: " + error.message); return false; }
    toast.success("Experiência removida!");
    await fetch();
    return true;
  };

  const toggleActive = async (id: string, active: boolean) => {
    return update(id, { is_active: active });
  };

  return { experiences, loading, refetch: fetch, create, update, remove, toggleActive };
};

/** Fetch active experiences for a restaurant (public) */
export const usePublicExperiences = (restaurantId: string | null, date?: string, peopleCount?: number) => {
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(false);
  const requestKey = `${restaurantId ?? "none"}:${date ?? ""}:${peopleCount ?? ""}`;
  const [resolvedKey, setResolvedKey] = useState("");

  useEffect(() => {
    let cancelled = false;

    if (!restaurantId) {
      setExperiences([]);
      setResolvedKey(requestKey);
      setLoading(false);
      return;
    }

    setLoading(true);

    const fetchExps = async () => {
      const { data } = await supabase
        .from("experiences")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("is_active", true)
        .order("sort_order");

      let filtered = (data as unknown as Experience[]) ?? [];

      if (date) {
        const dayOfWeek = new Date(date + "T12:00:00").getDay();
        filtered = filtered.filter((exp) => {
          if (!exp.available_days || exp.available_days.length === 0) return true;
          return exp.available_days.includes(dayOfWeek);
        });

        filtered = filtered.filter((exp) => {
          if (!exp.available_dates || exp.available_dates.length === 0) return true;
          return exp.available_dates.includes(date);
        });
      }

      if (peopleCount) {
        filtered = filtered.filter((exp) => {
          if (exp.min_group_size && peopleCount < exp.min_group_size) return false;
          if (exp.max_group_size && peopleCount > exp.max_group_size) return false;
          return true;
        });
      }

      if (cancelled) return;

      setExperiences(filtered);
      setResolvedKey(requestKey);
      setLoading(false);
    };

    fetchExps();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, date, peopleCount, requestKey]);

  return {
    experiences,
    loading: !!restaurantId && (loading || resolvedKey !== requestKey),
  };
};
