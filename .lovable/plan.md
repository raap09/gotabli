
Objetivo

- Fazer o botão "Configurar manualmente" realmente liberar o dashboard após salvar o modo manual.

Causa provável

- O problema está em `src/hooks/useOnboardingGuard.ts`.
- Hoje o hook faz early return quando `userRole === "client"`.
- Como restaurantes pendentes continuam com role `client`, o app não consulta `onboarding_sessions` para esse usuário.
- Resultado: mesmo salvando `status: "skipped"`, ao voltar para `/admin` o guard continua entendendo que o onboarding ainda não foi escolhido e renderiza a tela de escolha novamente.

Implementação

1. Ajustar `src/hooks/useOnboardingGuard.ts`
- Remover a dependência de `userRole === "client"` para decidir se deve checar onboarding.
- Regra correta:
  - `superadmin`: bypass total
  - sem restaurante: não pode seguir
  - com restaurante: sempre consultar `onboarding_sessions`
- Manter a derivação do estado assim:
  - `isOnboarded`: existe sessão `completed`
  - `isManualMode`: não existe `completed` e existe `skipped`

2. Ajustar `src/components/OnboardingGuard.tsx`
- Manter o botão manual criando a sessão com `status: "skipped"`.
- Melhorar o fluxo para evitar loop silencioso:
  - só recarregar/redirecionar se o insert der certo
  - se falhar, mostrar erro ao usuário em vez de mandar para `/admin` mesmo assim
- Se quiser deixar mais limpo, trocar o reload forçado por um refetch explícito do onboarding state; mas o mínimo necessário é corrigir o hook.

Impacto esperado

- Restaurante pendente continua entrando no painel.
- Ao clicar em “Configurar manualmente”, o dashboard abre normalmente.
- Ao acessar `/admin` novamente, o usuário não volta para a tela de escolha.
- O fluxo “Configurar com assistente” continua funcionando.
- Superadmin segue sem impacto.

Validação

- Usuário pendente com restaurante entra em `/admin`
- Clica em “Configurar manualmente”
- Dashboard abre
- Atualiza a página e continua no dashboard
- Entra em `/admin/onboarding` e o assistente continua acessível
- Usuário sem restaurante continua sem acesso ao painel administrativo

Detalhes técnicos

- Arquivos principais:
  - `src/hooks/useOnboardingGuard.ts`
  - `src/components/OnboardingGuard.tsx`
- Não precisa migração de banco; a tabela `onboarding_sessions` já suporta o fluxo. O bug é de lógica no frontend.
