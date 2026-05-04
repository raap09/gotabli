## Objetivo

Aplicar a migration enviada que estende o enum `reservation_source` com `'waitlist'` e adiciona a coluna `waitlist_entry_id` em `reservations`, antes da migration v2 da RPC.

## Observação importante sobre `ALTER TYPE`

`ALTER TYPE ... ADD VALUE` **não pode rodar dentro de um bloco transacional** no Postgres. Migrations do Supabase rodam tudo em uma transação por padrão, então vou separar em **duas migrations** sequenciais para garantir que aplique sem erro:

### Migration 1 — `extend_reservation_source_enum`
```sql
ALTER TYPE public.reservation_source ADD VALUE IF NOT EXISTS 'waitlist';
```

### Migration 2 — `add_waitlist_entry_id_to_reservations`
```sql
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS waitlist_entry_id UUID NULL
    REFERENCES public.waitlist_entries (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS reservations_waitlist_entry_id_idx
  ON public.reservations (waitlist_entry_id);
```

## Verificações pós-aplicação

- `reservation_source` agora aceita `'waitlist'` (já é referenciado no `types.ts` e em `ReservationAgenda.tsx` via `isFromWaitlist()`).
- `reservations.waitlist_entry_id` existe com FK + índice; `ON DELETE SET NULL` preserva a reserva caso a entrada da fila seja apagada.
- `types.ts` será regenerado automaticamente.

## Não altera

- Nenhum código de aplicação.
- Nenhuma RLS de `reservations` ou `waitlist_entries`.
- Nada relacionado à migration v2 da RPC `get_waitlist_status_by_token` (essa fica para o próximo passo, conforme já discutido).
