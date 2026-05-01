
## Sugestão Inteligente da Fila para modo Environments

Adiciona um fluxo paralelo de sugestão para restaurantes que operam por ambientes (como Hocus Pocus), sem tocar no fluxo existente de mesas. Destrava o scoring inteligente e o registro em `waitlist_match_logs` para esses estabelecimentos.

### 1. Migração SQL

Pré-checagem (rodar antes da migração; se retornar > 0, limpar antes):
```sql
SELECT COUNT(*) FROM waitlist_match_logs WHERE table_id IS NULL;
```

Migration única em `waitlist_match_logs`:
- `ALTER COLUMN table_id DROP NOT NULL`
- `ADD COLUMN environment_id uuid NULL` com FK para `environments(id) ON DELETE CASCADE`
- `ADD COLUMN algorithm_used text NULL`
- `ADD CONSTRAINT chk_match_target CHECK (table_id IS NOT NULL OR environment_id IS NOT NULL)`
- Índice em `environment_id`

RLS atual (`is_admin_of_restaurant(restaurant_id)`) já cobre as novas colunas. Sem alterações em `waitlist_entries`.

### 2. Nova RPC `suggest_waitlist_match_by_environment`

`STABLE SECURITY DEFINER` com `search_path = public`, espelhando o padrão da existente.

**Assinatura:**
```
suggest_waitlist_match_by_environment(_environment_id uuid, _limit int default 5)
RETURNS (waitlist_entry_id, guest_name, people_count, wait_minutes,
         score numeric, match_reason text, prefers_this_environment bool)
```

**Derivação segura de escopo:** o `restaurant_id` é obtido via JOIN em `environments WHERE id = _environment_id` — nunca recebido como parâmetro. Garante que candidatos de outros restaurantes jamais apareçam.

**Elegibilidade:**
- `status = 'waiting'`
- mesmo `restaurant_id` (derivado do ambiente)
- `people_count <= environments.max_capacity`

**Capacidade comprometida:** soma de `people_count` das entradas `status='waiting'` com `preferred_environment_id = _environment_id`. Usada para priorizar grupos que melhor preenchem o espaço restante sem estourar.

**Pesos por `waitlist_priority_mode` do restaurante:**

| Critério | fifo | balanced | max_occupancy |
|---|---|---|---|
| Preferência declarada pelo ambiente | tiebreaker secundário | bônus alto (+500) | bônus alto (+500) |
| Fit de capacidade | ignorado | peso médio | peso dominante |
| Tempo de espera | ordenação primária | peso médio | peso baixo |

`match_reason` em PT-BR: "Pediu este ambiente", "Encaixe ideal de capacidade", "Espera mais longa".

### 3. `src/hooks/useWaitlist.ts`

Adicionar ao hook existente:

- **`getSuggestionsByEnvironment(environmentId)`**: chama a nova RPC e retorna candidatos ranqueados.
- **`logEnvironmentMatch({ entryId, environmentId, score, rank, reason, wasAccepted })`**: insere em `waitlist_match_logs` com:
  - `waitlist_entry_id = entryId`
  - `environment_id = environmentId`
  - `table_id = null`
  - `algorithm_used` = `waitlist_priority_mode` do restaurante (mesma fonte que alimenta o seletor de modo já exibido na página)
  - `was_accepted = wasAccepted`
  - `score`, `rank`, `reason` correspondentes
- **`callEntry(entryId, tableId?: string)`**: tornar `tableId` opcional se ainda não for, permitindo chamadas sem mesa atribuída.

### 4. `src/pages/WaitlistPage.tsx`

**Estado:** desdobrar em dois para evitar conflito entre fluxos:
```ts
const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
const [selectedEnvironmentId, setSelectedEnvironmentId] = useState<string | null>(null);
```

**Bloco novo** logo abaixo de `{hasTables && waitingCount > 0 && (...)}`:
- Renderiza apenas quando `hasEnvironments && !hasTables && waitingCount > 0`
- Card "Sugerir da Fila por Ambiente" com `<Sparkles />`, mesmo padrão visual do card de mesas
- Grid de botões — um por ambiente ativo — mostrando nome e capacidade (`{env.name} · até {env.max_capacity}p`)
- Ao clicar: seta `selectedEnvironmentId`, busca via `getSuggestionsByEnvironment` e abre o `Dialog`

**Dialog reaproveitado** com bifurcação por estado: quando `selectedTableId === null` e `selectedEnvironmentId !== null`, opera no modo environment. Para cada candidato:
- Nome, tamanho do grupo, tempo de espera
- Badge "Pediu este ambiente" quando `prefers_this_environment === true`
- `match_reason`

**Ações por candidato:**
- **Chamar:** `callEntry(entryId)` sem `tableId` → `logEnvironmentMatch({ wasAccepted: true })` → remove da lista local
- **Ignorar:** `logEnvironmentMatch({ wasAccepted: false })` → remove da lista local

Ignorados persistem só na sessão atual (limitação aceita: recarregar a página os traz de volta).

Estado vazio ao esvaziar a lista: "Nenhum candidato disponível para este ambiente."

### 5. Restrições respeitadas

- `suggest_waitlist_match`, `waitlist_entries` e o bloco `{hasTables && ...}` permanecem intocados
- Bloco novo aparece exclusivamente quando `hasEnvironments && !hasTables` — restaurantes mistos seguem no fluxo de mesas
- Reutiliza `Card`, `Button`, `Badge`, `Dialog` existentes — sem novas variantes
- `WaitlistMetrics` não precisa de alteração: logs com `environment_id` passam a contar naturalmente, destravando o "0%" do Hocus Pocus

### Arquivos afetados

- Migration SQL (`waitlist_match_logs` + nova função RPC)
- `src/hooks/useWaitlist.ts`
- `src/pages/WaitlistPage.tsx`
