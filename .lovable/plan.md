

## Plano: Validação de Disponibilidade e Prevenção de Overbooking (v4)

### Pre-flight confirmado

- `reservation_source` enum: `online` e `manual` existem
- 1 ambiente com `max_capacity` NULL/<=0 (receberá sentinela = 1)
- 0 mesas com `capacity <= 0`
- Campo de duração: `restaurants.table_duration_minutes` (NOT NULL, default 120)
- 6 paths de insert direto confirmados: RestaurantPublic (3), RestaurantDetail (2), ManualReservationForm (1)

---

### 1. Migration 1 — Constraints de integridade

Aplicar exatamente o SQL do prompt: UPDATE sentinela, ALTER NOT NULL + DEFAULT, ADD CONSTRAINT em `environments`, `tables` e `restaurants`.

### 2. Migration 2 — Trigger `sync_restaurant_capacity`

Criar função `sync_restaurant_capacity()` com loop por `restaurant_id` (sem NEW/OLD) e triggers FOR EACH STATEMENT em `environments` e `tables`. Exatamente conforme o SQL do prompt.

### 3. Migration 3 — Função `create_reservation_safe`

Criar a função Postgres SECURITY DEFINER conforme o SQL do prompt. Usa `table_duration_minutes`, `_new_status text` separado de `_mode`, lógica de overlap, auto-assign de ambiente (best fit) e mesa, e retorna `{id, status, environment_id, table_id}`.

### 4. Frontend — Substituir 6 inserts por RPC

**RestaurantPublic.tsx** (linhas ~430-468): Substituir os 3 paths (auth, guest+guarantee, guest) por `supabase.rpc('create_reservation_safe', {...})`. O RPC retorna `id` e `status` — usar `result.id` para guarantee flow e email. Tratar `NO_AVAILABILITY` e `CONFIG_ERROR`. No guest+guarantee path, não precisa mais do workaround de lookup pois o RPC retorna o ID diretamente via SECURITY DEFINER.

**RestaurantDetail.tsx** (linhas ~177-192): Substituir os 2 paths (auth, guest) pelo mesmo padrão RPC.

**ManualReservationForm.tsx** (linhas ~163-178): Substituir insert por RPC com `_source: 'manual'`. O admin também passa pela validação atômica.

### 5. Validações em RestaurantSettings.tsx

- **handleAddEnvironment** (~391): Bloquear se `max_capacity` nulo ou <= 0
- **handleUpdateEnvCapacity** (~408): Bloquear se valor <= 0
- **handleDeleteEnvironment** (~424): Query reservas futuras antes de deletar, bloquear se > 0
- **handleAddTable** (~367): Validar `capacity > 0` antes do insert
- **handleSaveSettings**: Validar redução de `max_capacity_per_slot` contra pico futuro
- **Input `max_capacity_per_slot`**: disabled quando modo != establishment, com texto explicativo
- **Alerta sentinela**: Inline warning para ambientes com `max_capacity === 1`
- **Soma mesas > ambiente**: Bloquear save com mensagem; aviso inline se soma < capacidade

### 6. Aviso de ambiente único

Banner amarelo na aba Ambientes quando `environments.length === 1` e modo `environments`.

### 7. Badge de modo ativo — AdminDashboard.tsx

Badge no cabeçalho: `Controle: [Global|Ambientes|Mesas] · X/Y pessoas agora`. Query ao banco para ocupação do slot atual. Requer carregar `establishment_config` para ler o modo.

---

### Arquivos editados

| Arquivo | Mudança |
|---|---|
| 3 migrations SQL | Constraints, trigger sync, função `create_reservation_safe` |
| `src/pages/RestaurantPublic.tsx` | 3 inserts → RPC |
| `src/pages/RestaurantDetail.tsx` | 2 inserts → RPC |
| `src/components/ManualReservationForm.tsx` | 1 insert → RPC |
| `src/pages/RestaurantSettings.tsx` | Validações, readonly capacity, alerta sentinela, aviso ambiente único |
| `src/pages/AdminDashboard.tsx` | Badge modo ativo + ocupação |

### Escopo negativo confirmado

Sem alterações em: useAvailability.ts (além do necessário), onboarding, waitlist, simulador, métricas de overbooking.

