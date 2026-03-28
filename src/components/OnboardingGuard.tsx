import { Navigate, useNavigate } from "react-router-dom";
import { useOnboardingGuard, markOnboardingComplete } from "@/hooks/useOnboardingGuard";
import { supabase } from "@/integrations/supabase/client";
import { Clock, MessageSquare, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useState } from "react";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

const ASSISTANT_ENTRY_KEY = "onboarding_assistant_selected";

const PendingApprovalScreen = () => (
  <div className="flex min-h-screen items-center justify-center bg-background px-4">
    <div className="max-w-md text-center space-y-4">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Clock className="h-8 w-8 text-muted-foreground" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">Conta em análise</h1>
      <p className="text-muted-foreground">
        Sua conta está em análise. Em breve você receberá a confirmação por email.
      </p>
    </div>
  </div>
);

const WelcomeScreen = ({ restaurantName, restaurantId, userId }: { restaurantName: string; restaurantId: string; userId: string }) => {
  const navigate = useNavigate();
  const [skipping, setSkipping] = useState(false);

  const handleSkip = async () => {
    if (skipping || !restaurantId) return;
    setSkipping(true);
    try {
      const { error } = await supabase.from("onboarding_sessions").insert({
        establishment_id: restaurantId,
        user_id: userId,
        status: "skipped",
        messages: [],
        config_draft: {},
        tools_called: [],
      });
      if (error) console.error("Error inserting skipped session:", error);
    } catch (err) {
      console.error("Error skipping onboarding:", err);
    }
    // Always proceed regardless of insert result
    sessionStorage.removeItem(ASSISTANT_ENTRY_KEY);
    localStorage.setItem(`onboarding_manual_mode_${restaurantId}`, "true");
    markOnboardingComplete(restaurantId);
    setSkipping(false);
    navigate("/admin", { replace: true });
  };
  };

  const handleAssistantStart = () => {
    sessionStorage.setItem(ASSISTANT_ENTRY_KEY, "true");
    navigate("/admin/onboarding");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-6 p-8 text-center">
          <h1 className="font-serif text-2xl font-bold text-foreground">Bem-vindo ao GoTabli!</h1>
          <p className="text-muted-foreground">
            Vamos configurar o <span className="font-medium text-foreground">{restaurantName}</span>. Como prefere continuar?
          </p>
          <div className="space-y-3">
            <Button className="w-full gap-2" onClick={handleAssistantStart}>
              <MessageSquare className="h-4 w-4" />
              Configurar com assistente
            </Button>
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={handleSkip}
              disabled={skipping}
            >
              <Settings className="h-4 w-4" />
              {skipping ? "Salvando..." : "Configurar manualmente"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const OnboardingGuard = ({ children }: OnboardingGuardProps) => {
  const { isLoading, isApproved, isOnboarded, user, restaurant } = useOnboardingGuard();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isApproved) {
    return <PendingApprovalScreen />;
  }

  // Allow through if user chose manual mode
  const isManualMode = restaurant?.id && localStorage.getItem(`onboarding_manual_mode_${restaurant.id}`) === "true";

  if (!isOnboarded && !isManualMode) {
    return (
      <WelcomeScreen
        restaurantName={restaurant?.name || "seu restaurante"}
        restaurantId={restaurant?.id || ""}
        userId={user.id}
      />
    );
  }

  return <>{children}</>;
};

export default OnboardingGuard;
