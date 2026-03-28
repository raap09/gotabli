

## Atualizar `validators.ts` na Edge Function `onboarding-chat`

### O que será feito

**Arquivo: `supabase/functions/onboarding-chat/validators.ts`**

O arquivo já existe com uma versão anterior. Será substituído pelo conteúdo fornecido, que é uma versão mais enxuta com:

- Validações parciais por ferramenta (`validatePartial`) com mensagens de erro mais curtas
- Validação do draft completo (`validateDraft`) antes de aplicar
- Função `applyDraft` que persiste o draft em `establishment_config` e registra mudanças via `log_config_change`

### Diferenças da versão atual
- Mensagens de erro simplificadas (ex: "Nome é obrigatório." em vez de "Nome do estabelecimento é obrigatório.")
- Remoção da validação de endereço com vírgula (`input.location.includes(",")`)
- Remoção da validação de `max_capacity_per_slot` no `validateDraft`
- Lógica idêntica em estrutura, apenas texto mais conciso

### Impacto
- `index.ts` já importa `validatePartial`, `validateDraft` e `applyDraft` — totalmente compatível
- Nenhum outro arquivo afetado

