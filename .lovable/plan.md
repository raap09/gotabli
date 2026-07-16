## Contexto

No **Painel Operacional > Visão semanal**, o `EditReservationDialog` só permite alterar data, horário, pessoas e observações. Faltam: seleção manual de mesa/ambiente e cancelamento — com tratamento correto de garantia, disponibilidade e capacidade da própria reserva.

## 1. Estender formulário e resets

Em `src/components/EditReservationDialog.tsx`, adicionar ao `form`:
- `table_id: reservation.table_id ?? ""`
- `preferred_environment_id: reservation.preferred_environment_id ?? ""`

O `useEffect` de reset precisa observar `reservation.id` (já observa) e reinicializar esses dois campos.

**Importante**: `useAvailability` já é reativo à `date`. Quando o usuário mudar a data, os selects derivados devem recomputar automaticamente. Regra visual:
- Se `form.date === reservation.date && form.time_slot === reservation.time_slot` → adicionar a mesa/ambiente atual à lista com sufixo "(atual)".
- Caso contrário → **não** injetar a atual; usar somente `getAvailableTablesForSlot(form.time_slot, form.preferred_environment_id)` / `getAvailableEnvironmentsForSlot(form.time_slot)`. Se a mesa/ambiente original não aparecerem, o campo fica vazio e força escolha explícita.

Também limpar `table_id` sempre que `date`, `time_slot`, `people_count` ou `preferred_environment_id` mudarem, para não persistir uma escolha inválida.

## 2. Seletores por modo

- **tables**: `<Select>` "Ambiente" (opcional, quando `hasEnvironments`) + `<Select>` "Mesa" listando as mesas disponíveis para o slot filtradas pelo ambiente. Cada item exibe `Mesa X — cap. N`. Marcar itens com `capacity < form.people_count` como **desabilitados** com sufixo "(cabe N pessoas)".
- **environments**: `<Select>` "Ambiente" usando `getAvailableEnvironmentsForSlot`. Exibir capacidade restante ao lado.
- **establishment**: nenhum seletor extra.

`sm:max-w-md` → `sm:max-w-lg`.

## 3. Validação no submit — evitar overbooking e falso "cheio"

Antes do update:

**a) Self-occupancy** — a occupancy vinda de `get_slot_occupancy` inclui a própria reserva. Compensar no cliente:
- `mode === 'establishment'`: se `form.date === reservation.date && form.time_slot === reservation.time_slot`, somar `reservation.people_count` ao `remaining` antes de comparar com `form.people_count`. Já parcialmente feito; padronizar como helper `adjustedRemaining(slot)`.
- `mode === 'environments'`: mesma regra, comparando também `form.preferred_environment_id === reservation.preferred_environment_id`.
- `mode === 'tables'`: ao validar a mesa manualmente escolhida, considerar que a mesa original está livre se `form.date === reservation.date && form.time_slot === reservation.time_slot && form.table_id === reservation.table_id`.

**b) Conflito real quando data/slot/mesa mudam juntos**: quando o usuário escolheu manualmente uma `table_id` E (data OU slot mudaram), fazer uma consulta pontual:

```ts
supabase.from('reservations').select('id')
  .eq('restaurant_id', restaurant.id)
  .eq('date', form.date)
  .eq('table_id', form.table_id)
  .in('status', ['pending','confirmed','checked_in'])
  .neq('id', reservation.id)
```

E filtrar overlap por `time_slot` + `table_duration_minutes` no cliente. Se houver conflito → toast "Mesa já ocupada neste horário" e abortar.

**c) Capacidade da mesa vs grupo**: se `form.table_id` aponta para uma mesa com `capacity < form.people_count`, exigir confirmação (`window.confirm`) — não bloquear (admin pode saber que cabe), mas alertar explicitamente.

**d) Auto-assign apenas se admin não escolheu**: `findBestTable` só é chamado quando `form.table_id === ""` E (data/slot/pessoas mudaram).

## 4. Cancelamento com liberação de garantia (Stripe void)

Botão destrutivo no rodapé, à esquerda:

```text
[Cancelar reserva]        [Fechar] [Salvar Alterações]
```

Ocultar quando `reservation.status ∈ {'canceled','no_show'}`.

**Detecção de garantia**: ao abrir o diálogo, buscar `guarantee_transactions` mais recente da reserva:

```ts
supabase.from('guarantee_transactions')
  .select('id, stripe_payment_intent_id, status')
  .eq('reservation_id', reservation.id)
  .order('created_at', { ascending: false })
  .limit(1)
```

Considerar hold **ativo** quando `status ∈ {'requires_capture','authorized','hold_active'}` (adaptar aos valores reais da tabela; será checado com `supabase--read_query` no build).

**Fluxo do botão**:
1. `AlertDialog` — mensagem contextual:
   - Sem hold: "Cancelar esta reserva? Esta ação não pode ser desfeita."
   - Com hold: "Cancelar reserva e liberar a pré-autorização de R$ X do cartão do cliente?"
2. Se houver hold ativo → chamar edge function `manage-guarantee` com `action: 'void'` (ou o action equivalente já existente). **Não** duplicar lógica Stripe no cliente. A edge function é responsável por:
   - Chamar `stripe.paymentIntents.cancel(pi_...)` (void do hold não capturado).
   - Atualizar `guarantee_transactions.status = 'canceled'`.
   - Retornar sucesso/erro.
   Se a função retornar erro → abortar cancelamento, mostrar toast "Não foi possível liberar a garantia — tente novamente ou vá para Taxa Garantida" e **não** marcar `canceled` na reserva.
3. Se sem hold ou void bem-sucedido → `update reservations set status='canceled', canceled_at=now() where id=...`.
4. Inserir em `reservation_audit_logs` com `action: 'cancel'` e `changes: { guarantee_released: boolean }`.
5. `sendReservationEmail('cancellation', reservation.id)`.
6. `onOpenChange(false)` + `onUpdated()`.

**Verificar no build (antes de codar)**:
- Estrutura de `manage-guarantee`: existe action de void/release? Se não, estender a edge function adicionando `action: 'void'` que chama `paymentIntents.cancel` e atualiza a transaction. **Não** criar função nova.
- Valores válidos de `guarantee_transactions.status` para saber quando o hold ainda pode ser voidado.

## 5. Fora de escopo

- Não mexer no `AdminDashboard.tsx` nem no `ReservationAgenda.tsx` — o mesmo diálogo serve dia e semana.
- Sem alterações em RLS/RPCs além do que já for necessário em `manage-guarantee`.
- Sem mudança de tokens/design system.

## 6. Verificação

- `tsgo` type-check.
- Cenários manuais no preview:
  1. Modo tables: editar 4→5 pessoas mantendo mesa/slot → **não** deve dar "capacidade insuficiente" (self-occupancy ok).
  2. Modo tables: mudar data/slot + escolher mesa manual já ocupada → toast de conflito, sem gravar.
  3. Modo environments: trocar de ambiente → capacidade validada no destino.
  4. Cancelar reserva **sem** garantia → status='canceled', email enviado.
  5. Cancelar reserva **com** hold ativo → chamada a `manage-guarantee` (void), hold liberado, então canceled.
  6. Simular falha de void → reserva permanece confirmada, toast de erro.
