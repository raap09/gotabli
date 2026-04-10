

## Problema

O `useOnboardingGuard` inicializa `checkingOnboarding = true`, mas o `userRole` do `AuthContext` é resolvido de forma assíncrona (via `setTimeout`). Isso cria uma janela onde:

1. `authLoading` fica `false` antes de `userRole` ser definido
2. O effect do guard roda com `userRole = null`, consulta `onboarding_sessions`, e seta `checkingOnboarding = false`
3. `isLoading` fica `false` antes do role ser conhecido
4. O guard renderiza a WelcomeScreen brevemente
5. Quando `userRole` finalmente atualiza, o effect re-roda e corrige o estado

## Solução

Adicionar uma verificação extra no cálculo de `isLoading`: considerar que ainda está carregando enquanto o usuário existe mas o `userRole` ainda é `null`.

### Arquivo: `src/hooks/useOnboardingGuard.ts`

Alterar a linha 55:

```typescript
// Antes
const isLoading = authLoading || restaurantLoading || checkingOnboarding;

// Depois — aguardar role ser resolvido antes de considerar pronto
const isLoading = authLoading || restaurantLoading || checkingOnboarding || (!!user && userRole === null);
```

Isso garante que o spinner de loading permanece visível até que o role do usuário esteja definido, eliminando o flash da tela de onboarding.

### Impacto
- Superadmin: spinner até role carregar, depois bypass direto (sem flash)
- Owner com onboarding feito: spinner até role + query, depois dashboard direto
- Novo owner: spinner até tudo carregar, depois WelcomeScreen corretamente
- Nenhuma mudança de comportamento final, apenas eliminação do flash intermediário

