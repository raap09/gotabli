import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useOnboarding } from "@/hooks/useOnboarding";
import { markOnboardingComplete } from "@/hooks/useOnboardingGuard";
import OnboardingChat from "@/components/OnboardingChat";
import ConfigPreviewCard from "@/components/ConfigPreviewCard";
import { CheckCircle2, Settings } from "lucide-react";

const OnboardingPage = () => {
  const { restaurant } = useUserRestaurant();
  const { messages, configDraft, toolsCalled, loading, handleSend, completed } = useOnboarding(
    restaurant?.id ?? null
  );
  const navigate = useNavigate();
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (completed && !showSuccess) {
      setShowSuccess(true);
      markOnboardingComplete(restaurant?.id);
      localStorage.removeItem("onboarding_session_id");
      if (restaurant?.id) {
        localStorage.removeItem(`onboarding_session_id_${restaurant.id}`);
      }
      const timer = setTimeout(() => {
        navigate("/admin", { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [completed, showSuccess, navigate, restaurant?.id]);



  if (showSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle2 className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Configuração concluída!</h1>
          <p className="text-muted-foreground">
            Seu restaurante está pronto para receber reservas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="container mx-auto max-w-6xl flex-1 px-4 py-6">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Configuração Assistida</h1>
          <button
            onClick={() => {
              if (restaurant?.id) {
                localStorage.setItem(`onboarding_manual_mode_${restaurant.id}`, "true");
              }
              navigate("/admin", { replace: true });
            }}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <Settings className="h-4 w-4" />
            Configurar manualmente
          </button>
        </div>
        <div className="grid gap-6 lg:grid-cols-3" style={{ height: "calc(100vh - 140px)" }}>
          <div className="lg:col-span-2 min-h-0">
            <OnboardingChat messages={messages} loading={loading} onSend={handleSend} />
          </div>
          <div>
            <ConfigPreviewCard configDraft={configDraft} toolsCalled={toolsCalled} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingPage;
