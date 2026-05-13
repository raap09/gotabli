## Correção: client do usuário no modo Force

No arquivo `supabase/functions/daily-briefing-dispatcher/index.ts`, dentro do bloco `if (body?.force === true && body?.restaurant_id)`, substituir a criação do `sbUser` para usar a `SUPABASE_ANON_KEY` (em vez de passar o token do usuário como chave do client).

### Alteração

De:
```ts
const sbUser = createClient(SUPABASE_URL, token, {
  global: { headers: { Authorization: `Bearer ${token}` } },
});
```

Para:
```ts
const sbUser = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_ANON_KEY')!,
  { global: { headers: { Authorization: `Bearer ${token}` } } }
);
```

### Escopo

- Apenas essas linhas. Nenhuma outra mudança na função.
- Sem alteração em validação, lógica de dispatcher, queries, envio ou logging.
- Sem alterações em `config.toml`, migrations ou outros arquivos.

### Verificação

- Redeploy da função `daily-briefing-dispatcher`.
- `curl` em modo force com Bearer de owner válido → 200.
- `curl` sem secret no modo dispatcher → 401 (inalterado).
