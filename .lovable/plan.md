# Notificação "entrou na fila" — link de acompanhamento

Hoje nem o fluxo público (QR Code, `WaitlistPublic.tsx`) nem o manual (admin via `useWaitlist.addToWaitlist`) avisam o cliente. Vou criar um único disparo, usado pelos dois caminhos, que envia o link `/r/{slug}/fila/status?token=...` por e-mail e WhatsApp.

## Mudanças

### 1. Nova edge function — `supabase/functions/notify-waitlist-joined/index.ts`
Espelha a estrutura de `notify-waitlist-called` (CORS, Resend, Twilio, logs).

- Recebe `{ entryId }`.
- Carrega `waitlist_entries` (`guest_name`, `guest_phone`, `guest_email`, `public_token`, `restaurant_id`) + `restaurants` (`name`, `slug`).
- Monta `statusUrl = ${PUBLIC_SITE_URL ?? "https://gotabli.com"}/r/${slug}/fila/status?token=${public_token}`.
- **Checagem de contato antes do envio**:
  - Sem telefone → pula WhatsApp, registra `communication_logs` com `status='skipped'` e `error_message='no_phone'`.
  - Sem e-mail → pula e-mail, registra `status='skipped'` e `error_message='no_email'`.
- **E-mail (Resend)**: `from: GoTabli <noreply@contato.gotabli.com>`, `subject: "Você está na fila do {restaurante}"`, corpo com nome + link clicável; sem posição estimada. Loga `sent`/`failed`.
- **WhatsApp (Twilio)**: lê `WAITLIST_JOINED_CONTENT_SID`. Se existir, usa Content API. Se não, manda `Body` texto livre: `"Olá, {nome}! Você entrou na fila do {restaurante}. Acompanhe sua posição em tempo real: {statusUrl}"`. No fallback, loga com `error_message='template_sid_not_configured_used_free_text'` (ainda `status='sent'` se a chamada Twilio passar).
- Try/catch por canal — falha em um não interrompe o outro.
- Sempre retorna 200 com `{ results: [...] }`; nunca 500 por falha de notificação.
- Todos os logs usam `event_type='waitlist_joined'`.

### 2. `supabase/config.toml`
Sem mudança — o padrão (`verify_jwt = false` herdado) é suficiente; nenhuma outra função do projeto adiciona bloco específico só para isso.

### 3. `src/hooks/useWaitlist.ts` — `addToWaitlist`
Após o insert bem-sucedido (já com `.select().single()` retornando `id`), fire-and-forget:
```ts
supabase.functions
  .invoke("notify-waitlist-joined", { body: { entryId: entry.id } })
  .catch((err) => console.error("Waitlist join notification error:", err));
```
Sem alterar a query nem bloquear o fluxo.

### 4. `src/pages/WaitlistPublic.tsx`
Hoje o `.select` traz só `public_token`. Mudar para `.select("id, public_token")` e, logo após o sucesso do insert, disparar o mesmo fire-and-forget com `inserted.id`. Nenhuma mudança visual.

## Escopo negativo
- Sem trigger de DB; sem `pg_net`.
- Sem alterar `notify-waitlist-called` ou outras funções.
- Sem mudanças em scoring/prioridade da fila.
- Sem alterar UI/textos da tela de confirmação além do disparo silencioso.
- Sem bloquear criação de entrada por ausência de contato.
- Sem incluir posição estimada na notificação.

## Critérios de aceitação
- Admin adiciona manualmente → cliente recebe e-mail (e WhatsApp se telefone presente) com o link.
- QR Code segue mesmo comportamento.
- Sem telefone → log `skipped/no_phone`; sem e-mail → log `skipped/no_email`; entrada sempre criada.
- Falha em um canal não impede o outro; todos os envios logados em `communication_logs` com `event_type='waitlist_joined'`.
- `WAITLIST_JOINED_CONTENT_SID` ausente → fallback texto livre com log informando.
- Nenhuma alteração em regras de negócio, scoring ou UI existentes.
