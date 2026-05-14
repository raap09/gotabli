## Refatoração WhatsApp via Content Template — daily-briefing-dispatcher

Escopo isolado ao canal WhatsApp da função `sendBriefing` em `supabase/functions/daily-briefing-dispatcher/index.ts`. Nenhuma outra parte da função, schema, frontend ou outras edge functions é tocada.

### 1. Secret

Adicionar via `secrets--add_secret`:
- `BRIEFING_WHATSAPP_CONTENT_SID` = `HX688d3b57d26d34e5b5f6f508d4662a12`

### 2. Resolução do destinatário WhatsApp

Substituir `recipient = ownerProfile?.phone || restaurant?.phone` pela cadeia, na ordem, usando o primeiro valor não-nulo e não-vazio (após trim):

1. `establishment_config.config->>'phone'` onde `establishment_id = cfg.restaurant_id`
2. `restaurants.phone`
3. `profiles.phone` do owner

A consulta extra a `establishment_config` é adicionada dentro do bloco WhatsApp (não em `buildContext`, para manter o resto da função intocado).

### 3. Envio via Content Template

Antes do POST, montar:

```text
capacityStr:
  cap > 0  → "{people}/{cap} ({pct}%)"
  cap null → "{people} pessoas"

alertStr:
  alerts.length > 0 → "⚠️ {N} alerta(s) — abra a agenda"
  caso contrário    → "Sem alertas"
```

`dateStr` reutiliza `formatDateBR(ctx.cfg.timezone)` (já existe no `buildEmailHtml`; mover para variável local no bloco WhatsApp).

`summary` reutiliza `buildSummary(ctx)`.

POST com `ContentSid` + `ContentVariables`:

```ts
const contentVariables = JSON.stringify({
  "1": ctx.restaurant.name,
  "2": dateStr,
  "3": String(s.total),
  "4": String(s.confirmed),
  "5": String(s.pending),
  "6": capacityStr,
  "7": alertStr,
});

const params = new URLSearchParams({
  From: fromNumber,
  To: `whatsapp:${toNumber}`,
  ContentSid: CONTENT_SID,
  ContentVariables: contentVariables,
});
```

Mesmo endpoint Twilio Messages, mesmas credenciais (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER`).

### 4. Fallback freeform (dev / SID ausente)

Se `BRIEFING_WHATSAPP_CONTENT_SID` não estiver setado:
- `console.warn("BRIEFING_WHATSAPP_CONTENT_SID não configurado, usando freeform (só funciona dentro da janela de 24h)")`
- Manter o POST atual com `Body: buildWhatsAppText(ctx)`

### 5. Logs e tratamento de erro

`communication_logs` preservado: mesmo `event_type='daily_briefing'`, `channel='whatsapp'`, mesmos campos `status`/`recipient`/`error_message`. Try/catch e estrutura de `results.push` mantidos sem alteração.

### Escopo negativo

- Dispatcher mode, Force mode, autenticação, claim e `last_sent_date` intocados
- Canal email intocado
- `buildContext`, `buildSummary`, `buildAlerts`, `buildWhatsAppText`, `buildEmailHtml` mantidos (freeform ainda usa `buildWhatsAppText`)
- Sem alteração em schema, RLS, triggers, frontend ou outras functions

### Critérios de aceitação

- Secret `BRIEFING_WHATSAPP_CONTENT_SID` adicionado
- Destinatário tenta `establishment_config.config->>'phone'` primeiro, depois `restaurants.phone`, depois `profiles.phone`
- POST Twilio usa `ContentSid` + `ContentVariables` quando o SID está presente
- Sem SID: freeform com warning logado
- Teste `force: true` envia WhatsApp via template formatado com as 7 variáveis
