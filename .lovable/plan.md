# Briefing Diário — Parte 2/3: Edge Function `daily-briefing-dispatcher`

Criar `supabase/functions/daily-briefing-dispatcher/index.ts`. Sem `verify_jwt` próprio (autorização via `X-Cron-Secret` ou Bearer da requisição). Sem mudanças em outras tabelas/funcs.

## Adaptações ao spec (schema real)

- Reservas: `guest_name`, `guest_phone`, `guest_email`, `people_count`, `time_slot`, `date`, `status`, `notes`, `preferred_environment_id`, `table_id`. Status válidos: `pending|confirmed|checked_in|cancelled|no_show`. Filtro: `status not in ('cancelled','no_show')`.
- Ambiente: join com `environments(name)` via `preferred_environment_id`.
- CRM: `customers` (match por `restaurant_id` + `phone`) → `tags` (array) e `total_no_shows`. Tag VIP: qualquer entrada cujo `lower(tag).includes('vip')`.
- `large_group_threshold`: usa o da `daily_briefing_config`.
- Capacidade: `restaurants.max_capacity_per_slot` (pode ser null → exibir "—" e omitir percentual).
- Owner email/phone: `profiles.email` / `profiles.phone || restaurants.phone` (mesmo padrão de `notify-admin-new-reservation`).
- **Experiências do dia**: `experience_bookings` filtrando por `reservation_id in (ids do dia)` + `status in ('paid','confirmed')`. Como a tabela `experience_bookings` **possui** coluna `restaurant_id` (confirmado no schema), adicionar também `restaurant_id = cfg.restaurant_id` como guarda extra. Join com `experiences(name)` e `reservations(time_slot)` para horário; agrupar em memória por `experience_id`.

## Fluxo

### 1. Roteamento (no início do handler)

- `OPTIONS` → 204 com `corsHeaders`.
- Lê body opcional (`{}` se vazio). Se `body.force === true && body.restaurant_id` → **modo Force**. Caso contrário → **modo Dispatcher**.

### 2. CORS

Não há util compartilhado em `_shared/`. Reaproveitar **o mesmo bloco inline** usado em `notify-admin-new-reservation` (define `const corsHeaders` no topo do arquivo):

```ts
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
```

`x-cron-secret` adicionado à allowlist. **Toda** resposta (200, 401, 403, 404, 500, modo dispatcher e modo force) deve fazer `headers: { ...corsHeaders, "Content-Type": "application/json" }`.

### 3. Modo Dispatcher

1. Validar `req.headers.get('x-cron-secret') === Deno.env.get('BRIEFING_CRON_SECRET')`. Falha → 401 (com CORS).
2. **Service-role client** (`SUPABASE_SERVICE_ROLE_KEY`) — único client usado em todo o modo dispatcher, inclusive no claim atômico.
3. `select * from daily_briefing_config where enabled = true`.
4. Para cada config:
   - Calcular `HH:mm` atual no `timezone` via `Intl.DateTimeFormat('en-GB', { timeZone, hour:'2-digit', minute:'2-digit', hour12:false })`. Comparar com `send_time.slice(0,5)`. Diferente → `skipped++`, continua.
   - Calcular `today` (`YYYY-MM-DD`) no timezone via `en-CA`.
   - **Claim atômico — service-role client (explícito):**
     ```ts
     const { data: claim } = await sbAdmin
       .from('daily_briefing_config')
       .update({ last_sent_date: today })
       .eq('id', cfg.id)
       .eq('enabled', true)
       .or(`last_sent_date.is.null,last_sent_date.lt.${today}`)
       .select('id');
     ```
     Se `!claim?.length` → `skipped++` (outro worker já pegou).
   - `await sendBriefing(sbAdmin, cfg, today, { isForce: false })` em try/catch (erro só loga).
   - `processed++`; se ≥ 1 canal sucesso → `sent++`.
5. Retorna `{ processed, sent, skipped }` 200 com CORS.

### 4. Modo Force

1. Validar `Authorization: Bearer <token>`. Se token === `SUPABASE_SERVICE_ROLE_KEY` → autorizado direto. Caso contrário, criar client com esse token, `auth.getUser()`, e checar via service-role `select id from restaurants where id = restaurant_id and owner_user_id = user.id` (ou `is_superadmin`). Falha → 401/403 (com CORS).
2. Carrega config (`maybeSingle`); ausente → 404 (com CORS).
3. Calcula `today` no `timezone`.
4. `await sendBriefing(sbAdmin, cfg, today, { isForce: true })` — **não** atualiza `last_sent_date`.
5. Retorna `{ success: true, results }` 200 com CORS.

### 5. `sendBriefing(sbAdmin, cfg, today, { isForce })`

