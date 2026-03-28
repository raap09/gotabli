import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useOnboarding } from "@/hooks/useOnboarding";
import { markOnboardingComplete } from "@/hooks/useOnboardingGuard";
import OnboardingChat from "@/components/OnboardingChat";
import ConfigPreviewCard from "@/components/ConfigPreviewCard";
import { CheckCircle2 } from "lucide-react";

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
      markOnboardingComplete();
      localStorage.removeItem("onboarding_session_id");
      const timer = setTimeout(() => {
        navigate("/admin", { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [completed, showSuccess, navigate]);
        navigate("/admin", { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [completed, showSuccess, navigate]);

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
        <h1 className="mb-6 text-2xl font-bold text-foreground">Configuração Assistida</h1>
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
