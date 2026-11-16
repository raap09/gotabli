import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle2, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

const ExperienceSuccess = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!sessionId) { setReady(true); return; }
    supabase.functions
      .invoke("verify-experience-payment", { body: { session_id: sessionId } })
      .finally(() => setReady(true));
  }, [sessionId]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-4">
          {!ready ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <p className="text-muted-foreground">Confirmando pagamento...</p>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto" />
              <h1 className="text-2xl font-bold">Pagamento confirmado!</h1>
              <p className="text-muted-foreground">
                Sua experiência foi reservada com sucesso. Você receberá um e-mail com os detalhes.
              </p>
              {sessionId && (
                <p className="text-xs text-muted-foreground/60 font-mono">
                  Ref: {sessionId.slice(-8)}
                </p>
              )}
              <div className="pt-4 flex flex-col gap-2">
                <Button asChild>
                  <Link to="/my-reservations">Ver minhas reservas</Link>
                </Button>
                <Button variant="ghost" asChild>
                  <Link to="/">
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    Voltar ao início
                  </Link>
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default ExperienceSuccess;
