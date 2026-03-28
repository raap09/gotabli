import { useState, useEffect, useCallback } from "react";
import {
  sendOnboardingMessage,
  getSessionProgress,
  getLatestInProgressSession,
  type OnboardingProgress,
} from "@/services/onboardingService";
import type { Json } from "@/integrations/supabase/types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const LEGACY_LS_KEY = "onboarding_session_id";
const getSessionStorageKey = (establishmentId: string) => `onboarding_session_id_${establishmentId}`;

export const useOnboarding = (establishmentId: string | null) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<Record<string, Json>>({});
  const [toolsCalled, setToolsCalled] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const updateFromProgress = (data: OnboardingProgress | null, restoreMessages = false) => {
    if (!data) return;

    setConfigDraft((data.config_draft as Record<string, Json>) ?? {});
    setToolsCalled(data.tools_called ?? []);
    setCompleted(data.status === "completed");

    if (restoreMessages && data.messages) {
      const savedMessages = data.messages as Array<{ role: string; content: unknown }>;
      const chatMessages: ChatMessage[] = savedMessages
        .filter((m) => typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string }));

      setMessages(chatMessages);
    }
  };

  useEffect(() => {
    if (!establishmentId) return;

    let isActive = true;
    const storageKey = getSessionStorageKey(establishmentId);

    setMessages([]);
    setSessionId(null);
    setConfigDraft({});
    setToolsCalled([]);
    setCompleted(false);

    const restoreSession = async () => {
      const savedSessionId = localStorage.getItem(storageKey);
      const savedProgress = savedSessionId ? await getSessionProgress(savedSessionId) : null;

      if (!isActive) return;

      if (savedProgress?.id && savedProgress.status === "in_progress") {
        setSessionId(savedProgress.id);
        updateFromProgress(savedProgress, true);
        return;
      }

      const latestProgress = await getLatestInProgressSession(establishmentId);
      if (!isActive) return;

      if (latestProgress?.id) {
        setSessionId(latestProgress.id);
        localStorage.setItem(storageKey, latestProgress.id);
        updateFromProgress(latestProgress, true);
      } else {
        localStorage.removeItem(storageKey);
      }

      localStorage.removeItem(LEGACY_LS_KEY);
    };

    restoreSession();

    return () => {
      isActive = false;
    };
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
        const storageKey = getSessionStorageKey(establishmentId);

        setSessionId(newSessionId);
        localStorage.setItem(storageKey, newSessionId);
        localStorage.removeItem(LEGACY_LS_KEY);

        const assistantMsg: ChatMessage = { role: "assistant", content: result.message };
        setMessages((prev) => [...prev, assistantMsg]);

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
