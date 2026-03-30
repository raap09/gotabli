export const onboardingTools = [
  {
    name: "set_establishment_info",
    description: `Chame esta ferramenta quando tiver confirmado nome, endereço completo (rua, número, bairro, cidade, UF), telefone e descrição pública do estabelecimento. Só chame após cada dado ser confirmado. Nunca inclua a descrição sem que o dono tenha aprovado o texto.`,
    input_schema: {
      type: "object",
      properties: {
        name:        { type: "string", description: "Nome do estabelecimento" },
        location:    { type: "string", description: "Endereço completo: 'Rua, Número — Bairro, Cidade, UF'" },
        phone:       { type: "string", description: "Telefone de contato" },
        description: { type: ["string","null"], description: "Descrição pública. null se não quiser." }
      },
      required: ["name","location"]
    }
  },
  {
    name: "set_operating_hours",
    description: `Chame quando os horários de funcionamento estiverem confirmados. Chaves "0" a "6" onde 0=domingo, 1=segunda, 2=terça, 3=quarta, 4=quinta, 5=sexta, 6=sábado. Cada dia: array de períodos [{start:"HH:MM", end:"HH:MM", interval_minutes:N}] ou null se fechado. Todas as 7 chaves são obrigatórias.`,
    input_schema: {
      type: "object",
      properties: {
        operating_days: {
          type: "object",
          properties: {
            "0": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "1": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "2": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "3": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "4": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "5": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] },
            "6": { oneOf: [{type:"null"},{type:"array",items:{type:"object",properties:{start:{type:"string"},end:{type:"string"},interval_minutes:{type:"integer"}},required:["start","end","interval_minutes"]}}] }
          },
          required: ["0","1","2","3","4","5","6"]
        }
      },
      required: ["operating_days"]
    }
  },
  {
    name: "set_operating_mode",
    description: `Chame quando o dono tiver decidido o modo de operação e fornecido todos os dados. Modos: "tables" (requer lista de mesas), "environments" (requer lista de ambientes), "establishment" (requer max_capacity_per_slot). table_number SEMPRE string.`,
    input_schema: {
      type: "object",
      properties: {
        operating_mode: { type:"string", enum:["tables","environments","establishment"] },
        max_capacity_per_slot: { type:["integer","null"] },
        tables: { type:"array", items:{ type:"object", properties:{ table_number:{type:"string"}, capacity:{type:"integer"}, min_capacity:{type:["integer","null"]} }, required:["table_number","capacity"] } },
        environments: { type:"array", items:{ type:"object", properties:{ name:{type:"string"}, max_capacity:{type:["integer","null"]}, is_active:{type:"boolean"} }, required:["name","is_active"] } }
      },
      required: ["operating_mode"]
    }
  },
  {
    name: "set_reservation_policy",
    description: `Chame quando duração, cancelamento, confirmação automática, limite de pessoas e seleção de ambiente estiverem confirmados. environment_required é false automático nos modos establishment e tables sem ambientes.`,
    input_schema: {
      type: "object",
      properties: {
        table_duration_minutes:    { type:"integer", description:"Duração em minutos (30-480)" },
        cancellation_hours:        { type:"integer", description:"Horas para cancelamento (0-168)" },
        auto_confirm_reservations: { type:"boolean" },
        max_people_per_reservation:{ type:["integer","null"] },
        environment_required:      { type:"boolean" }
      },
      required: ["table_duration_minutes","cancellation_hours","auto_confirm_reservations","environment_required"]
    }
  },
  {
    name: "set_noshow_policy",
    description: `Chame quando tolerância de no-show, modo de lembrete, antecedência e canais estiverem confirmados. Email e WhatsApp são AMBOS incluídos no plano base. notification_mode deve ser "informativo" ou "confirmativo" — NUNCA em inglês.`,
    input_schema: {
      type: "object",
      properties: {
        no_show_tolerance_minutes: { type:"integer", description:"Minutos (0-120)" },
        notification_mode:         { type:"string", enum:["informativo","confirmativo"] },
        reminder_hours:            { type:"integer", description:"Horas de antecedência (qualquer valor inteiro positivo, ex: 1, 3, 6, 12, 24, 48)" },
        email_enabled:             { type:"boolean" },
        whatsapp_enabled:          { type:"boolean" }
      },
      required: ["no_show_tolerance_minutes","notification_mode","reminder_hours","email_enabled","whatsapp_enabled"]
    }
  },
  {
    name: "set_waitlist_mode",
    description: `Chame quando a configuração de fila de espera estiver confirmada. Perguntar PRIMEIRO se quer fila habilitada (waitlist_enabled), DEPOIS o modo. Se waitlist_enabled=false, usar priority_mode="balanced" como default.`,
    input_schema: {
      type: "object",
      properties: {
        waitlist_enabled:       { type:"boolean" },
        waitlist_priority_mode: { type:"string", enum:["fifo","balanced","max_occupancy"] }
      },
      required: ["waitlist_enabled","waitlist_priority_mode"]
    }
  },
  {
    name: "set_messages",
    description: `Chame ao final do Passo 7, mesmo que ambas as mensagens sejam null. Não omitir esta chamada.`,
    input_schema: {
      type: "object",
      properties: {
        confirmation_message: { type:["string","null"] },
        cancellation_message: { type:["string","null"] }
      },
      required: ["confirmation_message","cancellation_message"]
    }
  },
  {
    name: "complete_onboarding",
    description: `Chame APENAS após o dono confirmar verbalmente o fechamento ("pode fechar", "pronto", "fechado", "sim", "ok"). Não chame antes. Não recebe parâmetros.`,
    input_schema: { type:"object", properties:{}, required:[] }
  }
];

export const TOOL_FIELD_MAP: Record<string,string[]> = {
  set_establishment_info:  ["name","location","phone","description"],
  set_operating_hours:     ["operating_days"],
  set_operating_mode:      ["operating_mode","max_capacity_per_slot","tables","environments"],
  set_reservation_policy:  ["table_duration_minutes","cancellation_hours","auto_confirm_reservations","max_people_per_reservation","environment_required"],
  set_noshow_policy:       ["no_show_tolerance_minutes","notification_mode","reminder_hours","email_enabled","whatsapp_enabled"],
  set_waitlist_mode:       ["waitlist_enabled","waitlist_priority_mode"],
  set_messages:            ["confirmation_message","cancellation_message"]
};
