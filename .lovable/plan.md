## Plano: Seletor de Modo Operacional nas Configurações

### Arquivo editado

Apenas `src/pages/RestaurantSettings.tsx`.

### Mudanças

**1. Imports** — Adicionar `AlertDialog`, `AlertDialogAction`, `AlertDialogCancel`, `AlertDialogContent`, `AlertDialogDescription`, `AlertDialogFooter`, `AlertDialogHeader`, `AlertDialogTitle` de `@/components/ui/alert-dialog`.

**2. Estado** — Adicionar:

- `showModeConfirmDialog: boolean` (controla modal de confirmação)
- `pendingMode: OperatingMode | null` (modo selecionado aguardando confirmação)
- `futureReservationCount: number` (contagem para exibir no modal)
- `establishmentConfig: any` (config JSONB completo para merge seguro)

Carregar o config completo no `useEffect` existente (linha ~197) para reutilizar no merge.

**3. Função `handleModeChange(newMode)**` — Sequência:

1. Validação A: verificar pré-requisitos (ambientes, mesas, capacidade global)
2. Validação B: query reservas futuras. Se `count > 0`, abrir modal com contagem. Se 0, chamar `applyModeChange` direto.

**4. Função `applyModeChange(newMode)**` — Executa:

1. Merge JSONB: `{ ...establishmentConfig, operating_mode: newMode }`
2. Recalcular `max_capacity_per_slot` para modos `environments` e `tables`
3. Atualizar estado local + toast de sucesso

**5. UI** — Substituir card estático (linhas 542-554) por:

- `Select` dropdown com 3 opções (establishment, environments, tables)
- Descrição contextual do modo ativo abaixo
- Remover a linha "O modo é detectado automaticamente..."

**6. Modal de confirmação** — `AlertDialog` controlado por `showModeConfirmDialog`:

- Título: "Trocar o modo operacional?"
- Descrição com contagem de reservas futuras
- Botões: Cancelar / Confirmar troca

### Detalhes técnicos

- O merge JSONB garante que campos como `auto_confirm`, `operating_hours` etc. não sejam sobrescritos
- O recálculo explícito de `max_capacity_per_slot` é necessário porque o trigger `sync_restaurant_capacity` só dispara em changes de `environments`/`tables`, não de `establishment_config`
- O `Select` usa `onValueChange` que chama `handleModeChange` — o valor visual só atualiza após save bem-sucedido (usa `operatingMode` do estado, não o valor do Select)

&nbsp;

**Gap 1 —** `pendingMode` **não é limpo no cancelamento**

O plano não menciona o que acontece ao clicar em "Cancelar" no modal. O `AlertDialogCancel` precisa chamar:

typescript

```typescript
setShowModeConfirmDialog(false);
setPendingMode(null);
```

Se `pendingMode` não for zerado, a próxima abertura do modal pode chamar `applyModeChange` com o modo anterior em vez do novo. O `AlertDialogAction` (Confirmar) chama `applyModeChange(pendingMode)` — se `pendingMode` estiver sujo de uma interação cancelada, o comportamento é imprevisível.

---

**Gap 2 —** `establishmentConfig` **null quebra o merge**

O plano carrega o config completo no `useEffect` existente, mas não trata o caso em que a query retorna null (restaurante sem registro em `establishment_config`, ou falha de rede). O spread `{ ...null, operating_mode: newMode }` em JavaScript não lança erro — ele produz `{ operating_mode: newMode }`, silenciosamente descartando todos os outros campos do config como `auto_confirm`, `operating_hours` etc.

Adicionar fallback explícito no merge:

typescript

```typescript
config: { ...(establishmentConfig ?? {}), operating_mode: newMode }
```

E tratar o caso em que `establishmentConfig` é null ao entrar em `applyModeChange`:

typescript

```typescript
if (!establishmentConfig) {
  toast.error('Erro ao carregar configurações. Recarregue a página e tente novamente.');
  return;
}
```

---

**Gap 3 — Falha parcial em** `applyModeChange` **não é tratada**

Se o update em `establishment_config` tem sucesso mas o update em `restaurants.max_capacity_per_slot` falha (timeout, RLS, qualquer erro), o sistema fica em estado inconsistente: o modo diz `environments` mas a capacidade ainda reflete o valor anterior. O toast de sucesso é exibido e o admin não sabe que o recálculo não aconteceu.

Envolver os dois updates em try-catch com rollback visual:

typescript

```typescript
try {
  await supabase.from('establishment_config').update(...);
  await supabase.from('restaurants').update(...); // recálculo
  setOperatingMode(newMode);
  toast.success('Modo operacional atualizado com sucesso.');
} catch {
  toast.error('Erro ao salvar o modo. Verifique sua conexão e tente novamente.');
  // não atualizar setOperatingMode — estado local permanece no modo anterior
}
```