1. **Queries** (sempre `sbAdmin`):
   - `restaurants` → `name, phone, max_capacity_per_slot, owner_user_id`.
   - `profiles` por `owner_user_id` → `email, name, phone`.
   - `reservations` join `environments(name)`, filtro `restaurant_id`, `date = today`, `status not in ('cancelled','no_show')`, ordenado por `time_slot asc`.
   - `customers` por `restaurant_id` + `phone in (...)` (apenas reservas com `guest_phone`).
   - `experience_bookings` filtro `reservation_id in (ids)` + `status in ('paid','confirmed')` + `restaurant_id = cfg.restaurant_id` (guarda extra), join `experiences(name)`. Agrupar por `experience_id` em memória; horário = `time_slot` da reserva associada.
2. **Construir conteúdo** (estrutura `Briefing` com seções derivadas).
3. **WhatsApp** (se `cfg.channels.includes('whatsapp')`):
   - Destinatário: `profile.phone || restaurant.phone`. Ausente → log warn, pula.
   - **Twilio Freeform** (`Body` direto, não Content Template). Endpoint Messages padrão (mesmo de `notify-admin-new-reservation`). Falha → log + segue.
4. **E-mail** (se `cfg.channels.includes('email')`):
   - Destinatário: `profile.email`. Ausente → log warn, pula.
   - Resend `from: 'GoTabli <noreply@contato.gotabli.com>'`, subject: `📋 Briefing do dia — {restaurantName}`.
   - HTML montado conforme estilo abaixo.
5. **Logs em `communication_logs`**: `event_type = 'daily_briefing'`, `channel`, `status (sent|failed)`, `recipient`, `error_message`, `restaurant_id`. Sem `reservation_id`.
6. Retorna `{ results: [...] }`. Erros isolados por canal.

### 6. Briefing (texto base)

Sempre seções 1, 2 e rodapé; demais condicionais.

1. **Cabeçalho** — `📋 *Briefing GoTabli* — {nome}` + `📅 {dia_semana}, {data BR}` (`Intl.DateTimeFormat('pt-BR', { timeZone })`).
2. **Resumo** — total, confirmadas (`confirmed`+`checked_in`), pendentes (`pending`), pessoas esperadas (`sum(people_count)`), capacidade (`max_capacity_per_slot` ou `—`), percentual omitido se capacidade null/0. Se total = 0 → "Nenhuma reserva agendada para hoje."
3. **Agenda** (total > 0): `{HH:MM} — {nome} · {N} pessoas · {ambiente|—}`; linha `↳ {notes}` se houver.
4. **Alertas** (se ≥ 1): bullets nas 3 condições (no-show, VIP, grupo grande). Match no CRM por phone normalizado (últimos 8 dígitos, igual trigger). `large_group_threshold` da config.
5. **Experiências** (se ≥ 1): `{nome} · {N} reserva(s) · {time_slot}` por experiência única.
6. **Rodapé** — `—\nGoTabli · gotabli.app`.

### 7. HTML do e-mail

- Bg `#F8F4EF`; container `max-width:600px;margin:0 auto;background:#fff;padding:32px;border-radius:12px`.
- H Playfair Display (fallback Georgia) `#D84315`. Body DM Sans (fallback Arial) `#1C1C1C`.
- Divisor `<hr style="border:none;border-top:1px solid rgba(216,67,21,0.3);margin:24px 0">`.
- Tabela agenda: `border-collapse:collapse`, linhas `border-bottom:1px solid #F8F4EF`.
- Cards de alerta: `border-left:3px solid #D84315; padding:8px 12px; background:#FDF1E8; margin:8px 0`.
- Rodapé `#888`, link `gotabli.app` em `#D84315`.

## Critérios de aceitação (mapeamento)

- Sem `X-Cron-Secret` no dispatcher → 401 com CORS.
- `force=true` ignora horário e `last_sent_date` e não escreve `last_sent_date`.
- Claim atômico via service-role client + filtro `enabled=true` + `or(last_sent_date.is.null, last_sent_date.lt.today)` impede 2 envios.
- Sem reservas → "Nenhuma reserva agendada para hoje" + envio normal.
- Alertas: apenas pelas 3 regras (no-show, VIP, party_size ≥ threshold).
- Try/catch independentes por canal.
- `restaurant_id + force:true + Bearer owner` → 200 com CORS.

## Escopo negativo

- Sem alterações em outras tabelas, funções, triggers ou config.toml.
- Sem novo template Twilio Content (freeform `Body`).
- Sem frontend.
- Sem nova tabela de logs (reusa `communication_logs`).

## Pós-deploy (validação rápida)

1. `curl_edge_functions` POST sem header → 401.
2. POST com `X-Cron-Secret` correto e `{}` → 200 com contadores.
3. POST Bearer owner + `{ restaurant_id, force: true }` → 200 e mensagem chega.
