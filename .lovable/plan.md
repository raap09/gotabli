## Problema

Ao clicar em **"Entrar na fila"** na página pública do Hocus Pocus Station (`/r/hocus-pocus-station/fila`), a tela fica em branco.

## Causa raiz

Em `src/pages/WaitlistPublic.tsx` (linha 274), o seletor de ambiente preferido usa um `<SelectItem>` do Radix com `value=""`:

```tsx
<SelectItem value="">Sem preferência</SelectItem>
```

O Radix UI **proíbe `value=""`** em `SelectItem` — isso lança a exceção `A <Select.Item /> must have a value prop that is not an empty string` e crasha a renderização da página inteira (tela em branco).

O bug só se manifesta para restaurantes que **têm pelo menos um ambiente ativo**, porque o bloco `<Select>` está dentro de `{environments.length > 0 && (...)}`. O Hocus Pocus Station tem 3 ambientes ativos (Primeiro andar, Segundo andar, Área externa), então sempre cai nesse caminho.

Outros restaurantes sem ambientes ativos não viam o problema, o que explica por que a fila funcionou para o Bar do Ronaldo no passado (provavelmente sem ambientes na época do teste).

## Correção

Substituir o item com `value=""` por um valor sentinela e tratar a conversão no estado / submissão. Mudanças mínimas em `src/pages/WaitlistPublic.tsx`:

1. **Trocar o item "Sem preferência"** para usar um valor sentinela como `"none"`:
   ```tsx
   <SelectItem value="none">Sem preferência</SelectItem>
   ```

2. **Inicializar `envId`** com `"none"` em vez de `""`.

3. **No submit**, mapear o sentinela para `null` antes do insert:
   ```ts
   preferred_environment_id: envId && envId !== "none" ? envId : null,
   ```

4. **No reset do formulário** (botão "Adicionar outra pessoa"), restaurar `setEnvId("none")` em vez de `""`.

Esse padrão já é usado em outras partes do projeto onde o Radix Select aparece com opção "nenhum/sem preferência".

## Verificação

Após a correção, navegar em `/r/hocus-pocus-station/fila` no preview, garantir que:
- A página renderiza o formulário sem tela branca.
- O console não mostra mais o erro do Radix sobre `value=""`.
- Submeter a fila com "Sem preferência" salva `preferred_environment_id = null` no banco.
- Submeter selecionando um ambiente real persiste o UUID correto.

## Escopo

Arquivo único: `src/pages/WaitlistPublic.tsx`. Sem alterações de schema, RLS ou edge functions.
