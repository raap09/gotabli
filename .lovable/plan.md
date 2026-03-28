

## Gerar settings_schema.json v2

### Objetivo
Criar um arquivo `/mnt/documents/settings_schema_v2.json` documentando exaustivamente todos os parâmetros configuráveis de estabelecimento, incluindo tabelas auxiliares e módulos adicionais (garantia, experiências, comunicação, menu digital, waitlist).

### Escopo da documentação

O schema cobrirá os seguintes grupos de parâmetros, extraídos da análise das tabelas e telas:

**1. Tabela `restaurants`** — Parâmetros gerais
- `name`, `description`, `location`, `phone`, `slug`, `images`
- `operating_days` (JSONB com períodos por dia)
- `table_duration_minutes`, `cancellation_hours`
- `environment_required`, `auto_confirm_reservations`
- `max_capacity_per_slot`, `max_people_per_reservation`
- `waitlist_enabled`, `waitlist_priority_mode`
- `confirmation_message`, `cancellation_message`
- `status`, `is_founder`, `lead_source_id`

**2. Tabela `environments`** — Ambientes
- `name`, `description`, `max_capacity`, `is_active`

**3. Tabela `tables`** — Mesas
- `table_number`, `capacity`, `min_capacity`, `environment_id`, `is_available`

**4. Tabela `blocked_slots`** — Bloqueios
- `date`, `time_slot`, `end_time`, `reason`

**5. Tabela `notification_channels`** — Comunicação
- `event_type`, `email_enabled`, `whatsapp_enabled`, `reminder_hours`, `mode`

**6. Tabela `guarantee_policies`** — Garantia de reserva
- `is_enabled`, `value_type`, `value_amount`, `free_cancellation_hours`
- `apply_weekends_only`, `apply_peak_hours_only`, `apply_min_group_size`
- `apply_environments`, `apply_specific_dates`
- `policy_text`, `policy_version`, `test_mode`, `test_days`

**7. Tabela `experiences`** — Experiências
- `name`, `description`, `image_url`, `type`, `pricing_type`, `price_cents`
- `max_participants`, `duration_minutes`, `cancellation_hours`
- `refund_policy`, `no_show_policy`, `is_active`
- `available_days`, `available_time_slots`, `available_dates`, `available_environment_ids`
- `min_group_size`, `max_group_size`, `requires_prepayment`, `sort_order`

**8. Tabela `digital_menus`** — Menu Digital
- `slug`, `title`, `subtitle`, `description`, `cover_image_url`, `pdf_url`
- `is_active`, `show_prices`, `enable_preorder`

**9. Tabela `subscriptions`** — Assinatura
- `status`, `trial_start`, `trial_end`, `base_price_cents`

### Formato de cada campo
```json
{
  "field": "nome_do_campo",
  "table": "tabela",
  "type": "text | integer | boolean | jsonb | uuid | date | text[] | integer[] | uuid[]",
  "valid_values": "enum ou range descritivo",
  "default": "valor padrão do DB ou da UI",
  "required": true/false,
  "description": "Descrição curta em PT-BR"
}
```

### Implementação
1. Executar um script que gera o JSON com todos os campos mapeados acima
2. Salvar em `/mnt/documents/settings_schema_v2.json`
3. Entregar como artefato para download

### Modo de ocupação (documentado como regra derivada)
Incluir uma seção `occupancy_mode_rules` explicando como o modo é inferido:
- `tables` se houver registros em `tables`
- `environments` se houver registros em `environments` e nenhum em `tables`
- `establishment` como fallback usando `max_capacity_per_slot`

