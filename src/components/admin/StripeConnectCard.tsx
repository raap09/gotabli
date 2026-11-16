import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Landmark } from "lucide-react";
import { toast } from "sonner";

type Status = { connected: boolean; charges_enabled?: boolean; details_submitted?: boolean };

export default function StripeConnectCard({ restaurantId }: { restaurantId: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.functions
      .invoke("stripe-connect", { body: { action: "status", restaurant_id: restaurantId } })
      .then(({ data }) => setStatus(data ?? { connected: false }));
  }, [restaurantId]);

  const onboard = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("stripe-connect", {
      body: { action: "onboard", restaurant_id: restaurantId },
    });
    setBusy(false);
    if (error || !data?.url) { toast.error("Não foi possível abrir o cadastro de recebimentos."); return; }
    window.open(data.url, "_blank");
  };

  const active = status?.charges_enabled;
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-start gap-3">
          <Landmark className="mt-0.5 h-5 w-5 text-primary" />
          <div>
            <div className="flex items-center gap-2">
              <p className="font-medium">Recebimentos das experiências</p>
              {status && (
                <Badge variant={active ? "default" : "secondary"}>
                  {active ? "Ativo" : status.connected ? "Cadastro incompleto" : "Não configurado"}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {active
                ? "O valor dos ingressos cai direto na sua conta. A GoTabli retém 6% por ingresso (mín. R$ 5, máx. R$ 25), já com a tarifa do cartão inclusa."
                : "Cadastre sua conta bancária para vender ingressos. Sem isso, as experiências pagas não podem ser compradas."}
            </p>
          </div>
        </div>
        {status && !active && (
          <Button onClick={onboard} disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {status.connected ? "Continuar cadastro" : "Ativar recebimentos"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
