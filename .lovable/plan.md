

## Plano: "Minhas Reservas" por email do guest, sem depender de user_id

### Problema
A query atual filtra por `user_id = auth.uid()`, o que depende do `claim_guest_reservations` ter vinculado corretamente. Como vimos, 48 reservas foram vinculadas incorretamente. Além disso, reservas feitas sem login nunca teriam `user_id` preenchido se o guest não fizer magic link.

### Solução
Mudar a lógica para buscar por `guest_email` = email do usuário logado, eliminando a dependência do claim.

### Mudanças

| Arquivo / Recurso | Mudança |
|---|---|
| **1 migration SQL** | Adicionar RLS policy: `Users can view reservations by guest_email` — `SELECT` para `authenticated` onde `guest_email = (SELECT email FROM auth.users WHERE id = auth.uid())` |
| **`src/pages/MyReservations.tsx`** | 1. Remover o `useEffect` de `claim_guest_reservations` (linhas 141-153) e o state `claimed` — não é mais necessário. 2. Alterar a query de `.eq("user_id", user.id)` para `.eq("guest_email", user.email)`. 3. Remover a dependência de `claimed` no `useEffect` que chama `fetchData`. |

### Detalhe da RLS policy

```sql
CREATE POLICY "Users can view reservations by guest_email"
ON public.reservations
FOR SELECT
TO authenticated
USING (
  guest_email = (SELECT email FROM auth.users WHERE id = auth.uid())
);
```

Isso permite que o Supabase retorne as reservas cujo `guest_email` bate com o email do usuário autenticado, sem precisar que `user_id` esteja preenchido.

### Nota sobre a policy existente
A policy `Users can view own reservations` (`user_id = auth.uid()`) pode ser mantida — as duas são permissivas (OR). Mas a nova é suficiente para o caso de uso.

### Impacto
- Reviews: a query de reviews continuará usando `user_id`, o que é correto (reviews são do usuário autenticado).
- Cancelamento: o `UPDATE` já tem policy por `user_id`. Se o guest cancelar, precisa de uma policy de UPDATE por `guest_email` também — vou incluir.

### Migration completa

```sql
-- Allow users to SELECT reservations matching their email
CREATE POLICY "Users can view reservations by guest_email"
ON public.reservations FOR SELECT TO authenticated
USING (guest_email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Allow users to UPDATE (cancel) reservations matching their email
CREATE POLICY "Users can update reservations by guest_email"
ON public.reservations FOR UPDATE TO authenticated
USING (guest_email = (SELECT email FROM auth.users WHERE id = auth.uid()));
```

