## Plano: Aba "Reservas", seletor dinamico de pessoas e fix de capacidade

### Visao geral

Tres mudancas: (1) nova aba "Reservas" nas configuracoes com campos reorganizados + novo campo `large_group_threshold`, (2) seletor de pessoas dinamico na pagina publica, (3) garantir que `preferred_environment_id` seja persistido.

---

### 1. Migration: adicionar `large_group_threshold` na tabela `restaurants`

Todos os campos de reserva (`auto_confirm_reservations`, `max_people_per_reservation`, `no_show_tolerance_minutes`, etc.) vivem na tabela `restaurants`, nao em `establishment_config`. Para manter consistencia, o campo sera adicionado em `restaurants`.

```sql
ALTER TABLE public.restaurants
  ADD COLUMN large_group_threshold integer DEFAULT NULL;
```

Nao sera necessario `cancellation_deadline_hours` porque ja existe `cancellation_hours` na tabela `restaurants` com exatamente essa funcao.

---

### 2. RestaurantSettings.tsx — Nova aba "Reservas"

**Adicionar** `<TabsTrigger value="reservations">Reservas</TabsTrigger>` na lista de abas.

**Mover para a aba "Reservas"** (removendo dos locais atuais na aba "Geral"):

- `auto_confirm_reservations` (toggle)
- `table_duration_minutes` (duracao da reserva)
- `cancellation_hours` (prazo de cancelamento)
- `no_show_tolerance_minutes` (tolerancia no-show)
- `max_people_per_reservation` (maximo de pessoas)
- `max_capacity_per_slot` (capacidade global por horario)

**Adicionar novo campo:**

- `large_group_threshold` — input numerico com label "Grupos acima de X pessoas exigem aprovacao manual" e helper text conforme especificado.

**Atualizar** o estado `form` para incluir `large_group_threshold`, o `fetchData` para ler do banco, e o `handleSaveSettings` para persistir.

**Manter na aba "Geral"**: nome, slug, descricao, endereco, telefone, fotos, waitlist toggle/prioridade.

---

### 3. RestaurantPublic.tsx — Seletor de pessoas dinamico

**Substituir** o array hardcoded `[1,2,3,...,20]` por logica dinamica:

- Calcular `maxPeople` baseado no modo operacional:
  - `environments`: maior `max_capacity` entre ambientes ativos
  - `tables`: maior `capacity` entre mesas
  - `establishment`: `max_capacity_per_slot` ou 50
- Se `max_people_per_reservation` existe, usar `Math.min(maxByConfig, maxByCapacity)`
- Renderizar botoes de 1 a `min(10, maxPeople)` em grade
- Se `maxPeople > 10`: adicionar botao "Grupo maior" que ao clicar mostra input numerico com min=11, max=maxPeople
- Se `maxPeople <= 10`: nao mostrar "Grupo maior"

**Logica de large_group_threshold na criacao da reserva:**

## Lógica de large_group_threshold — BACKEND ONLY

A regra de status da reserva DEVE ser aplicada exclusivamente no servidor.

NÃO implementar essa lógica em RestaurantPublic.tsx ou em qualquer arquivo do frontend.

### Por quê

O objeto `restaurant` lido no frontend pode ser manipulado via browser. Se a regra de status ficar no cliente, um usuário pode forçar uma reserva grande com status `confirmed` modificando o payload antes do envio.

### Onde implementar

Na edge function ou função de backend responsável pelo INSERT de reservas (ex: `create-reservation` ou equivalente), aplicar a seguinte lógica ANTES de persistir:

```typescript

const { large_group_threshold, auto_confirm_reservations } = restaurantConfig

let status: string

if (large_group_threshold !== null && party_size > large_group_threshold) {

  status = 'pending'

} else if (auto_confirm_reservations === true) {

  status = 'confirmed'

} else {

  status = 'pending'

}

```

### O que o frontend faz

RestaurantPublic.tsx apenas envia `party_size` normalmente no payload da reserva, sem calcular ou definir `status`. O frontend não lê nem usa `large_group_threshold` para nenhuma lógica de negócio — apenas o backend decide o status final.

### Critério de aceitação

- Reserva com `party_size > large_group_threshold` cria com `status = 'pending'` mesmo quando `auto_confirm_reservations = true`

- Não existe nenhuma referência a `large_group_threshold` em arquivos dentro de `src/` exceto para exibição do campo na aba Configurações > Reservas

&nbsp;

---

### 4. Fix: preferred_environment_id

O codigo atual (linha 420) ja faz `preferred_environment_id: environmentId || null`. O `environmentId` vem do state. Verificar que:

- O state `environmentId` e preenchido quando o usuario seleciona um ambiente
- No fluxo guest (anon), o campo e incluido no insert

Apos o fix, executar query de validacao:

```sql
SELECT COUNT(*) FROM reservations
WHERE status IN ('confirmed','checked_in')
  AND preferred_environment_id IS NULL
  AND restaurant_id IN (
    SELECT id FROM restaurants WHERE id IN (
      SELECT restaurant_id FROM environments WHERE is_active = true
    )
  );
```

---

### Arquivos editados


| Arquivo                            | Mudanca                                                              |
| ---------------------------------- | -------------------------------------------------------------------- |
| `restaurants` table                | Migration: add `large_group_threshold`                               |
| `src/pages/RestaurantSettings.tsx` | Nova aba "Reservas", mover campos, adicionar `large_group_threshold` |
| `src/pages/RestaurantPublic.tsx`   | Seletor dinamico de pessoas + logica large_group_threshold           |


### Sem alteracoes

- Templates de email/WhatsApp
- Logica de garantia (Stripe)
- `claim_guest_reservations`
- Nenhuma nova tabela