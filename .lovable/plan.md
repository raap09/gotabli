## Diagnóstico

Cada rota do admin em `src/App.tsx` está envolta individualmente por `<OnboardingGuard>`:

```tsx
<Route path="/admin" element={<OnboardingGuard><AdminDashboard /></OnboardingGuard>} />
<Route path="/admin/experiences" element={<OnboardingGuard><ExperiencesAdmin /></OnboardingGuard>} />
...
```

Como o React Router monta um elemento diferente para cada rota, o `OnboardingGuard` é **desmontado e remontado a cada navegação** entre páginas do admin. No remount:

1. `useOnboardingGuard` inicia `onboardingStatus = "loading"`.
2. O `useEffect` roda uma nova consulta a `onboarding_sessions`.
3. Enquanto isso, o guard renderiza o spinner em tela cheia.
4. Quando a query resolve, monta finalmente a página filha — que então faz seus próprios fetches e mostra seu próprio skeleton.

Resultado visual: ao clicar em Agenda, Fila, Experiências etc., a tela "carrega e recarrega" — primeiro o spinner do guard, depois o skeleton da página.

## Correção

Mover o `OnboardingGuard` para **dentro do `AdminLayout`**, envolvendo o `<Outlet />` uma única vez. Assim ele persiste enquanto o usuário navega entre rotas filhas do shell admin e não dispara novo loading.

### Arquivos alterados

**`src/components/admin/AdminLayout.tsx`**
- Importar `OnboardingGuard`.
- Envolver `<Outlet />` com `<OnboardingGuard>…</OnboardingGuard>` (dentro do `<main>`).

**`src/App.tsx`**
- Remover `<OnboardingGuard>` de cada uma das 9 rotas do bloco `<Route element={<AdminLayout />}>` — passa a ser só `element={<AdminDashboard />}` etc.
- Manter o import removido se não for mais usado em outro lugar.

### Escopo negativo

- Não alterar a lógica interna de `OnboardingGuard` nem de `useOnboardingGuard`.
- Não alterar `useUserRestaurant` nem fetches das páginas individuais (o skeleton específico de cada página é esperado, o problema é o spinner duplicado do guard).
- Não tocar em `/admin/onboarding` (continua fora do `AdminLayout`).
- Não alterar `MainLayout` nem rotas públicas/superadmin.

## Critérios de aceite

- [ ] Navegar entre Agenda, Reservas, Experiências, Cardápio, Taxa Garantida, Clientes, Analytics, Fila e Configurações não exibe mais o spinner de tela cheia do guard.
- [ ] Primeira entrada em `/admin` ainda valida onboarding normalmente.
- [ ] Usuário sem onboarding concluído continua sendo redirecionado para a tela de boas-vindas.
- [ ] Usuário sem restaurante continua vendo "Conta em análise".
- [ ] Nenhum comportamento de auth/role/redirect mudou.
