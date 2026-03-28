import { useState, useEffect, useCallback } from "react";
import { sendOnboardingMessage, getSessionProgress } from "@/services/onboardingService";
import type { Json } from "@/integrations/supabase/types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const LS_KEY = "onboarding_session_id";

export const useOnboarding = (establishmentId: string | null) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<Record<string, Json>>({});
  const [toolsCalled, setToolsCalled] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const updateFromProgress = (data: Awaited<ReturnType<typeof getSessionProgress>>, restoreMessages = false) => {
    if (!data) return;
    setConfigDraft((data.config_draft as Record<string, Json>) ?? {});
    setToolsCalled(data.tools_called ?? []);
    if (data.status === "completed") {
      setCompleted(true);
    }
    // Restore chat messages from saved session
    if (restoreMessages && data.messages) {
      const savedMessages = data.messages as Array<{ role: string; content: any }>;
      const chatMessages: ChatMessage[] = savedMessages
        .filter((m) => typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
      if (chatMessages.length > 0) {
        setMessages(chatMessages);
      }
    }
  };

  // Restore session from localStorage
  useEffect(() => {
    if (!establishmentId) return;
    const saved = localStorage.getItem(LS_KEY);
    if (saved) {
      setSessionId(saved);
      getSessionProgress(saved).then((data) => updateFromProgress(data, true));
    }
  }, [establishmentId]);

  const handleSend = useCallback(
    async (text: string) => {
      if (!establishmentId || !text.trim()) return;

      const userMsg: ChatMessage = { role: "user", content: text.trim() };
      const updatedMessages = [...messages, userMsg];
      setMessages(updatedMessages);
      setLoading(true);

      try {
        const apiMessages = updatedMessages.map((m) => ({
          role: m.role,
          content: m.content,
        }));

        const result = await sendOnboardingMessage(apiMessages, establishmentId, sessionId);

        const newSessionId = result.session_id;
        setSessionId(newSessionId);
        localStorage.setItem(LS_KEY, newSessionId);

        const assistantMsg: ChatMessage = { role: "assistant", content: result.message };
        setMessages((prev) => [...prev, assistantMsg]);

        // Refresh config draft
        const progress = await getSessionProgress(newSessionId);
        updateFromProgress(progress);
      } catch (err) {
        console.error("Onboarding error:", err);
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: "Desculpe, ocorreu um erro. Tente novamente." },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [establishmentId, messages, sessionId]
  );

  return { messages, configDraft, toolsCalled, loading, handleSend, sessionId, completed };
};
