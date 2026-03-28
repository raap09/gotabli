import { supabase } from "@/integrations/supabase/client";

const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export async function sendOnboardingMessage(
  messages: { role: string; content: string }[],
  establishmentId: string,
  sessionId: string | null
): Promise<{ message: string; session_id: string }> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(`${FUNCTIONS_URL}/onboarding-chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session?.access_token}`,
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

export async function getSessionProgress(sessionId: string) {
  const { data } = await supabase
    .from("onboarding_sessions")
    .select("config_draft, tools_called, current_step, status, messages")
    .eq("id", sessionId)
    .single();
  return data;
}
