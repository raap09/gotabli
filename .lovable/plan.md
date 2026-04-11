

## Plano: Corrigir 3 bugs — Status, claim por telefone, ambiente na notificação

### Bug 1 — Status exibido incorretamente

**`RestaurantPublic.tsx`:**
- Adicionar estado `reservationStatus` (string). Setá-lo na linha 427 onde já é lido do resultado.
- Na tela `step === "confirmed"` (linhas 532-586): condicionar ícone, título e subtítulo com base em `reservationStatus`:
  - `confirmed` → CheckCircle2 verde + "Reserva confirmada!"
  - `pending` → Clock amarelo + "Reserva recebida!" + "O restaurante irá confirmar em breve."

**`RestaurantDetail.tsx`:**
- Adicionar estado `reservationStatus`. Setá-lo no handler (linha 172 já tem `reservationStatus` local).
- Na seção `confirmed` (linhas 246-280): mesmo tratamento condicional de ícone/título.
- Importar `Clock` do lucide-react.

**Edge function `send-reservation-notification/index.ts`:**
- Adicionar `"pending"` ao `EventType`.
- Criar template `pending` no `buildEmailContent`: subject "📩 Reserva recebida — aguardando confirmação", tom de solicitação recebida.
- No bloco WhatsApp: se `type === 'pending'`, não enviar WhatsApp (não há contentSid aprovado para pending).

### Bug 2 — Claim por telefone

**Migration SQL:**
- `CREATE OR REPLACE FUNCTION claim_guest_reservations(user_id uuid, user_email text)` — match apenas por `guest_email = user_email`, sem telefone. `SECURITY DEFINER SET search_path = public`.

**`src/pages/MyReservations.tsx` (linha 146):**
- Atualizar chamada para `supabase.rpc("claim_guest_reservations", { user_id: user.id, user_email: user.email })`.

**Validação:** Executar query SQL para verificar claims incorretos e logar resultado.

### Bug 3 — Ambiente na notificação

**Edge function `send-reservation-notification/index.ts`:**
- Após carregar reserva, resolver `preferred_environment_id` → nome via query em `environments`.
- Adicionar linha "📍 Local: {nome}" em todos os templates de email (confirmation, pending, reminder, modification) quando presente.
- Para WhatsApp: não modificar content variables (templates Meta são fixos — adicionar variável quebraria o template aprovado).

### Arquivos editados

| Arquivo | Mudança |
|---|---|
| `src/pages/RestaurantPublic.tsx` | Estado `reservationStatus`, tela condicional pending/confirmed |
| `src/pages/RestaurantDetail.tsx` | Estado `reservationStatus`, tela condicional, import Clock |
| `supabase/functions/send-reservation-notification/index.ts` | Tipo pending, template email, resolver ambiente, skip WhatsApp para pending |
| `src/pages/MyReservations.tsx` | Atualizar chamada RPC com `user_email` |
| 1 migration SQL | Reescrever `claim_guest_reservations` (email only) |

### Escopo negativo
Sem alterações em: trigger `trg_set_reservation_status`, `large_group_threshold`, fluxo de confirmação do admin, reservas históricas, `create_reservation_safe`, `src/lib/email.ts` (já suporta tipo `pending`).

