## Bug

Na página pública de reserva, quando o cliente clica em "Grupo maior", o `<Input type="number">` tem `min={11}` e o `onChange` faz clamp com `Math.max(11, ...)`. Isso impede inserir valores < 11. O `large_group_threshold` deve ser apenas gatilho do aviso/fluxo, não um piso do input.

## Arquivos afetados

- `src/pages/RestaurantPublic.tsx` (linhas ~907–915)
- `src/pages/RestaurantDetail.tsx` (linhas ~344–352) — mesmo padrão duplicado

## Mudanças

Em ambos os arquivos, no `<Input type="number">` do bloco "grupo maior":

1. `min={11}` → `min={1}`
2. `onChange`: trocar `Math.max(11, Math.min(maxPeople, parseInt(...) || 11))` por `Math.max(1, Math.min(maxPeople, parseInt(...) || 1))`

Não mudar:
- Botões 1–10 e botão "Grupo maior" (UX de seleção rápida permanece)
- Estado `showLargeGroupInput` / lógica `isLargeGroup` (continua sendo gatilho do aviso de grupo grande)
- `max={maxPeople}` (limite do slot/restaurante mantido)
- Validação de capacidade, fluxo de grupo grande no backend, notificações

## Resultado

- Input aceita 1 até `maxPeople`
- Aviso de grupo grande continua aparecendo quando o valor cruza o threshold (lógica preservada)
- Nenhum outro componente alterado
