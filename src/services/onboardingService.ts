import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export interface OnboardingProgress {
  id?: string;
  config_draft: Json | null;
  tools_called: string[] | null;
  current_step: number | null;
  status: string | null;
  messages: Json | null;
}

export async function sendOnboardingMessage(
  messages: { role: string; content: string }[],
  establishmentId: string,
  sessionId: string | null
): Promise<{ message: string; session_id: string }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch(`${FUNCTIONS_URL}/onboarding-chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session?.access_token}`,
    },
    body: JSON.stringify({
      messages,
      establishment_id: establishmentId,
      session_id: sessionId,
    }),
  });

  if (!res.ok) throw new Error("Erro ao chamar o agente de onboarding");
  return res.json();
}

export async function getSessionProgress(sessionId: string): Promise<OnboardingProgress | null> {
  const { data } = await supabase
    .from("onboarding_sessions")
    .select("id, config_draft, tools_called, current_step, status, messages")
    .eq("id", sessionId)
    .maybeSingle();

  return data;
}

export async function getLatestInProgressSession(establishmentId: string): Promise<OnboardingProgress | null> {
  const { data } = await supabase
    .from("onboarding_sessions")
    .select("id, config_draft, tools_called, current_step, status, messages")
    .eq("establishment_id", establishmentId)
    .eq("status", "in_progress")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}
