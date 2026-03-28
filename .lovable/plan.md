

## Criar arquivo `tools_v2.ts` na Edge Function `onboarding-chat`

### O que será feito

**Arquivo: `supabase/functions/onboarding-chat/tools_v2.ts`**

O arquivo já existe com uma versão anterior mais verbosa. Será substituído pelo conteúdo fornecido, que é uma versão mais limpa com:

- 8 definições de ferramentas de onboarding (`set_establishment_info`, `set_operating_hours`, `set_operating_mode`, `set_reservation_policy`, `set_noshow_policy`, `set_waitlist_mode`, `set_messages`, `complete_onboarding`)
- Export `TOOL_FIELD_MAP` com tipo `Record<string, string[]>`
- Remoção do export `ALLOWED_FIELDS_PER_TOOL` que existia na versão anterior

### Impacto
- O `index.ts` já importa `onboardingTools` e `TOOL_FIELD_MAP` deste arquivo — compatível
- A remoção de `ALLOWED_FIELDS_PER_TOOL` não afeta o `index.ts` (não é importado lá)

