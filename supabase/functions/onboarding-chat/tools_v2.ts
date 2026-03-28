// tools_v2.ts — Definições das 8 ferramentas de onboarding GoTabli
// Baseado em settings_schema_v3.json
// Mudanças v2:
//   - set_operating_hours: novo formato operating_days (chaves 0-6, {start,end,interval_minutes})
//   - set_noshow_policy: "confirmativo" em vez de "confirmacao"
//   - set_waitlist_mode: adicionado waitlist_enabled boolean
//   - set_establishment_info: location agora required (endereço obrigatório)
//   - Passo 8: experiences adicionado à apresentação de features

export const onboardingTools = [

  // ─────────────────────────────────────────────────────────
  // PASSO 1 — Identificação
  // ─────────────────────────────────────────────────────────
  {
    name: "set_establishment_info",
    description: `Chame esta ferramenta quando tiver confirmado:
- nome do estabelecimento
- endereço completo (rua, número, bairro, cidade, UF)
- telefone de contato
- descrição pública (somente após aprovação explícita do dono)

Só chame após cada dado ser confirmado. Nunca inclua a descrição
sem que o dono tenha aprovado o texto.`,
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Nome do estabelecimento"
        },
        location: {
          type: "string",
          description: "Endereço completo no formato: 'Rua, Número — Bairro, Cidade, UF'. Ex: 'Rua Haddock Lobo, 1498 — Jardins, São Paulo, SP'"
        },
        phone: {
          type: "string",
          description: "Telefone de contato. null se não informado."
        },
        description: {
          type: ["string", "null"],
          description: "Descrição pública exibida aos clientes. null se o dono não quiser ou não tiver aprovado ainda."
        }
      },
      required: ["name", "location"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 2 — Horários de funcionamento
  // ─────────────────────────────────────────────────────────
  {
    name: "set_operating_hours",
    description: `Chame quando os horários de funcionamento por dia da semana
estiverem totalmente confirmados, incluindo o intervalo entre slots.

MAPEAMENTO DE CHAVES:
0 = domingo, 1 = segunda, 2 = terça, 3 = quarta,
4 = quinta, 5 = sexta, 6 = sábado

FORMATO DE CADA PERÍODO:
{ "start": "HH:MM", "end": "HH:MM", "interval_minutes": N }
- start/end: horário de início e fim do período (ex: "12:00", "15:00")
- interval_minutes: de quanto em quanto tempo o sistema gera slots
  de reserva dentro desse período (ex: 30 ou 60)

DIA FECHADO = null (não omitir — todas as 7 chaves são obrigatórias)

Restaurante com almoço e jantar em dias de semana, período único no fim de semana:
{
  "0": null,
  "1": [{"start":"12:00","end":"15:00","interval_minutes":30},{"start":"19:00","end":"22:30","interval_minutes":30}],
  "2": [{"start":"12:00","end":"15:00","interval_minutes":30},{"start":"19:00","end":"22:30","interval_minutes":30}],
  "3": [{"start":"12:00","end":"15:00","interval_minutes":30},{"start":"19:00","end":"22:30","interval_minutes":30}],
  "4": [{"start":"12:00","end":"15:00","interval_minutes":30},{"start":"19:00","end":"22:30","interval_minutes":30}],
  "5": [{"start":"12:00","end":"15:00","interval_minutes":30},{"start":"19:00","end":"23:00","interval_minutes":30}],
  "6": [{"start":"12:00","end":"23:00","interval_minutes":60}]
}`,
    input_schema: {
      type: "object",
      properties: {
        operating_days: {
          type: "object",
          description: "Objeto com chaves '0' a '6' (strings). Todas as 7 chaves são obrigatórias.",
          properties: {
            "0": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "1": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "2": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "3": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "4": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "5": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] },
            "6": { oneOf: [{ type: "null" }, { type: "array", items: { type: "object", properties: { start: { type: "string" }, end: { type: "string" }, interval_minutes: { type: "integer" } }, required: ["start", "end", "interval_minutes"] } }] }
          },
          required: ["0", "1", "2", "3", "4", "5", "6"]
        }
      },
      required: ["operating_days"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 3 — Modo de operação
  // ─────────────────────────────────────────────────────────
  {
    name: "set_operating_mode",
    description: `Chame quando o dono tiver decidido e confirmado o modo de operação
e fornecido todos os dados necessários para esse modo.

MODOS:
- "tables": cada reserva é alocada a uma mesa específica. Requer lista de mesas.
- "environments": disponibilidade controlada por ambiente. Requer lista de ambientes.
- "establishment": só controla total de pessoas por slot. Requer max_capacity_per_slot.

table_number SEMPRE string ("1", "Mesa do Chef", "Varanda 1") — nunca inteiro.`,
    input_schema: {
      type: "object",
      properties: {
        operating_mode: {
          type: "string",
          enum: ["tables", "environments", "establishment"],
          description: "Modo de operação escolhido"
        },
        max_capacity_per_slot: {
          type: ["integer", "null"],
          description: "Capacidade total por slot. Só para modo 'establishment'. null = ilimitado."
        },
        tables: {
          type: "array",
          description: "Lista completa de mesas. Só para modo 'tables'.",
          items: {
            type: "object",
            properties: {
              table_number:  { type: "string", description: "Identificador da mesa — sempre string" },
              capacity:      { type: "integer", description: "Capacidade máxima" },
              min_capacity:  { type: ["integer", "null"], description: "Capacidade mínima para alocação. null = sem mínimo." }
            },
            required: ["table_number", "capacity"]
          }
        },
        environments: {
          type: "array",
          description: "Lista completa de ambientes. Só para modo 'environments'.",
          items: {
            type: "object",
            properties: {
              name:         { type: "string" },
              max_capacity: { type: ["integer", "null"], description: "Capacidade máxima. null = ilimitado." },
              is_active:    { type: "boolean", description: "false = inativo por padrão (ex: sala privativa)" }
            },
            required: ["name", "is_active"]
          }
        }
      },
      required: ["operating_mode"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 4 — Política de reservas
  // ─────────────────────────────────────────────────────────
  {
    name: "set_reservation_policy",
    description: `Chame quando duração média, cancelamento, confirmação automática,
limite de pessoas e seleção de ambiente estiverem confirmados.

environment_required:
- Modo 'establishment': sempre false (não perguntar)
- Modo 'tables' sem ambientes: sempre false (não perguntar)
- Modo 'environments' ou 'tables' com ambientes: perguntar ao dono`,
    input_schema: {
      type: "object",
      properties: {
        table_duration_minutes: {
          type: "integer",
          description: "Duração média de ocupação em minutos (30-480)"
        },
        cancellation_hours: {
          type: "integer",
          description: "Horas mínimas antes da reserva para cancelamento gratuito (0-168)"
        },
        auto_confirm_reservations: {
          type: "boolean",
          description: "true = confirma automaticamente, false = aprovação manual por reserva"
        },
        max_people_per_reservation: {
          type: ["integer", "null"],
          description: "Máximo de pessoas por reserva individual. null = sem limite."
        },
        environment_required: {
          type: "boolean",
          description: "Se o cliente deve escolher o ambiente na reserva. false automático nos modos establishment e tables sem ambientes."
        }
      },
      required: ["table_duration_minutes", "cancellation_hours", "auto_confirm_reservations", "environment_required"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 5 — No-show e confirmação
  // ─────────────────────────────────────────────────────────
  {
    name: "set_noshow_policy",
    description: `Chame quando tolerância de no-show, modo de lembrete,
antecedência e canais de notificação estiverem confirmados.

CANAIS: email e WhatsApp são AMBOS incluídos no plano base.
Nunca diga que WhatsApp requer contratação adicional.
Perguntar qual o dono quer ativar: "email, WhatsApp ou os dois?"

MODO DO LEMBRETE:
- "informativo": envia aviso simples, sem pedir resposta
- "confirmativo": envia link para o cliente confirmar presença com um clique
NUNCA usar "confirmacao", "informational", "confirmation" ou qualquer valor em inglês.`,
    input_schema: {
      type: "object",
      properties: {
        no_show_tolerance_minutes: {
          type: "integer",
          description: "Minutos de espera antes de marcar como no-show (0-120)"
        },
        notification_mode: {
          type: "string",
          enum: ["informativo", "confirmativo"],
          description: "Modo do lembrete — SEMPRE em português"
        },
        reminder_hours: {
          type: "integer",
          description: "Horas de antecedência do lembrete (1-168)"
        },
        email_enabled: {
          type: "boolean",
          description: "Enviar lembretes por email"
        },
        whatsapp_enabled: {
          type: "boolean",
          description: "Enviar lembretes por WhatsApp (incluído no plano base)"
        }
      },
      required: ["no_show_tolerance_minutes", "notification_mode", "reminder_hours", "email_enabled", "whatsapp_enabled"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 6 — Fila de espera
  // ─────────────────────────────────────────────────────────
  {
    name: "set_waitlist_mode",
    description: `Chame quando a configuração de fila de espera estiver confirmada.

IMPORTANTE: perguntar PRIMEIRO se o dono quer fila de espera habilitada
(waitlist_enabled). Só perguntar sobre o modo de prioridade se
waitlist_enabled = true.

Se waitlist_enabled = false, chamar esta ferramenta com:
{ "waitlist_enabled": false, "waitlist_priority_mode": "balanced" }
(balanced é o default, não há necessidade de perguntar o modo)`,
    input_schema: {
      type: "object",
      properties: {
        waitlist_enabled: {
          type: "boolean",
          description: "Se a fila de espera está habilitada. Perguntar ao dono antes do modo."
        },
        waitlist_priority_mode: {
          type: "string",
          enum: ["fifo", "balanced", "max_occupancy"],
          description: "Modo de prioridade. fifo = ordem de chegada, balanced = equilibrado, max_occupancy = maximiza ocupação. Só relevante se waitlist_enabled = true."
        }
      },
      required: ["waitlist_enabled", "waitlist_priority_mode"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 7 — Mensagens personalizadas
  // ─────────────────────────────────────────────────────────
  {
    name: "set_messages",
    description: `Chame ao final do Passo 7, independente de o dono querer
ou não as mensagens. Se não quiser, passe null para ambas.

Não omitir a chamada desta ferramenta — o validator usa a presença
dela para saber que o passo foi concluído.

Se o dono pedir sugestão de texto, ofereça uma mensagem alinhada
com o perfil e tom do estabelecimento, aguarde aprovação e só então
inclua o texto aprovado.`,
    input_schema: {
      type: "object",
      properties: {
        confirmation_message: {
          type: ["string", "null"],
          description: "Mensagem enviada ao confirmar reserva. null = sem mensagem personalizada."
        },
        cancellation_message: {
          type: ["string", "null"],
          description: "Mensagem enviada ao cancelar reserva. null = sem mensagem personalizada."
        }
      },
      required: ["confirmation_message", "cancellation_message"]
    }
  },

  // ─────────────────────────────────────────────────────────
  // PASSO 8 — Commit (após confirmação verbal do fechamento)
  // ─────────────────────────────────────────────────────────
  {
    name: "complete_onboarding",
    description: `Chame APENAS após o dono confirmar verbalmente o fechamento.

Confirmações válidas: "pode fechar", "pronto", "fechado", "sim",
"isso", "ok", "tá bom" em resposta à pergunta "Fechamos por aqui?"

Não chame antes dessa confirmação — mesmo que todos os passos
anteriores estejam completos e todas as outras ferramentas
tenham sido chamadas com sucesso.

Esta ferramenta não recebe parâmetros. Ela sinaliza ao backend
que deve validar o draft acumulado e aplicar na config real.`,
    input_schema: {
      type: "object",
      properties: {},
      required: []
    }
  }

];

// ─────────────────────────────────────────────────────────
// MAPEAMENTO: ferramenta → campos que ela escreve no draft
// Usado pela Edge Function para o merge incremental
// ─────────────────────────────────────────────────────────
export const TOOL_FIELD_MAP = {
  set_establishment_info:  ["name", "location", "phone", "description"],
  set_operating_hours:     ["operating_days"],
  set_operating_mode:      ["operating_mode", "max_capacity_per_slot", "tables", "environments"],
  set_reservation_policy:  ["table_duration_minutes", "cancellation_hours", "auto_confirm_reservations", "max_people_per_reservation", "environment_required"],
  set_noshow_policy:       ["no_show_tolerance_minutes", "notification_mode", "reminder_hours", "email_enabled", "whatsapp_enabled"],
  set_waitlist_mode:       ["waitlist_enabled", "waitlist_priority_mode"],
  set_messages:            ["confirmation_message", "cancellation_message"]
};

// Campos permitidos por ferramenta — o validator rejeita qualquer outro
export const ALLOWED_FIELDS_PER_TOOL = Object.fromEntries(
  Object.entries(TOOL_FIELD_MAP).map(([tool, fields]) => [tool, new Set(fields)])
);

