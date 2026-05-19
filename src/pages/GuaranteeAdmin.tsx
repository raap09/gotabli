import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useSubscription } from "@/hooks/useSubscription";
import GuaranteeSettings from "@/components/GuaranteeSettings";

const GuaranteeAdmin = () => {
  const { restaurant, loading } = useUserRestaurant();
  const { addons, restaurantAddons } = useSubscription(restaurant?.id ?? null);
  const [environments, setEnvironments] = useState<{ id: string; name: string }[]>([]);

  const addonActive = restaurantAddons.some(
    (ra) =>
      ra.status !== "cancelled" &&
      addons.find((a) => a.id === ra.addon_id)?.slug === "guarantee-fee",
  );

  useEffect(() => {
    if (!restaurant?.id) return;
    supabase
      .from("environments")
      .select("id, name")
      .eq("restaurant_id", restaurant.id)
      .order("name")
      .then(({ data }) => setEnvironments(data ?? []));
  }, [restaurant?.id]);

  if (loading || !restaurant) {
    return <div className="p-6 text-sm text-muted-foreground">Carregando...</div>;
  }

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1C1C1C]">Taxa de Reserva Garantida</h1>
        <p className="text-[0.85rem] text-muted-foreground">
          Configure e acompanhe a operação da garantia de reservas.
        </p>
      </header>
      <GuaranteeSettings
        restaurantId={restaurant.id}
        environments={environments}
        addonActive={addonActive}
      />
    </div>
  );
};

export default GuaranteeAdmin;
