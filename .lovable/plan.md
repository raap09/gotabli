

## Plano: Corrigir RLS policies que referenciam `auth.users`

### Problema
As duas RLS policies criadas na migration anterior (`Users can view reservations by guest_email` e `Users can update reservations by guest_email`) usam uma subquery direta na tabela `auth.users`:

```sql
USING (guest_email = (SELECT email FROM auth.users WHERE id = auth.uid()))
```

O role `authenticated` **não tem permissão de SELECT** na tabela `auth.users`, resultando em **403 — "permission denied for table users"**.

### Solução
1. Criar uma função `SECURITY DEFINER` que retorna o email do usuário autenticado (ela roda com privilégios do owner, bypassing RLS):

```sql
CREATE OR REPLACE FUNCTION public.get_auth_email()
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM auth.users WHERE id = auth.uid()
$$;
```

2. Dropar as duas policies quebradas e recriá-las usando a função:

```sql
DROP POLICY IF EXISTS "Users can view reservations by guest_email" ON public.reservations;
DROP POLICY IF EXISTS "Users can update reservations by guest_email" ON public.reservations;

CREATE POLICY "Users can view reservations by guest_email"
ON public.reservations FOR SELECT TO authenticated
USING (guest_email = public.get_auth_email());

CREATE POLICY "Users can update reservations by guest_email"
ON public.reservations FOR UPDATE TO authenticated
USING (guest_email = public.get_auth_email());
```

### Arquivos
| Recurso | Mudança |
|---|---|
| 1 migration SQL | Cria função `get_auth_email()`, recria as 2 policies |

Nenhuma mudança no frontend — o código de `MyReservations.tsx` está correto.

