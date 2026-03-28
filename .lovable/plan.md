

## Implementar Lógica de Redirecionamento do Onboarding

### Contexto

O fluxo exige verificar: (1) se o restaurante está aprovado, (2) se o onboarding foi concluído. A tabela `establishment_config` é usada pela Edge Function mas ainda não existe no banco — precisa ser criada via migração. A verificação de onboarding concluído usará duas fontes: `onboarding_sessions.status = 'completed'` OU `establishment_config.onboarding_completed = true`.

### Alterações

**1. Migração — criar tabela `establishment_config`**

```sql
CREATE TABLE public.establishment_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_completed boolean NOT NULL DEFAULT false,
  last_updated_by text NOT NULL DEFAULT 'agent',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (establishment_id)
);

ALTER TABLE public.establishment_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner can view own config"
  ON public.establishment_config FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.restaurants r
    WHERE r.id = establishment_config.establishment_id
      AND r.owner_user_id = auth.uid()
  ));

CREATE POLICY "Superadmins can manage all configs"
  ON public.establishment_config FOR ALL
  USING (is_superadmin());
```

**2. Hook `useOnboardingGuard` (`src/hooks/useOnboardingGuard.ts`)**

- Depende de `useAuth()` (user, userRole, loading) e `useUserRestaurant()` (restaurant, loading)
- Após ter o restaurant, faz duas queries:
  - `restaurants.status` (já disponível via useUserRestaurant)
  - `onboarding_sessions` com `establishment_id` e `status = 'completed'` (limit 1)
  - `establishment_config` com `establishment_id` e `onboarding_completed = true` (limit 1)
- Expõe: `isLoading`, `isApproved`, `isOnboarded`, `userRole`
- Não executa para roles `client` ou `superadmin` (superadmin nunca bloqueia)

**3. Componente `OnboardingGuard` (`src/components/OnboardingGuard.tsx`)**

- Wrapper para rotas protegidas de admin (substitui `ProtectedRoute` nas rotas `/admin/*`)
- Usa `useOnboardingGuard`
- Fluxo:
  - `isLoading` → spinner
  - Não autenticado → redireciona para `/login`
  - `!isApproved` → tela "Sua conta está em análise" (sem navegação)
  - `isApproved && !isOnboarded` → redireciona para `/admin/onboarding`
  - `isApproved && isOnboarded` → renderiza children normalmente

**4. Componente `OnboardingRoute` (`src/components/OnboardingRoute.tsx`)**

- Guard específico para a rota `/admin/onboarding`
- Usa `useOnboardingGuard`
- Se `isOnboarded` → redireciona para `/admin`
- Se `!isApproved` → tela de análise
- Caso contrário → renderiza `OnboardingPage`

**5. Atualizar `OnboardingPage`**

- Remover Navbar/Footer (renderizar fora do `MainLayout`)
- Layout limpo: apenas chat + preview card, sem header do dashboard
- Detectar quando `onboarding_sessions.status = 'completed'`: mostrar tela de sucesso por 3 segundos, depois redirecionar para `/admin`

**6. Atualizar `useOnboarding`**

- Adicionar estado `completed` (boolean)
- Após cada `getSessionProgress`, verificar se `status === 'completed'`
- Quando detectar completed, setar `completed = true`
- Expor `completed` no retorno do hook

**7. Atualizar `App.tsx`**

- Rota `/admin/onboarding` sai do `MainLayout` e usa `OnboardingRoute` como guard (sem Navbar/Footer)
- Rotas `/admin/*` usam `OnboardingGuard` em vez de `ProtectedRoute`
- Rotas públicas e de superadmin permanecem inalteradas

### Estrutura de rotas resultante

```text
/admin/onboarding  → OnboardingRoute (fora do MainLayout, tela limpa)
/admin/*           → OnboardingGuard → componente (com MainLayout)
/superadmin/*      → ProtectedRoute requiredRole="superadmin" (sem guard de onboarding)
```

### Arquivos afetados

| Arquivo | Ação |
|---|---|
| Migração SQL | Criar tabela `establishment_config` |
| `src/hooks/useOnboardingGuard.ts` | Criar |
| `src/components/OnboardingGuard.tsx` | Criar |
| `src/components/OnboardingRoute.tsx` | Criar |
| `src/hooks/useOnboarding.ts` | Adicionar detecção de `completed` |
| `src/pages/OnboardingPage.tsx` | Tela de sucesso + layout limpo |
| `src/App.tsx` | Reestruturar rotas |

