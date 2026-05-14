# Corrigir loading ao retornar para a aba

## Causa raiz

Quando você sai da aba e volta, o Supabase dispara um `TOKEN_REFRESHED` em `supabase.auth.onAuthStateChange`. O handler em `src/contexts/AuthContext.tsx` faz `setUser(session?.user ?? null)` — isso cria uma **nova referência** do objeto `user`, mesmo quando o id é o mesmo.

Vários hooks/páginas têm `useEffect` com `[user, ...]` nas dependências e, ao detectar a nova referência, refazem o fetch e voltam para o estado de “loading”:

- `src/hooks/useUserRestaurant.ts` (linha 61) → `setLoading(true)` + refetch do restaurante.
- `src/pages/AdminDashboard.tsx` (linha 91) → refetch de restaurante + reservas.
- Provavelmente o mesmo efeito em outras páginas que dependem de `user`.

Isso faz a tela inteira do `/admin` voltar para o skeleton de loading sempre que a aba recupera o foco.

## Correção proposta (mínima, em 1 arquivo)

Estabilizar a identidade do `user` (e opcionalmente da `session`) em `AuthContext.tsx`, atualizando o estado **somente quando o `user.id` muda**. O token continua sendo gerenciado internamente pelo cliente Supabase — os consumidores que só precisam saber “quem está logado” não vão re-renderizar.

Mudanças em `src/contexts/AuthContext.tsx`:

1. No callback de `onAuthStateChange`, antes de `setUser`/`setSession`, comparar `session?.user?.id` com o id atual e chamar os setters apenas se houver mudança real (sign in, sign out, troca de usuário). Para `TOKEN_REFRESHED` com o mesmo usuário, não atualizar referência.
2. Manter o disparo de `trackEvent` em `SIGNED_IN` e a busca de role apenas quando o id realmente mudar.
3. Não alterar a inicialização (`initializeAuth`) nem `signOut`.

Isso evita re-render em cascata em todos os componentes que dependem de `user`, sem mexer em nenhum outro arquivo.

## Critérios de aceitação

- Ao trocar de aba e voltar para `/admin`, a tela permanece com os dados já carregados (sem skeleton/loading).
- Login, logout e troca de usuário continuam funcionando normalmente.
- Nenhum outro arquivo é modificado.
- Nenhum estilo, layout ou regra de negócio é alterado.
