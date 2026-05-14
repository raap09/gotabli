## Correção de SPA Reload — Prevenção de Recarregamento Completo ao usar "Voltar"

### Objetivo
Eliminar navegações via `<a href>` internas e recarregamentos forçados (`window.location.reload()`) que causam remontagem completa da SPA ao usar o botão Voltar do browser.

---

### Correção 1 — `<a href>` → `<Link to>`
Substituir cada `<a href="...">` de rota interna pelo componente `<Link to="...">` do `react-router-dom`, preservando classes CSS, conteúdo filho e demais atributos.

| Arquivo | Linha | href atual → to |
|---|---|---|
| `src/pages/NotFound.tsx` | 16 | `/` |
| `src/pages/Index.tsx` | 757 | `/signup` |
| `src/pages/Index.tsx` | 918 | `/signup` |
| `src/pages/RestaurantPublic.tsx` | 569 | `/my-reservations` |
| `src/pages/RestaurantPublic.tsx` | 588 | `/signup` |
| `src/pages/RestaurantDetail.tsx` | 285 | `/signup` |
| `src/pages/MyReservations.tsx` | 124 | `/login` |

**Arquivos EXCLUÍDOS** (não serão tocados):
- `DigitalMenuPublic.tsx`, `DigitalMenuAdmin.tsx`, `AdminDashboard.tsx` — links externos com `target="_blank"`
- `AbraselLanding.tsx` e `Index.tsx` linha 1162 — `href="#"` (âncoras legítimas)
- `RestaurantPublic.tsx` linha 461 — `window.location.href = holdData.url` (redirect legítimo para Stripe)

---

### Correção 2 — `window.location.reload()` → `queryClient.invalidateQueries()`
Substituir recarregamentos forçados por invalidação de cache do React Query, atualizando dados sem reiniciar o app.

| Arquivo | Linha | Alteração |
|---|---|---|
| `src/pages/SuperAdminDashboard.tsx` | 109 | Importar `useQueryClient` de `@tanstack/react-query`, obter `queryClient`, substituir `window.location.reload()` por `queryClient.invalidateQueries()` |
| `src/components/superadmin/SubscriptionManagement.tsx` | 85 | Mesma abordagem: `useQueryClient()` + `queryClient.invalidateQueries()` |

---

### Correção 3 — QueryClient fora do componente App
Em `src/App.tsx`, mover `const queryClient = new QueryClient()` do corpo da função `App` para o escopo do módulo (fora do componente). Isso evita recriação do cliente e descarte do cache a cada render do `App`.

---

### Critérios de Aceitação
- [ ] Nenhum `<a href>` aponta para rota interna (`/`, `/signup`, `/login`, `/my-reservations`) — todos usam `<Link to>`
- [ ] Nenhum `window.location.reload()` existe em `SuperAdminDashboard.tsx` nem em `SubscriptionManagement.tsx`
- [ ] `queryClient` está declarado fora da função `App` em `App.tsx`
- [ ] Nenhum arquivo fora dos listados foi modificado
- [ ] Nenhum estilo, layout ou lógica de negócio foi alterada