## Bug: botão "Adicionar" da fila quebra quando há ambientes

### Causa raiz
Em `src/pages/WaitlistPage.tsx` (linha 402), dentro do diálogo "Adicionar à Fila", o seletor de ambiente preferido usa:

```tsx
<SelectItem value="">Qualquer</SelectItem>
```

Radix UI lança erro em runtime quando um `<SelectItem>` recebe `value=""`, derrubando a página inteira. É exatamente o mesmo padrão de bug que já corrigimos em `WaitlistPublic.tsx`. Esse Select só renderiza quando o restaurante tem ambientes cadastrados (`environments.length > 0`), então o problema afeta justamente restaurantes como Hocus Pocus, Parlor, etc., que usam ambientes — alinhado com o relato.

O `formEnvId` também é inicializado com `""`, o que causa o mesmo conflito.

### Correção (1 arquivo)

`src/pages/WaitlistPage.tsx`:

1. Inicializar o estado com sentinel `"none"` em vez de string vazia:
   ```tsx
   const [formEnvId, setFormEnvId] = useState<string>("none");
   ```

2. Atualizar o `<SelectItem>` para usar `"none"`:
   ```tsx
   <SelectItem value="none">Qualquer</SelectItem>
   ```

3. Mapear `"none"` → `null` no submit (`handleAdd`):
   ```tsx
   preferred_environment_id: formEnvId && formEnvId !== "none" ? formEnvId : null,
   ```

4. Resetar para `"none"` em `resetForm()`:
   ```tsx
   setFormEnvId("none");
   ```

### Fora do escopo
- Não toco em outros locais (a página pública já foi corrigida).
- Não mexo no hook `useWaitlist`, que já normaliza `"" | null` corretamente — basta nunca passar `""`.
