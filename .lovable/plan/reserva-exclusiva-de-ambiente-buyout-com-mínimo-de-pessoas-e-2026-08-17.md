# Reserva exclusiva de ambiente (buyout) com mínimo de pessoas e mensagem customizada

Novos parâmetros por ambiente no modo "controle por ambientes", disponíveis para qualquer restaurante. A regra de verdade fica no servidor; a interface apenas reflete.

## O que o restaurante ganha

Ao editar um ambiente (ex.: segundo andar, salão privativo), o dono passa a poder definir:

- **Mínimo de pessoas** — grupos menores não conseguem reservar aquele ambiente.
- **Reserva exclusiva** — o ambiente vai inteiro para um único grupo; nenhuma outra reserva entra no período.
- **Bloquear turno inteiro** — quando ligado, o buyout ocupa todo o período de funcionamento daquele turno.
- **Duração do bloqueio (minutos)** — usado quando "turno inteiro" está desligado; se ficar vazio, usa a duração padrão de mesa do restaurante.
- **Mensagem ao cliente** — texto exibido no site público quando o ambiente é selecionado.

## Banco de dados (uma migration, precisa de aprovação)

Novas colunas em `environments`: `min_people` (nulo = sem mínimo), `is_exclusive` (padrão falso), `exclusive_blocks_full_shift` (padrão falso), `exclusive_block_duration_minutes` (nulo), `booking_message` (nulo). Tipos TypeScript regenerados depois.

`create_reservation_safe` — dentro do bloco `environments`, com ambiente informado, antes da checagem de capacidade:

- Lê os campos novos no mesmo `SELECT` do `max_capacity`.
- Piso: `_people_count < min_people` → retorna `BELOW_MINIMUM` com "Este ambiente exige no mínimo X pessoas."
- Exclusivo: substitui a soma-vs-capacidade por checagem binária — qualquer reserva ativa (`pending`, `confirmed`, `checked_in`) sobreposta na janela → `NO_AVAILABILITY` com "Este ambiente já está reservado neste horário."
- Janela de bloqueio, nesta ordem: turno inteiro (derivado de `restaurants.operating_days`, escolhendo o período que contém o horário, com suporte a turno duplo e virada de meia-noite; sem período identificável, dia inteiro) → `exclusive_block_duration_minutes` → `table_duration_minutes`. A mesma janela vale para detectar colisão e para bloquear reservas futuras.

### Fonte dos horários — confirmada

A fonte canônica é `restaurants.operating_days`, e não `establishment_config`. Verificado:

- Todo o app lê `restaurants.operating_days` (`RestaurantDetail`, `RestaurantPublic`, `ManualReservationForm`, `EditReservationDialog`, `ExperiencesAdmin`, `RestaurantSettings` ao salvar) via `src/lib/operating-hours.ts`.
- Formato: chaves por dia da semana em inglês (`monday`…`sunday`) e valores `{ open, close, open2?, close2? }` em `HH:MM`. Confirmado em dados reais (ex.: `{"friday":{"open":"18:00","close":"00:00"}, ...}`).
- `establishment_config.config` contém `operating_days` apenas como rascunho do onboarding IA, em formato diferente (chaves numéricas, arrays de períodos), presente em 2 registros e convertido para `restaurants.operating_days` em `validators.ts` (`convertOperatingDays`) quando o onboarding é aplicado. Dessa tabela a função de reserva usa somente `operating_mode`.

Portanto o cálculo do "turno inteiro" lerá `restaurants.operating_days` — a mesma linha que já é travada com `FOR UPDATE` no início da função.
- Auto-atribuição (sem ambiente informado): passa a exigir `is_exclusive = false` e respeitar `min_people`.
- Todo o resto da função permanece igual, inclusive o `SELECT ... FOR UPDATE` na linha do restaurante que serializa a concorrência.

`suggest_waitlist_match_by_environment`: acrescenta `AND e.is_exclusive = false` no SELECT inicial, então ambiente exclusivo nunca é sugerido no match de fila. Scoring intocado.

## Aplicação

`src/hooks/useAvailability.ts`
- Passa a carregar os campos novos por ambiente.
- `getAvailableEnvironmentsForSlot`: descarta ambientes com `min_people > peopleCount`; para exclusivos, disponibilidade binária usando a mesma janela do servidor.
- `getRemainingCapacity`: para exclusivo devolve um sinal de ocupado/livre em vez de vagas.
- Mantém a compensação de auto-ocupação já usada na edição (ignorar a própria reserva), agora também para exclusividade e mínimo.

`src/pages/RestaurantDetail.tsx` (fluxo público)
- `booking_message` exibida abaixo do seletor de ambiente, em destaque discreto na cor de marca.
- Seletor de pessoas respeita `min_people` do ambiente escolhido; submit abaixo do mínimo é bloqueado com mensagem clara.
- Horários de ambiente exclusivo mostram "Disponível" / "Reservado" em vez de "(N vagas)".

`src/pages/RestaurantSettings.tsx` (admin, seção Ambientes)
- Cada ambiente vira item expansível para caber os campos novos: input de mínimo de pessoas, switch de reserva exclusiva e, quando ligado, switch "bloquear turno inteiro" e — só com esse switch desligado — input de duração em minutos, mais textarea da mensagem.
- Persistência por update direto em `environments`, mesmo padrão do `handleUpdateEnvCapacity`; `handleAddEnvironment` cria com os defaults.

## Fora do escopo

Onboarding IA, `large_group_threshold` (buyout grande continua entrando como `pending`), scoring da fila, exclusividade condicional por dia/horário.

## Pontos de atenção

- Reservas `pending` ocupam o ambiente exclusivo; uma pendência não confirmada bloqueia o período inteiro.
- Com "turno inteiro" ligado e turno virando a meia-noite, a janela é calculada em minutos além de 1440 sobre a mesma data da reserva.
- `useOccupancyAnalytics` continua calculando ocupação por soma de pessoas; ambientes exclusivos ficarão subrepresentados no relatório até um ajuste futuro.