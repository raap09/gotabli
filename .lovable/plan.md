# Diagnóstico — Reserva exclusiva de ambiente (buyout) com mínimo de pessoas

Investigação apenas. Nenhuma alteração de código ou migration foi feita.

## 1. Estrutura de dados de ambientes

Tabela dedicada `public.environments` (não é JSON em `establishment_config`). Campos existentes hoje:
`id`, `restaurant_id`, `name`, `description`, `is_active`, `max_capacity` (integer, adicionado em `supabase/migrations/20260210122111_*.sql`), `created_at`.

Não existe hoje: mínimo de pessoas, flag de exclusividade/buyout, mensagem por ambiente.

Gravação do vínculo na reserva: coluna `reservations.preferred_environment_id`, escrita exclusivamente dentro de `create_reservation_safe` (INSERT final, com `_preferred_env_id` já resolvido — informado pelo cliente ou auto-atribuído).

O que mudaria: três colunas novas em `environments` (ex.: `min_people`, `is_exclusive`, `booking_message`), mais tipos regenerados.

## 2. Cálculo de disponibilidade no modo environments

Dois cálculos paralelos e independentes:

a) Servidor — `public.get_slot_occupancy(_restaurant_id, _date)`: retorna todas as reservas ativas (`pending`, `confirmed`, `checked_in`) do dia com `slot_start_minutes`/`slot_end_minutes` derivados de `table_duration_minutes`, `people_count`, `preferred_environment_id`, `table_id`.

b) Cliente — `src/hooks/useAvailability.ts`, `getAvailableEnvironmentsForSlot` e `getRemainingCapacity`:

```ts
const occupied = overlapping
  .filter((r) => r.preferred_environment_id === env.id)
  .reduce((sum, r) => sum + r.people_count, 0);
return occupied + peopleCount <= cap;
```

Ou seja: soma de pessoas das reservas sobrepostas naquele ambiente vs `max_capacity`. `cap == null` significa ilimitado.

Chamadores desse hook/RPC:
- Público: `src/pages/RestaurantDetail.tsx` (e `RestaurantPublic.tsx`).
- Operacional: `src/components/ManualReservationForm.tsx`, `src/components/EditReservationDialog.tsx`, `src/components/ReservationAgenda.tsx`, `src/pages/AdminDashboard.tsx`.
- Analytics: `src/hooks/useOccupancyAnalytics.ts` (linha ~148 usa `env.max_capacity` para taxa de ocupação).
- Fila de espera: `suggest_waitlist_match_by_environment` (migration `20260501185213_*.sql`) usa `max_capacity` e `people_count` para pontuar.

O que mudaria: ambiente exclusivo deixa de ser "soma até a capacidade" e passa a ser binário (livre/ocupado) por slot, e some da lista quando `peopleCount < min_people`. Todos os chamadores acima herdariam a regra pelo hook, exceto o matching de fila de espera, que é SQL separado.

## 3. `create_reservation_safe`

Assinatura atual:
`create_reservation_safe(_restaurant_id uuid, _date date, _time_slot text, _people_count integer, _guest_name text, _guest_phone text, _guest_email text, _notes text, _preferred_env_id uuid, _table_id uuid, _user_id uuid, _source text) RETURNS jsonb, SECURITY DEFINER`.

Serialização de concorrência: um único lock por restaurante no início —

```sql
SELECT table_duration_minutes INTO _duration
FROM restaurants WHERE id = _restaurant_id FOR UPDATE;
```

Validações atuais:
- Restaurante inexistente → `CONFIG_ERROR`.
- Modo lido de `establishment_config.config->>'operating_mode'` (fallback `establishment`).
- `establishment`: `max_capacity_per_slot` nulo → `CONFIG_ERROR`; soma sobreposta + pessoas > cap → `NO_AVAILABILITY`.
- `environments` com ambiente informado: compara soma sobreposta do ambiente contra `max_capacity` → `NO_AVAILABILITY` ("O ambiente está lotado neste horário").
- `environments` sem ambiente: auto-atribuição pelo menor ambiente ativo com folga (`ORDER BY e.max_capacity ASC LIMIT 1`).
- `tables`: escolhe menor mesa livre com `capacity >= _people_count`.
- Status final não é decidido aqui — vem do trigger `set_reservation_status_on_insert`.

