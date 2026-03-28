

## Adicionar system prompt e secret à Edge Function `onboarding-chat`

### Alterações

1. **Criar arquivo `supabase/functions/onboarding-chat/system_prompt_v6.txt`**
   - Conteúdo: o system prompt v6 completo fornecido pelo usuário (instruções do agente de onboarding em português)

2. **Adicionar secret `ANTHROPIC_API_KEY`**
   - Usar a ferramenta `add_secret` para solicitar ao usuário a chave da API Anthropic
   - Necessária para o `callAnthropic()` no `index.ts` que já referencia `Deno.env.get("ANTHROPIC_API_KEY")`

### Nota
O `index.ts` já importa este arquivo via `Deno.readTextFile(new URL("./system_prompt_v6.txt", import.meta.url))` — após criar o arquivo, a função estará completa com todos os 4 arquivos necessários.

