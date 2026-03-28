import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Bot, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OnboardingResumeBannerProps {
  restaurantId: string;
}

const DISMISS_KEY = (sessionId: string) => `onboarding_banner_dismissed_${sessionId}`;

const OnboardingResumeBanner = ({ restaurantId }: OnboardingResumeBannerProps) => {
  const navigate = useNavigate();
  const [resumeSessionId, setResumeSessionId] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const check = async () => {
      if (!restaurantId) return;

      const { data } = await supabase
        .from("onboarding_sessions")
        .select("id")
        .eq("establishment_id", restaurantId)
        .eq("status", "in_progress")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!isActive) return;

      if (data?.id && sessionStorage.getItem(DISMISS_KEY(data.id)) !== "true") {
        setResumeSessionId(data.id);
      } else {
        setResumeSessionId(null);
      }
    };

    check();

    return () => {
      isActive = false;
    };
  }, [restaurantId]);

  if (!resumeSessionId) return null;

  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY(resumeSessionId), "true");
    setResumeSessionId(null);
  };

  const openAssistant = () => {
    sessionStorage.setItem("onboarding_assistant_selected", "true");
    navigate("/admin/onboarding");
  };

  return (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Bot className="h-4 w-4 text-primary" />
        </div>
        <p className="text-sm text-foreground">
          Continue a configuração com o assistente — retoma de onde você parou.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={openAssistant} className="gap-1.5">
          <Bot className="h-3.5 w-3.5" />
          Abrir assistente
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
