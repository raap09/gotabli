import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { onboardingTools, TOOL_FIELD_MAP } from "./tools_v2.ts";
import { validatePartial, validateDraft, applyDraft } from "./validators.ts";

const SYSTEM_PROMPT = await Deno.readTextFile(
  new URL("./system_prompt_v6.txt", import.meta.url)
);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const { messages, establishment_id, session_id } = await req.json();

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  let currentSessionId = session_id;
  if (!currentSessionId) {
    const { data: session } = await supabase
      .from("onboarding_sessions")
      .insert({ establishment_id, messages: [], config_draft: {}, tools_called: [] })
      .select("id")
      .single();
    currentSessionId = session.id;
  }

  const { data: sessionData } = await supabase
    .from("onboarding_sessions")
    .select("config_draft, tools_called")
    .eq("id", currentSessionId)
    .single();

  let currentMessages = [...messages];
  let finalText = "";

  for (let i = 0; i < 5; i++) {
    const response = await callAnthropic(currentMessages);

    const textBlocks = response.content.filter((b: any) => b.type === "text");
    const toolBlocks = response.content.filter((b: any) => b.type === "tool_use");

    if (textBlocks.length > 0) {
      finalText = textBlocks.map((b: any) => b.text).join("\n");
    }

    if (toolBlocks.length === 0) break;

    const toolResults = [];
    for (const tool of toolBlocks) {
      const result = await handleTool(tool.name, tool.input, {
        supabase,
        establishment_id,
        session_id: currentSessionId,
        currentDraft: sessionData?.config_draft || {}
      });
      toolResults.push({
        type: "tool_result",
        tool_use_id: tool.id,
        content: JSON.stringify(result),
        is_error: !result.success
      });
    }

    currentMessages = [
      ...currentMessages,
      { role: "assistant", content: response.content },
      { role: "user", content: toolResults }
    ];
  }

  await supabase.from("onboarding_sessions").update({
    messages: currentMessages,
    updated_at: new Date().toISOString()
  }).eq("id", currentSessionId);

  return new Response(
    JSON.stringify({ message: finalText, session_id: currentSessionId }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});

async function handleTool(name: string, input: any, ctx: any) {
  const { supabase, establishment_id, session_id, currentDraft } = ctx;

  if (name === "complete_onboarding") {
    const { data: session } = await supabase
      .from("onboarding_sessions")
      .select("config_draft")
      .eq("id", session_id)
      .single();

    const validation = validateDraft(session.config_draft);
    if (!validation.ok) return { success: false, errors: validation.errors };

    await applyDraft(establishment_id, session.config_draft, session_id, supabase);
    await supabase.from("onboarding_sessions").update({
      status: "completed",
      updated_at: new Date().toISOString()
    }).eq("id", session_id);

    return { success: true };
  }

  const validation = validatePartial(name, input);
  if (!validation.ok) return { success: false, errors: validation.errors };

  const updatedDraft = { ...currentDraft };
  const fields = TOOL_FIELD_MAP[name] || [];
  for (const field of fields) {
    if (field in input) updatedDraft[field] = input[field];
  }

  const { data: session } = await supabase
    .from("onboarding_sessions")
    .select("tools_called, current_step")
    .eq("id", session_id)
    .single();

  const toolsCalled = [...(session?.tools_called || [])];
  if (!toolsCalled.includes(name)) toolsCalled.push(name);

  await supabase.from("onboarding_sessions").update({
    config_draft: updatedDraft,
    tools_called: toolsCalled,
    current_step: (session?.current_step || 0) + 1,
    updated_at: new Date().toISOString()
  }).eq("id", session_id);

  return { success: true };
}

async function callAnthropic(messages: any[]) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: "claude-opus-4-5",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: onboardingTools,
      messages
    })
  });
  return response.json();
}
