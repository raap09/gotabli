import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Bot, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OnboardingResumeBannerProps {
  restaurantId: string;
}

const DISMISS_KEY = (id: string) => `onboarding_banner_dismissed_${id}`;

const OnboardingResumeBanner = ({ restaurantId }: OnboardingResumeBannerProps) => {
  const navigate = useNavigate();
  const [bannerState, setBannerState] = useState<"hidden" | "resume" | "start">("hidden");

  useEffect(() => {
    let isActive = true;

    const check = async () => {
      if (!restaurantId) return;
      if (sessionStorage.getItem(DISMISS_KEY(restaurantId)) === "true") return;

      // Check if there's a completed/skipped session
      const { data: doneSession } = await supabase
        .from("onboarding_sessions")
        .select("id")
        .eq("establishment_id", restaurantId)
        .in("status", ["completed", "skipped"])
        .limit(1)
        .maybeSingle();

      if (!isActive) return;
      if (doneSession) {
        setBannerState("hidden");
        return;
      }

      // Check if there's an in_progress session
      const { data: inProgressSession } = await supabase
        .from("onboarding_sessions")
        .select("id")
        .eq("establishment_id", restaurantId)
        .eq("status", "in_progress")
        .limit(1)
        .maybeSingle();

      if (!isActive) return;

      if (inProgressSession) {
        setBannerState("resume");
      } else {
        // No session at all — offer to start
        setBannerState("start");
      }
    };

    check();
    return () => { isActive = false; };
  }, [restaurantId]);

  if (bannerState === "hidden") return null;

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY(restaurantId), "true");
    setBannerState("hidden");
  };

  const openAssistant = () => {
    sessionStorage.setItem("onboarding_assistant_selected", "true");
    navigate("/admin/onboarding");
  };

  const bannerText = bannerState === "resume"
    ? "Continue a configuração com o assistente — retoma de onde você parou."
    : "Configure seu restaurante com o assistente de IA — rápido e guiado.";

  const buttonText = bannerState === "resume" ? "Retomar assistente" : "Iniciar assistente";

  return (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <p className="text-sm text-foreground">{bannerText}</p>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={openAssistant} className="gap-1.5">
          <Bot className="h-3.5 w-3.5" />
          {buttonText}
        </Button>
        <button
          onClick={dismiss}
          className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Dispensar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default OnboardingResumeBanner;
