## Bloqueio por ambiente — plano consolidado

Adiciona ao `blocked_slots` a possibilidade de restringir um bloqueio a um ambiente específico, mantendo o comportamento atual (bloqueio global) como default.

### 1. Schema — migration

```sql
ALTER TABLE public.blocked_slots
  ADD COLUMN environment_id uuid NULL
  REFERENCES public.environments(id) ON DELETE SET NULL;

CREATE INDEX idx_blocked_slots_restaurant_date_env
  ON public.blocked_slots (restaurant_id, date, environment_id);
```

- `environment_id IS NULL` = bloqueio global (restaurante inteiro), idêntico ao comportamento atual.
- `environment_id` preenchido = bloqueio limitado a esse ambiente.
- `ON DELETE SET NULL`: se o ambiente for excluído, o bloqueio "promove" para global em vez de quebrar — preferível a `CASCADE` para não deletar bloqueios silenciosamente, e mais seguro que `RESTRICT` (que travaria a exclusão do ambiente).
- RLS atual de `blocked_slots` permanece (já cobre via `is_admin_of_restaurant`).

### 2. `src/hooks/useAvailability.ts`

Separar bloqueios em globais vs por ambiente:

- `globalBlocks` = blocos com `environment_id === null` → afetam todo o restaurante (lógica atual de `isSlotBlocked`).
- `envBlocksById` = `Map<envId, Block[]>` → consultados por ambiente.

Mudanças por modo:

- **`establishment`**: ignora bloqueios de ambiente (não há separação por env). Só `globalBlocks` afetam. Comportamento idêntico ao atual.
- **`environments`**: 
  - `getAvailableEnvironmentsForSlot(slot)` filtra ambientes bloqueados naquele slot.
  - `availableSlots`: slot só é válido se ao menos 1 ambiente não-bloqueado tem capacidade.
- **`tables`**: 
  - `getAvailableTablesForSlot(slot, envId?)` descarta mesas cujo `environment_id` esteja bloqueado naquele slot.
  - **Mesas com `environment_id IS NULL`** (não atribuídas a ambiente nenhum) **nunca são afetadas por bloqueios de ambiente** — só por bloqueios globais. Isso preserva o caso de mesas "soltas" como balcão/avulsas.
  - `getAvailableEnvironmentsForSlot` (no modo tables) continua via "tem ao menos uma mesa livre nesse env".

### 3. UI — `src/pages/RestaurantSettings.tsx` (aba Bloqueios)

Formulário de criação ganha `<Select>` opcional **"Ambiente"**:
- Opções: `"Todo o restaurante"` (default, valor `null`) + lista de `environments` ativos.
- Visível somente quando `operatingMode` é `"environments"` ou `"tables"` **e** existem ambientes cadastrados. Senão, escondido e força `null`.

Lista de bloqueios mostra coluna/badge:
- `"Restaurante inteiro"` quando `environment_id === null`.
- Nome do ambiente quando preenchido.

`handleAddBlock` envia `environment_id: form.environment_id || null`.

### 4. Verificações

- `src/pages/RestaurantPublic.tsx` usa `useAvailability` — confirmado. Mudanças se propagam ao fluxo público sem alteração extra.
- `EditReservationDialog`, `ManualReservationForm`, `RestaurantDetail` também consomem o hook e herdam o novo comportamento.

### Decisão arquitetural — race condition intencional

A validação de bloqueio permanece **client-side** via `useAvailability` (camada de UX). A função `create_reservation_safe` **não é alterada** para checar `blocked_slots`.

Trade-off aceito:
- Em corrida (admin cria bloqueio enquanto guest está finalizando reserva no mesmo slot/env), a reserva pode ser criada apesar do bloqueio.
- Frequência esperada: muito baixa.
- Custo de mitigar: adicionar lógica de bloqueio dentro do RPC (mais SQL, mais testes, mais superfície de erro) e perde-se a separação atual entre "regras de capacidade" (RPC) e "regras de disponibilidade visível" (hook).
- Resolução: admin vê e cancela manualmente via agenda. Aceitável dado o volume.

Caso essa premissa mude, a validação no `create_reservation_safe` é um follow-up isolado.

### Fora de escopo

- Bloqueios recorrentes (semanais).
- Validação server-side em `create_reservation_safe`.
- Bloqueio por mesa individual.

### Critérios de aceitação

- Migration aplicada com FK `ON DELETE SET NULL` e índice composto.
- Admin pode criar bloqueio "Todo o restaurante" (comportamento atual preservado) ou de ambiente específico.
- Modo `environments`: ambiente bloqueado some das opções; outros ambientes continuam reserváveis no mesmo slot.
- Modo `tables`: mesas dentro do ambiente bloqueado somem; mesas com `environment_id IS NULL` continuam disponíveis; mesas em outros ambientes não são afetadas.
- Modo `establishment`: bloqueios com `environment_id` setado são ignorados (não há env nessa modalidade).
- Excluir um ambiente que tem bloqueio associado não falha — o bloqueio vira global (`environment_id` → NULL).
