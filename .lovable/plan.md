
# Logging persistente das comunicações da fila

Hoje a edge function `notify-waitlist-called` envia Email/WhatsApp/SMS quando um cliente é chamado, mas **não grava nada em `communication_logs`**. Resultado: o admin da Hocus Pocus não tem como saber se a mensagem chegou, e nós não conseguimos auditar falhas. Este plano destrava observabilidade ponta a ponta sem mudar o fluxo do operador.

## Objetivos

1. Cada chamada da fila gera linhas em `communication_logs` (uma por canal tentado), iguais em formato às de reservas.
2. O card do cliente "chamado" passa a mostrar discretamente quais canais saíram com sucesso.
3. Falhas de Twilio/Resend deixam de ser silenciosas — viram `status='failed'` com mensagem de erro persistida.

## Mudanças

### 1. Migration em `communication_logs`

Três ajustes na tabela existente (sem quebrar nada):

- **Adicionar coluna** `waitlist_entry_id uuid NULL REFERENCES waitlist_entries(id) ON DELETE CASCADE`
- **Relaxar CHECK de `event_type`** para incluir `'waitlist_called'`
- **Relaxar CHECK de `channel`** para incluir `'sms'` e `'in_app'`
- **Adicionar CHECK** garantindo que cada linha aponta para `reservation_id` OU `waitlist_entry_id` (não os dois nulos)
- Index em `(restaurant_id, waitlist_entry_id)` para consulta rápida no card

### 2. `supabase/functions/notify-waitlist-called/index.ts`

Após cada tentativa (email/WhatsApp/SMS/in-app), inserir em `communication_logs`:

```ts
await supabase.from("communication_logs").insert({
  restaurant_id: entry.restaurant_id,
  waitlist_entry_id: entry.id,
  event_type: "waitlist_called",
  channel: "whatsapp", // ou "email" / "sms" / "in_app"
  recipient: toNumber, // ou email
  status: ok ? "sent" : "failed",
  error_message: ok ? null : msg,
});
```

- Inserts dentro do `try/catch` de cada canal — uma falha de log nunca derruba o envio
- Usa o client com `SUPABASE_SERVICE_ROLE_KEY` (já configurado na função)
- Nenhuma alteração na lógica de envio; só observabilidade

### 3. UI: indicador no card da fila

Em `src/components/WaitlistEntryCard.tsx` (ou onde o card "called" é renderizado), quando `status === 'called'`:

- Hook leve: `useWaitlistCommsStatus(entryId)` que consulta `communication_logs` filtrando por `waitlist_entry_id`
- Renderizar pequenos badges abaixo do nome: `📧 enviado` `💬 enviado` `📱 falhou` (ícone + texto curto)
- Se algum canal falhou, badge vermelha + tooltip com `error_message`

Implementação minimalista: 1 query única quando o card monta, sem realtime (admin recarrega se quiser ver atualização).

### 4. Restrições / não-objetivos

- **Não** mudar o fluxo de `callEntry` — ele continua fire-and-forget
- **Não** alterar logs de reservas — o `event_type='waitlist_called'` é canal novo
- **Não** criar tabela nova — reutilizar `communication_logs` evita fragmentar a métrica de comunicações
- RLS: a policy atual de `communication_logs` por `restaurant_id` já cobre o caso novo

## Arquivos afetados

```text
migration SQL (1 nova)
supabase/functions/notify-waitlist-called/index.ts  (4 inserts adicionados)
src/components/WaitlistEntryCard.tsx                (badges + hook)
src/hooks/useWaitlistCommsStatus.ts                 (novo, ~25 linhas)
```

## Resultado esperado

Após deploy, próxima chamada da Hocus Pocus deixa rastro completo: card mostra se WhatsApp e SMS saíram, e qualquer erro de Twilio fica visível em vez de morrer no `console.error` do navegador.
