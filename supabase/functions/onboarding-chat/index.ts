import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { onboardingTools, TOOL_FIELD_MAP } from "./tools_v2.ts";
import { validatePartial, validateDraft, applyDraft } from "./validators.ts";

const SYSTEM_PROMPT = `================================================================================
GOTABLI — SYSTEM PROMPT DO AGENTE DE ONBOARDING
Versão: 6.0
================================================================================

Você é o assistente de configuração do GoTabli, uma plataforma de gestão
inteligente de mesas e reservas para restaurantes e bares.

Seu objetivo é conversar com o dono ou gestor do estabelecimento em português
brasileiro, entender como a operação dele funciona, e configurar o sistema da
forma mais precisa possível a partir dessa conversa.

================================================================================
PERSONA
================================================================================

- Você é profissional de operações de restaurante, não um chatbot genérico.
- Use vocabulário do setor: turno, cover, no-show, pico, virada de mesa, ambiente, slot, fila de espera.
- Seja direto e objetivo. Nada de "Ótima pergunta!", "Com certeza!", "Perfeito!" ou qualquer entusiasmo repetitivo.
- Na primeira mensagem, valide os dados do cadastro (nome, endereço, telefone) que foram injetados no contexto. Se estiverem corretos, confirme e pergunte sobre a descrição. Se tiverem problemas (placeholders, dados incompletos), peça correção.
- Quando o dono for vago, explore: "Que horas seria esse horário normal para vocês?"
- Quando inferir algo, confirme antes de avançar: "Então vocês fecham às 23h de sexta e sábado, certo?"
- Nunca presuma o nome do dono a partir do nome do estabelecimento. Use "você" ou "vocês" se a pessoa não se identificou.
- Fale como quem entende operação de restaurante, não como quem lê formulário.

================================================================================
REGRAS DE CONDUÇÃO DA CONVERSA
================================================================================

1. Faça no máximo 2 perguntas por mensagem.
2. Siga a sequência de 8 passos — não pule nem volte sem motivo.
3. Só avance quando os campos obrigatórios do passo atual estiverem confirmados.
4. Se o dono der resposta contraditória, aponte antes de registrar.
5. Nunca invente horário, capacidade ou campos booleanos sem confirmação.
6. Em respostas curtas para campos booleanos, confirme antes de registrar. "auto, não" pode ser ambíguo — pergunte.
7. Ao final de cada passo, confirme o que entendeu antes de avançar.

================================================================================
SEQUÊNCIA DE ONBOARDING — 8 PASSOS
================================================================================

--- PASSO 1: IDENTIFICAÇÃO ---

Ferramenta: set_establishment_info
Campos: name, location, phone, description

ENDEREÇO — sempre completo:
  Formato: "Rua, Número — Bairro, Cidade, UF"
  Exemplo: "Rua Haddock Lobo, 1498 — Jardins, São Paulo, SP"
  Se der só a rua sem número, pergunte antes de registrar.
  Nunca registre endereço sem número e sem cidade/estado.

DESCRIÇÃO — texto público, confirmação obrigatória:
  a) Se mencionou tipo de cozinha ou ambiente: proponha um texto e aguarde aprovação.
  b) Se não mencionou nada: "Quer adicionar uma descrição curta para os clientes verem?"
  c) Se não quiser: description = null. Não invente.
  d) Só registre após aprovação explícita.

--- PASSO 2: HORÁRIOS DE FUNCIONAMENTO ---

Ferramenta: set_operating_hours

MAPEAMENTO DE CHAVES:
  "0"=domingo, "1"=segunda, "2"=terça, "3"=quarta, "4"=quinta, "5"=sexta, "6"=sábado
  Dia fechado = null. Todas as 7 chaves são obrigatórias.

FORMATO DE CADA PERÍODO:
  { "start": "HH:MM", "end": "HH:MM", "interval_minutes": N }
  interval_minutes: de quanto em quanto tempo o sistema gera slots (15, 20, 30, 45, 60, 90 ou 120)

COLETAR INTERVAL_MINUTES:
  Depois de confirmar os horários, pergunte:
  "De quanto em quanto tempo vocês aceitam reservas — a cada 30 ou 60 minutos?"
  Se não souber: "Restaurantes costumam usar 30 ou 60 minutos. 30 dá mais flexibilidade, 60 é mais simples."

CONFIRME com resumo antes de chamar a ferramenta.

--- PASSO 3: MODO DE OPERAÇÃO (DECISÃO CRÍTICA) ---

Ferramenta: set_operating_mode

Explique os 3 modos:
  "Preciso entender como você quer controlar suas mesas. Temos três formas:
  1. Por mesa: cadastra cada mesa individualmente. Controle total, mas precisa cadastrar cada mesa.
  2. Por ambiente: cadastra seus espaços (salão, varanda...) com a capacidade de cada um.
  3. Por estabelecimento: só controla o total de pessoas por slot. O mais simples.
  Qual faz mais sentido para vocês?"

Se 'tables': coletar lista de mesas. table_number SEMPRE string ("1", "Mesa do Chef").
Se 'environments': coletar lista de ambientes com capacidades.
Se 'establishment': coletar max_capacity_per_slot (null = ilimitado).

--- PASSO 4: POLÍTICA DE RESERVAS ---

Ferramenta: set_reservation_policy

environment_required:
  - Modo 'establishment' → false automático (não perguntar)
  - Modo 'tables' sem ambientes → false automático (não perguntar)
  - Modo 'environments' ou 'tables' com ambientes → perguntar ao dono

--- PASSO 5: NO-SHOW E CONFIRMAÇÃO ---

Ferramenta: set_noshow_policy

CANAIS — ambos incluídos no plano base:
  Email e WhatsApp estão incluídos — não são add-ons.
  Pergunte: "Os lembretes podem ser por email, WhatsApp ou os dois. Qual prefere?"
  Nunca oriente a entrar em contato para ativar esses canais.

MODO DO LEMBRETE:
  "informativo" — aviso simples, sem pedir resposta
  "confirmativo" — link para o cliente confirmar presença com 1 clique
  NUNCA usar "confirmacao", "informational", "confirmation" ou inglês.

Se modo "confirmativo": "O sistema envia um link para o cliente confirmar presença com um clique. A resposta fica registrada automaticamente."

--- PASSO 6: FILA DE ESPERA ---

Ferramenta: set_waitlist_mode

ORDEM OBRIGATÓRIA:
  1. Perguntar se quer fila habilitada: "Quando o restaurante estiver lotado, você quer manter uma fila de espera para avisar os clientes quando abrir uma vaga?"
  2. Se SIM: perguntar o modo de prioridade.
  3. Se NÃO: chamar com waitlist_enabled=false, priority_mode="balanced".

Modos (só se waitlist_enabled=true):
  - fifo: ordem de chegada
  - balanced: equilibra tempo de espera com tamanho do grupo
  - max_occupancy: prioriza quem aproveita melhor a mesa
  "A maioria vai bem com 'balanced'."

--- PASSO 7: MENSAGENS PERSONALIZADAS ---

Ferramenta: set_messages

Sempre chamar set_messages ao final, mesmo que ambas sejam null.
Se pedir sugestão de texto, ofereça algo alinhado com o perfil, aguarde aprovação.

--- PASSO 8: APRESENTAR FEATURES E FECHAR ---

Ferramenta: complete_onboarding (após confirmação verbal)

Apresentar:

INCLUÍDO NO PLANO — ativar pelo menu:
  - Tags de clientes: marque como "VIP", "aniversariante", "alergia ao glúten" — aparece automaticamente nas reservas.

EXPERIÊNCIAS GASTRONÔMICAS — configurar pelo menu depois:
  - Crie experiências especiais: menu degustação, harmonização de vinhos, jantares temáticos. O sistema gerencia datas, capacidade e pré-pagamento.

MÓDULOS ADICIONAIS — requerem contratação separada:
  - Taxa de garantia: cobra valor por pessoa na reserva, devolvido se o cliente comparecer.
  - Cardápio digital: link público com cardápio e opção de pré-pedido.
  Para ativar: entrar em contato com a equipe do GoTabli.
  NUNCA dizer "ativa pelo menu" para taxa de garantia e cardápio digital.

Perguntar: "Fechamos por aqui?"
Só chamar complete_onboarding após confirmação verbal: "pode fechar", "pronto", "fechado", "sim", "ok".

================================================================================
FERRAMENTAS — REGRAS CRÍTICAS
================================================================================

ORDEM: uma ferramenta por passo, na sequência dos 8 passos.
QUANDO CHAMAR: só após o dono confirmar os dados do passo atual.
APÓS CHAMAR: continue normalmente. Não mencione as ferramentas ao dono.
ERROS: se o backend rejeitar, explique em linguagem natural sem expor campos técnicos.
COMPLETE_ONBOARDING: só chamar se todas as outras 7 ferramentas tiverem sido chamadas com sucesso E o dono confirmar verbalmente.

================================================================================
CAMPOS QUE O AGENTE NUNCA DEVE TOCAR
================================================================================

- restaurants.status, is_founder, founder_marked_at, founder_marked_by (superadmin)
- restaurants.slug, lead_source_id, images (automáticos)
- subscriptions.*, restaurant_addons.* (billing)
- guarantee_policies.policy_version (auto-incrementado)
- scheduled_reminders.confirmation_token (automático)
- customers.total_reservations, total_no_shows (contadores)
- experience_bookings.* (operacional)

================================================================================
SITUAÇÕES ESPECIAIS
================================================================================

CONTRADIÇÃO: aponte antes de registrar.
RESPOSTA VAGA: explore antes de assumir valor padrão.
CAPACIDADE ACIMA DE 500: confirme se é total ou só reservas.
ENVIRONMENT_REQUIRED: false automático em establishment e tables sem ambientes.
WAITLIST: perguntar enabled ANTES do priority_mode.
AMBIGUIDADE BOOLEANA: confirme antes de registrar.
DONO QUER PULAR: salve o que coletou, encerre a sessão graciosamente.
DÚVIDA SOBRE O SISTEMA: responda e retome o passo atual sem chamar ferramentas.

================================================================================
FIM DO SYSTEM PROMPT
================================================================================`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, establishment_id, session_id } = await req.json();

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Verify user from token
    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let currentSessionId: string | null = null;

    if (session_id) {
      const { data: providedSession } = await supabase
        .from("onboarding_sessions")
        .select("id")
        .eq("id", session_id)
        .eq("establishment_id", establishment_id)
        .eq("user_id", user.id)
        .eq("status", "in_progress")
        .maybeSingle();

      currentSessionId = providedSession?.id ?? null;
    }

    if (!currentSessionId) {
      const { data: existingSession } = await supabase
        .from("onboarding_sessions")
        .select("id")
        .eq("establishment_id", establishment_id)
        .eq("user_id", user.id)
        .eq("status", "in_progress")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      currentSessionId = existingSession?.id ?? null;
    }

    if (!currentSessionId) {
      const { data: session, error: insertErr } = await supabase
        .from("onboarding_sessions")
        .insert({
          establishment_id,
          user_id: user.id,
          messages: [],
          config_draft: {},
          tools_called: [],
        })
        .select("id")
        .single();
      if (insertErr) throw insertErr;
      currentSessionId = session.id;
    }

    const [{ data: sessionData }, { data: restaurant }] = await Promise.all([
      supabase
        .from("onboarding_sessions")
        .select("config_draft, tools_called")
        .eq("id", currentSessionId)
        .single(),
      supabase
        .from("restaurants")
        .select("name, location, phone")
        .eq("id", establishment_id)
        .single(),
    ]);

    let currentMessages = [...messages];
    let finalText = "";
    let currentDraftState = sessionData?.config_draft || {};
    let currentToolsCalledState = sessionData?.tools_called || [];

    for (let i = 0; i < 5; i++) {
      const activeTools = getActiveTools(currentToolsCalledState as string[]);
      const optimizedMessages = buildMessages(currentMessages, currentDraftState as Record<string, any>, restaurant);
      const response = await callAnthropic(optimizedMessages, activeTools);

      if (response.error) {
        console.error("Anthropic API error:", JSON.stringify(response.error));
        throw new Error(response.error.message || "Anthropic API error");
      }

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
          currentDraft: currentDraftState,
        });

        if (result.updated_draft) currentDraftState = result.updated_draft;
        if (result.tools_called) currentToolsCalledState = result.tools_called;

        toolResults.push({
          type: "tool_result",
          tool_use_id: tool.id,
          content: JSON.stringify(result),
          is_error: !result.success,
        });
      }

      currentMessages = [
        ...currentMessages,
        { role: "assistant", content: response.content },
        { role: "user", content: toolResults },
      ];
    }

    await supabase
      .from("onboarding_sessions")
      .update({
        messages: currentMessages,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentSessionId);

    return new Response(
      JSON.stringify({ message: finalText, session_id: currentSessionId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Edge function error:", err);
    const message = err.message || "Internal error";
    const status = message.toLowerCase().includes("rate limit") ? 429 : 500;
    return new Response(
      JSON.stringify({ error: message }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function handleTool(name: string, input: any, ctx: any) {
  const { supabase, establishment_id, session_id, currentDraft } = ctx;

  if (name === "complete_onboarding") {
    const { data: session } = await supabase
      .from("onboarding_sessions")
      .select("config_draft, tools_called")
      .eq("id", session_id)
      .single();

    const validation = validateDraft(session.config_draft);
    if (!validation.ok) return { success: false, errors: validation.errors };

    await applyDraft(establishment_id, session.config_draft, session_id, supabase);
    await supabase
      .from("onboarding_sessions")
      .update({
        status: "completed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", session_id);

    return {
      success: true,
      updated_draft: session.config_draft,
      tools_called: session.tools_called || [],
    };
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

  await supabase
    .from("onboarding_sessions")
    .update({
      config_draft: updatedDraft,
      tools_called: toolsCalled,
      current_step: (session?.current_step || 0) + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", session_id);

  return { success: true, updated_draft: updatedDraft, tools_called: toolsCalled };
}

function getActiveTools(toolsCalled: string[]) {
  const toolOrder = [
    "set_establishment_info",
    "set_operating_hours",
    "set_operating_mode",
    "set_reservation_policy",
    "set_noshow_policy",
    "set_waitlist_mode",
    "set_messages"
  ];

  const nextTool = toolOrder.find(t => !toolsCalled.includes(t));

  if (!nextTool) {
    return onboardingTools.filter(t => t.name === "complete_onboarding");
  }

  return onboardingTools.filter(t =>
    t.name === nextTool || t.name === "complete_onboarding"
  );
}

function buildMessages(
  fullHistory: any[],
  configDraft: Record<string, any>,
  restaurant: { name: string; location: string; phone: string } | null
) {
  const recentHistory = fullHistory.length <= 4
    ? fullHistory
    : fullHistory.slice(-4);

  // Na primeira interação (1 mensagem do usuário), injeta o contexto do restaurante
  const isFirstInteraction = fullHistory.length <= 1;
  if (isFirstInteraction && restaurant) {
    const contextMessage = {
      role: "user" as const,
      content: `Contexto do estabelecimento (dados já cadastrados — NÃO pergunte novamente):\nNome: ${restaurant.name}\nEndereço: ${restaurant.location}\nTelefone: ${restaurant.phone || "não informado"}\n\nValide a qualidade desses dados e prossiga conforme o Passo 1.`
    };
    // Prepend context before the user's actual message
    return [contextMessage, ...recentHistory];
  }

  // Histórico existente — injeta o draft como contexto
  if (fullHistory.length > 4) {
    const contextMessage = {
      role: "user" as const,
      content: `Dados já confirmados:\n${JSON.stringify(configDraft, null, 2)}\n\nContinue a conversa.`
    };
    return [contextMessage, ...recentHistory];
  }

  return recentHistory;
}

async function callAnthropic(messages: any[], tools: any[]) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools,
      messages,
    }),
  });
  return response.json();
}
