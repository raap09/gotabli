

## Plano: Dropar versão antiga de `claim_guest_reservations(uuid)`

### Mudança

Uma migration SQL com:

```sql
DROP FUNCTION IF EXISTS public.claim_guest_reservations(uuid);
```

Isso remove a sobrecarga antiga (1 parâmetro) que ainda contém o match por `RIGHT(phone, 8)`, mantendo apenas a versão corrigida `claim_guest_reservations(uuid, text)`.

### Arquivos

| Arquivo | Mudança |
|---|---|
| 1 migration SQL | `DROP FUNCTION` da versão antiga |

