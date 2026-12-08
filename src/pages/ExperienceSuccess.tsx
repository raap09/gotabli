import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { CheckCircle2, ArrowLeft, Loader2, Clock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type VerifyState = "loading" | "paid" | "pending" | "error";
const MAX_RETRIES = 5;
const RETRY_MS = 3000;

const ExperienceSuccess = () => {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [state, setState] = useState<VerifyState>("loading");

  useEffect(() => {
    if (!sessionId) { setState("error"); return; }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;

    const check = async () => {
      const { data, error } = await supabase.functions.invoke("verify-experience-payment", {
        body: { session_id: sessionId },
      });
      if (cancelled) return;
      if (error || !data || data.error) { setState("error"); return; }
      if (data.paid === true) { setState("paid"); return; }
      setState("pending");
      if (attempts < MAX_RETRIES) {
        attempts += 1;
        timer = setTimeout(check, RETRY_MS);
      }
    };
    check();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [sessionId]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardContent className="pt-8 pb-6 text-center space-y-4">
          {state === "loading" ? (
            <>
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <p className="text-muted-foreground">Confirmando pagamento...</p>
            </>
          ) : (
            <>
              {state === "paid" && (
                <>
                  <CheckCircle2 className="h-16 w-16 text-primary mx-auto" />
                  <h1 className="text-2xl font-bold">Pagamento confirmado!</h1>
                  <p className="text-muted-foreground">Sua experiência foi reservada com sucesso.</p>
                  <p className="text-sm text-muted-foreground">Enviamos a confirmação para o seu e-mail.</p>
                </>
              )}
              {state === "pending" && (
                <>
                  <Clock className="h-16 w-16 text-muted-foreground mx-auto" />
                  <h1 className="text-2xl font-bold">Pagamento em processamento</h1>
                  <p className="text-muted-foreground">Estamos aguardando a confirmação do pagamento.</p>
                </>
              )}
              {state === "error" && (
                <>
                  <AlertCircle className="h-16 w-16 text-destructive mx-auto" />
                  <h1 className="text-2xl font-bold">Não conseguimos confirmar seu pagamento</h1>
                  <p className="text-muted-foreground">
                    Se o valor foi cobrado, o restaurante já recebeu a confirmação. Em caso de dúvida, fale com o restaurante.
                  </p>
                </>
              )}
              {sessionId && (
                <p className="text-xs text-muted-foreground/60 font-mono">Ref: {sessionId.slice(-8)}</p>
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
