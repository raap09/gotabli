// supabase/functions/onboarding-chat/validators.ts
// Versão 3.0 — alinhado com settings_schema_v3.json

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_MODES    = ["informativo", "confirmativo"]; // nunca 'confirmacao'
const VALID_WAITLIST = ["fifo", "balanced", "max_occupancy"];
const VALID_OP_MODES = ["tables", "environments", "establishment"];
const VALID_INTERVAL = [15, 20, 30, 45, 60, 90, 120];
const DAY_KEYS       = ["0","1","2","3","4","5","6"]; // 0=dom ... 6=sáb

// Campos permitidos por ferramenta — qualquer outro é rejeitado
const ALLOWED: Record<string, Set<string>> = {
  set_establishment_info:  new Set(["name","location","phone","description"]),
  set_operating_hours:     new Set(["operating_days"]),
  set_operating_mode:      new Set(["operating_mode","max_capacity_per_slot","tables","environments"]),
  set_reservation_policy:  new Set(["table_duration_minutes","cancellation_hours",
                                    "auto_confirm_reservations","max_people_per_reservation",
                                    "environment_required"]),
  set_noshow_policy:       new Set(["no_show_tolerance_minutes","notification_mode",
                                    "reminder_hours","email_enabled","whatsapp_enabled"]),
  set_waitlist_mode:       new Set(["waitlist_enabled","waitlist_priority_mode"]),
  set_messages:            new Set(["confirmation_message","cancellation_message"]),
};

export function validatePartial(toolName: string, input: Record<string,any>) {
  const errors: string[] = [];
  const allowed = ALLOWED[toolName];

  // Rejeitar campos desconhecidos
  if (allowed) {
    for (const key of Object.keys(input)) {
      if (!allowed.has(key)) errors.push(`Campo desconhecido: ${key}`);
    }
  }

  if (toolName === "set_establishment_info") {
    if (!input.name?.trim()) errors.push("Nome do estabelecimento é obrigatório.");
    if (!input.location?.trim()) errors.push("Endereço é obrigatório.");
    if (input.location && !input.location.includes(","))
      errors.push("Endereço deve incluir rua, número, bairro e cidade.");
  }

  if (toolName === "set_operating_hours") {
    const od = input.operating_days;
    if (!od) { errors.push("operating_days é obrigatório."); return { ok: false, errors }; }

    // Todas as 7 chaves são obrigatórias
    for (const k of DAY_KEYS) {
      if (!(k in od)) { errors.push(`Chave '${k}' ausente em operating_days.`); continue; }
      const periods = od[k];
      if (periods === null) continue; // dia fechado — ok
      if (!Array.isArray(periods)) { errors.push(`Dia ${k}: deve ser array ou null.`); continue; }
      for (const p of periods) {
        if (!TIME_REGEX.test(p.start))
          errors.push(`Dia ${k}: horário de início inválido '${p.start}'.`);
        if (!TIME_REGEX.test(p.end))
          errors.push(`Dia ${k}: horário de fim inválido '${p.end}'.`);
        if (p.start >= p.end)
          errors.push(`Dia ${k}: horário de fim deve ser depois do início.`);
        if (!VALID_INTERVAL.includes(p.interval_minutes))
          errors.push(`Dia ${k}: interval_minutes deve ser 15, 20, 30, 45, 60, 90 ou 120.`);
      }
    }
    // Chaves extras
    for (const k of Object.keys(od)) {
      if (!DAY_KEYS.includes(k)) errors.push(`Chave '${k}' inválida em operating_days. Use 0-6.`);
    }
  }

  if (toolName === "set_operating_mode") {
    if (!VALID_OP_MODES.includes(input.operating_mode))
      errors.push("operating_mode inválido. Use: tables | environments | establishment.");
    if (input.operating_mode === "tables") {
      if (!input.tables?.length) errors.push("Modo 'tables' requer pelo menos uma mesa.");
      for (const t of (input.tables || [])) {
        if (typeof t.table_number !== "string")
          errors.push("table_number deve ser string (ex: '1', 'Mesa do Chef').");
        if (!t.capacity || t.capacity < 1)
          errors.push("Capacidade de mesa deve ser maior que zero.");
      }
    }
    if (input.operating_mode === "environments") {
      if (!input.environments?.length)
        errors.push("Modo 'environments' requer pelo menos um ambiente.");
    }
  }

  if (toolName === "set_reservation_policy") {
    if (input.table_duration_minutes < 30 || input.table_duration_minutes > 480)
      errors.push("Duração da mesa deve ser entre 30 e 480 minutos.");
    if (input.cancellation_hours < 0 || input.cancellation_hours > 168)
      errors.push("Prazo de cancelamento deve ser entre 0 e 168 horas.");
  }

  if (toolName === "set_noshow_policy") {
    if (!VALID_MODES.includes(input.notification_mode))
      errors.push(`notification_mode inválido. Use "informativo" ou "confirmativo".`);
    if (input.no_show_tolerance_minutes < 0 || input.no_show_tolerance_minutes > 120)
      errors.push("Tolerância de no-show deve ser entre 0 e 120 minutos.");
    if (input.reminder_hours < 1 || input.reminder_hours > 168)
      errors.push("Lembrete deve ser entre 1 e 168 horas de antecedência.");
  }

  if (toolName === "set_waitlist_mode") {
    if (typeof input.waitlist_enabled !== "boolean")
      errors.push("waitlist_enabled deve ser true ou false.");
    if (!VALID_WAITLIST.includes(input.waitlist_priority_mode))
      errors.push("waitlist_priority_mode inválido. Use: fifo | balanced | max_occupancy.");
  }

  return { ok: errors.length === 0, errors };
}

export function validateDraft(draft: Record<string,any>) {
  const errors: string[] = [];
  const required = ["name","location","operating_days","operating_mode",
                    "table_duration_minutes","cancellation_hours",
                    "waitlist_enabled"];

  for (const f of required) {
    if (draft[f] == null) errors.push(`Campo obrigatório ausente: ${f}`);
  }

  if (draft.operating_mode === "tables" && !draft.tables?.length)
    errors.push("Modo tables sem mesas cadastradas.");
  if (draft.operating_mode === "environments" && !draft.environments?.length)
    errors.push("Modo environments sem ambientes cadastrados.");
  if (draft.operating_mode === "establishment" && draft.max_capacity_per_slot !== null
      && draft.max_capacity_per_slot < 1)
    errors.push("Capacidade por slot deve ser maior que zero.");

  return { ok: errors.length === 0, errors };
}

export async function applyDraft(
  establishment_id: string,
  draft: Record<string,any>,
  session_id: string,
  supabase: any
) {
  // Busca config atual para gerar diff
  const { data: current } = await supabase
    .from("establishment_config")
    .select("config")
    .eq("establishment_id", establishment_id)
    .single();

  const currentConfig = current?.config || {};

  // Upsert atômico
  await supabase.from("establishment_config").upsert({
    establishment_id,
    config: draft,
    onboarding_completed: true,
    last_updated_by: "agent",
    updated_at: new Date().toISOString()
  });

  // Log de cada campo alterado
  for (const [field, newVal] of Object.entries(draft)) {
    const oldVal = currentConfig[field] ?? null;
    if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      await supabase.rpc("log_config_change", {
        p_establishment_id: establishment_id,
        p_session_id:       session_id,
        p_field_path:       field,
        p_value_before:     oldVal,
        p_value_after:      newVal,
        p_source:           "agent"
      });
    }
  }
}
