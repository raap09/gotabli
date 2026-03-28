const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_MODES    = ["informativo","confirmativo"];
const VALID_WAITLIST = ["fifo","balanced","max_occupancy"];
const VALID_OP_MODES = ["tables","environments","establishment"];
const VALID_INTERVAL = [15,20,30,45,60,90,120];
const DAY_KEYS       = ["0","1","2","3","4","5","6"];

const ALLOWED: Record<string,Set<string>> = {
  set_establishment_info:  new Set(["name","location","phone","description"]),
  set_operating_hours:     new Set(["operating_days"]),
  set_operating_mode:      new Set(["operating_mode","max_capacity_per_slot","tables","environments"]),
  set_reservation_policy:  new Set(["table_duration_minutes","cancellation_hours","auto_confirm_reservations","max_people_per_reservation","environment_required"]),
  set_noshow_policy:       new Set(["no_show_tolerance_minutes","notification_mode","reminder_hours","email_enabled","whatsapp_enabled"]),
  set_waitlist_mode:       new Set(["waitlist_enabled","waitlist_priority_mode"]),
  set_messages:            new Set(["confirmation_message","cancellation_message"]),
};

export function validatePartial(toolName: string, input: Record<string,any>) {
  const errors: string[] = [];
  const allowed = ALLOWED[toolName];

  if (allowed) {
    for (const key of Object.keys(input)) {
      if (!allowed.has(key)) errors.push(`Campo desconhecido: ${key}`);
    }
  }

  if (toolName === "set_establishment_info") {
    if (!input.name?.trim()) errors.push("Nome é obrigatório.");
    if (!input.location?.trim()) errors.push("Endereço é obrigatório.");
  }

  if (toolName === "set_operating_hours") {
    const od = input.operating_days;
    if (!od) { errors.push("operating_days obrigatório."); return { ok:false, errors }; }
    for (const k of DAY_KEYS) {
      if (!(k in od)) { errors.push(`Chave '${k}' ausente.`); continue; }
      const periods = od[k];
      if (periods === null) continue;
      if (!Array.isArray(periods)) { errors.push(`Dia ${k}: deve ser array ou null.`); continue; }
      for (const p of periods) {
        if (!TIME_REGEX.test(p.start)) errors.push(`Dia ${k}: start inválido '${p.start}'.`);
        if (!TIME_REGEX.test(p.end))   errors.push(`Dia ${k}: end inválido '${p.end}'.`);
        if (p.start >= p.end)          errors.push(`Dia ${k}: end deve ser depois do start.`);
        if (!VALID_INTERVAL.includes(p.interval_minutes)) errors.push(`Dia ${k}: interval_minutes inválido.`);
      }
    }
  }

  if (toolName === "set_operating_mode") {
    if (!VALID_OP_MODES.includes(input.operating_mode)) errors.push("operating_mode inválido.");
    if (input.operating_mode === "tables" && !input.tables?.length) errors.push("Modo tables requer mesas.");
    if (input.operating_mode === "environments" && !input.environments?.length) errors.push("Modo environments requer ambientes.");
    for (const t of (input.tables || [])) {
      if (typeof t.table_number !== "string") errors.push("table_number deve ser string.");
      if (!t.capacity || t.capacity < 1) errors.push("Capacidade de mesa deve ser > 0.");
    }
  }

  if (toolName === "set_reservation_policy") {
    if (input.table_duration_minutes < 30 || input.table_duration_minutes > 480)
      errors.push("Duração deve ser 30-480 min.");
    if (input.cancellation_hours < 0 || input.cancellation_hours > 168)
      errors.push("Cancelamento deve ser 0-168h.");
  }

  if (toolName === "set_noshow_policy") {
    if (!VALID_MODES.includes(input.notification_mode))
      errors.push(`notification_mode inválido. Use "informativo" ou "confirmativo".`);
    if (input.no_show_tolerance_minutes < 0 || input.no_show_tolerance_minutes > 120)
      errors.push("Tolerância deve ser 0-120 min.");
    if (input.reminder_hours < 1 || input.reminder_hours > 168)
      errors.push("Lembrete deve ser 1-168h.");
  }

  if (toolName === "set_waitlist_mode") {
    if (typeof input.waitlist_enabled !== "boolean") errors.push("waitlist_enabled deve ser boolean.");
    if (!VALID_WAITLIST.includes(input.waitlist_priority_mode)) errors.push("waitlist_priority_mode inválido.");
  }

  return { ok: errors.length === 0, errors };
}

export function validateDraft(draft: Record<string,any>) {
  const errors: string[] = [];
  const required = ["name","location","operating_days","operating_mode",
                    "table_duration_minutes","cancellation_hours","waitlist_enabled"];

  for (const f of required) {
    if (draft[f] == null) errors.push(`Campo obrigatório ausente: ${f}`);
  }

  if (draft.operating_mode === "tables" && !draft.tables?.length)
    errors.push("Modo tables sem mesas.");
  if (draft.operating_mode === "environments" && !draft.environments?.length)
    errors.push("Modo environments sem ambientes.");

  return { ok: errors.length === 0, errors };
}

export async function applyDraft(
  establishment_id: string,
  draft: Record<string,any>,
  session_id: string,
  supabase: any
) {
  const { data: current } = await supabase
    .from("establishment_config")
    .select("config")
    .eq("establishment_id", establishment_id)
    .single();

  const currentConfig = current?.config || {};

  await supabase.from("establishment_config").upsert({
    establishment_id,
    config: draft,
    onboarding_completed: true,
    last_updated_by: "agent",
    updated_at: new Date().toISOString()
  });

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