Ponto de entrada natural para novas regras: dentro do bloco `ELSIF _mode = 'environments'`, imediatamente antes/junto da checagem de capacidade — piso (`_people_count < min_people` → erro dedicado) e exclusividade (`EXISTS` de qualquer reserva sobreposta no ambiente → bloqueado, independentemente da soma). A auto-atribuição precisaria excluir ambientes exclusivos ou tratá-los como all-or-nothing.

## 4. Fluxo público de reserva

`src/pages/RestaurantDetail.tsx`:
- Seleção de ambiente: bloco "3. Environment" (~linha 374), `Select` com `environments.map(...)` mostrando apenas `env.name`; obrigatório no modo `environments`.
- Validação de pessoas (~linhas 295-360): máximo derivado de `max_people_per_reservation` do restaurante combinado com o maior `max_capacity` entre ambientes; botões 1-10 e input livre acima disso. Não existe mínimo em lugar nenhum.
- A lista de horários usa `getRemainingCapacity(s, environmentId)` para exibir "(N vagas)".

O que mudaria: exibir a mensagem customizada logo abaixo do `Select` de ambiente, recalcular o mínimo/máximo de pessoas quando o ambiente escolhido for exclusivo, e trocar "(N vagas)" por indicação de disponibilidade integral nesses casos.

## 5. Configuração de ambiente (admin)

`src/pages/RestaurantSettings.tsx`, seção `Section value="environments"` (~linhas 974-1058):
- Listagem com `Switch` de ativo, nome, descrição e input inline de `max_capacity` (`handleUpdateEnvCapacity`, salva a cada `onChange`).
- Criação por `handleAddEnvironment` (~linha 568): insert direto em `environments` com `name`, `description`, `max_capacity`; capacidade > 0 obrigatória.

O que mudaria: a linha do ambiente hoje é compacta demais para 3 campos novos — precisaria virar um item expansível ou um dialog de edição; persistência continua por update direto na tabela.

Onboarding IA: sim, toca. `supabase/functions/onboarding-chat/tools_v2.ts` — a tool `set_operating_mode` recebe `environments: [{ name, max_capacity, is_active }]` (etapa Capacidade) e `set_reservation_policy` trata `environment_required`. Campos novos exigiriam ampliar esse schema, os validadores e o prompt, ou ficariam fora do onboarding por padrão.

## Riscos e pontos de atenção

- Regra duplicada em dois lugares (hook TS e `create_reservation_safe`): divergência gera slot exibido como livre e recusado no envio. É o risco maior.
- O lock atual é `FOR UPDATE` na linha do restaurante, então a exclusividade fica serializada corretamente desde que a checagem permaneça dentro da função — qualquer validação feita apenas no cliente é vulnerável a corrida.
- `EditReservationDialog` implementa compensação de "auto-ocupação" (ignora a própria reserva ao recalcular). Exclusividade e mínimo precisariam da mesma compensação, ou editar uma reserva de buyout passaria a acusar conflito consigo mesma.
- Reservas `pending` contam como ocupação; num ambiente exclusivo, uma pendência não confirmada bloqueia o ambiente inteiro pelo slot — pode ser desejado, mas é uma mudança de impacto comercial relevante.
- Sobreposição é por janela de `table_duration_minutes`; num buyout o período real costuma ser maior que a duração padrão da mesa.
- Fila de espera (`suggest_waitlist_match_by_environment`) e `useOccupancyAnalytics` calculam capacidade por conta própria e ficariam inconsistentes se não forem atualizados junto.
- Grupos grandes já forçam status `pending` pelo `large_group_threshold`; um buyout de 20+ pessoas cairá nessa regra — vale decidir se é o comportamento esperado.
- `max_capacity = 1` é usado como valor sentinela de "não configurado" na UI; um mínimo de pessoas precisa evitar colidir com essa convenção.