

## Plano: Corrigir exibição de vagas remanescentes na reserva pública

### Diagnóstico confirmado

O `useAvailability.ts` (linha 57-60) faz `supabase.from("reservations").select("*")` — visitantes públicos recebem 0 linhas por RLS, resultando em capacidade total exibida incorretamente.

### Mudanças

**1. Migration — Função `get_slot_occupancy`**

Criar a função Postgres `SECURITY DEFINER` conforme o SQL do prompt. Retorna `time_slot`, `slot_start_minutes`, `slot_end_minutes`, `people_count`, `preferred_environment_id`, `table_id` — sem PII. `VOLATILE` para dados frescos.

**2. Refatorar `src/hooks/useAvailability.ts`**

- Substituir `useState<Tables<"reservations">[]>` por tipo `SlotOccupancy[]` (sem PII)
- Substituir a query `supabase.from("reservations").select(...)` por `supabase.rpc('get_slot_occupancy', { _restaurant_id, _date })`
- Adicionar função `getOverlappingOccupancy(occupancy, slotTime, duration)` que filtra por overlap bidirecional (`slot_start_minutes < slotEnd && slot_end_minutes > slotStart`)
- Atualizar `getAvailableTablesForSlot`: usar overlap em vez de `reservationOverlaps`
- Atualizar `getAvailableEnvironmentsForSlot`: usar overlap
- Atualizar `getRemainingCapacity`: usar overlap
- Atualizar `availableSlots`: usar overlap
- Remover `reservationOverlaps` callback (substituído pela nova função)

### Arquivos editados

| Arquivo | Mudança |
|---|---|
| 1 migration SQL | Função `get_slot_occupancy` VOLATILE SECURITY DEFINER |
| `src/hooks/useAvailability.ts` | Query reservations → RPC, overlap bidirecional |

### Escopo negativo

Sem alterações em: `create_reservation_safe`, `RestaurantPublic.tsx`, `RestaurantDetail.tsx`, `ManualReservationForm.tsx`, políticas RLS de `reservations`.

