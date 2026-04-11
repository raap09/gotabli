

## Plano: Campo de telefone pessoal na tab Comunicação + fallback na edge function

### Duas mudanças

#### 1. Campo de telefone na tab Comunicação (`RestaurantSettings.tsx`)

Antes da seção "Notificações para o admin" (linha ~1169), adicionar um bloco com:

- Input de telefone pessoal que lê/salva em `profiles.phone`
- Label: **"Telefone pessoal para notificações"**
- Texto explicativo: *"Este número será usado prioritariamente para envio de notificações WhatsApp ao admin. Se não preenchido, o sistema usará o telefone cadastrado do restaurante como fallback."*
- Carregar o valor atual de `profiles.phone` no load da página
- Salvar junto com os demais dados de comunicação (no `handleSave` existente)

#### 2. Fallback na edge function (`notify-admin-new-reservation/index.ts`)

Linha ~95, trocar:
```typescript
// ANTES
const ownerPhone = ownerProfile?.phone;

// DEPOIS  
const ownerPhone = ownerProfile?.phone || restaurant?.phone;
```

### Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `src/pages/RestaurantSettings.tsx` | Campo de telefone pessoal no topo da tab Comunicação |
| `supabase/functions/notify-admin-new-reservation/index.ts` | Fallback `profiles.phone → restaurants.phone` |

### Comportamento final
1. Admin tem telefone pessoal cadastrado → usa esse (prioridade)
2. Admin não tem → usa telefone do restaurante (fallback)
3. Nenhum dos dois → pula WhatsApp (log)

