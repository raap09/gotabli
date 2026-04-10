Objetivo

Eliminar de forma definitiva o flash da tela de escolha de onboarding ao entrar em `/admin`.

Causa raiz

O problema agora é um race condition entre os hooks:

- `useUserRestaurant` pode encerrar o loading antes da decisão final sobre o restaurante estar realmente estabilizada.
- `useOnboardingGuard` trata `restaurant === null` cedo demais como estado final e também usa defaults perigosos (`isOnboarded=false`, `isManualMode=false`).
- Quando o restaurante chega e a checagem de `onboarding_sessions` ainda não terminou, a tela de escolha aparece por alguns frames antes do redirect.

Implementação

1. Refatorar `src/hooks/useUserRestaurant.ts`

- Manter `loading=true` enquanto auth/role ainda não estiverem resolvidos.
- Só considerar “sem restaurante” depois que a busca terminar de fato.
- Fazer `setLoading(true)` sempre que uma nova busca começar.
- Limpar `restaurant` ao trocar usuário ou sair, para evitar estado antigo.

2. Refatorar `src/hooks/useOnboardingGuard.ts`

- Trocar a lógica baseada em booleans default por um estado explícito, por exemplo:
  - `loading`
  - `not_started`
  - `manual`
  - `completed`
  - `no_restaurant`
- Só resolver esse estado depois que estes pré-requisitos estiverem prontos:
  - auth carregado
  - role resolvido
  - restaurante carregado
- Nunca fazer `checkingOnboarding=false` enquanto `restaurantLoading` ainda estiver em andamento.
- Ao iniciar a consulta em `onboarding_sessions`, voltar explicitamente para estado `loading`.
- Mapear o resultado assim:
  - `completed` → dashboard
  - `skipped` → dashboard
  - sem sessão → tela de escolha
  - sem restaurante → fluxo atual de conta em análise / cadastro

3. Ajustar os consumidores

- `src/components/OnboardingGuard.tsx` deve renderizar spinner até o estado final estar resolvido.
- `src/components/OnboardingRoute.tsx` deve usar o mesmo estado estável, sem depender de flags intermediárias.

4. Polimento do fluxo manual

- Em `src/components/OnboardingGuard.tsx`, trocar `window.location.href = "/admin"` por navegação SPA com `replace`, para evitar reload completo e reduzir qualquer transição visual desnecessária.

Validação

- Usuário com onboarding concluído entra em `/admin` direto no dashboard, sem ver a tela de escolha.
- Usuário em modo manual (`skipped`) entra em `/admin` direto no dashboard, inclusive após refresh.
- Novo usuário sem sessão de onboarding continua vendo a tela de escolha normalmente.
- Superadmin continua acessando sem flash.
- `/admin/onboarding` continua funcionando para iniciar ou retomar o assistente.

Detalhes técnicos

Arquivos principais:

- `src/hooks/useUserRestaurant.ts`
- `src/hooks/useOnboardingGuard.ts`
- `src/components/OnboardingGuard.tsx`
- `src/components/OnboardingRoute.tsx`

Não precisa alterar banco. O problema é de sincronização de estado no frontend.  
  
**Um ponto que merece atenção**

O item sobre limpar `restaurant` ao trocar usuário precisa de cuidado na implementação. Se o cleanup acontecer de forma síncrona antes do novo usuário carregar, você pode criar brevemente um estado `no_restaurant` legítimo que dispara a tela de escolha antes da nova sessão estabilizar. A limpeza deve acontecer junto com o `setLoading(true)`, nunca isolada — idealmente dentro do mesmo fluxo do `useEffect` que detecta a mudança de auth.