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
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!restaurantId) return;
    if (localStorage.getItem(DISMISS_KEY(restaurantId)) === "true") return;

    const check = async () => {
      const { data } = await supabase
        .from("onboarding_sessions")
        .select("id, status")
        .eq("establishment_id", restaurantId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      // Show banner if there's an in_progress session (not completed/skipped)
      if (data && data.status === "in_progress") {
        setVisible(true);
      }
    };
    check();
  }, [restaurantId]);

  if (!visible) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY(restaurantId), "true");
    setVisible(false);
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
          className="rounded-md p-1 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Dispensar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default OnboardingResumeBanner;
