# Briefing diário programado — corrigir 401 do cron

## Diagnóstico

- `cron.job` id 4 (`SELECT public.trigger_daily_briefing()`) roda a cada minuto e termina como `succeeded` no Postgres.
- Logs da edge function `daily-briefing-dispatcher` mostram **401** em todas as chamadas vindas do cron, e `daily_briefing_config.last_sent_date` está `NULL` para todos os 3 restaurantes — ou seja, o handler nunca chegou a executar o ramo do dispatcher.
- Causa: o gateway do Supabase Functions exige o header `apikey` (ou `Authorization: Bearer <anon>`) mesmo quando `verify_jwt = false`. Hoje `trigger_daily_briefing()` envia apenas `Content-Type` e `X-Cron-Secret`, então a requisição é barrada no gateway antes de chegar no `BRIEFING_CRON_SECRET`.
- O fluxo manual ("Enviar agora") sempre passou pelo SDK do front, que injeta `apikey` automaticamente — por isso só o programado quebrou.

## Mudança

Migration única que substitui a função `public.trigger_daily_briefing()` para incluir o header de gateway, mantendo o `X-Cron-Secret` como autorização real.

Pseudocódigo:

```text
trigger_daily_briefing():
  v_cron_secret := vault.briefing_cron_secret
  v_anon_key    := vault.supabase_anon_key
  net.http_post(
    url     = 'https://qetvmsdziaznkslxkivk.supabase.co/functions/v1/daily-briefing-dispatcher',
    headers = {
      Content-Type:  application/json,
      apikey:        v_anon_key,
      Authorization: 'Bearer ' || v_anon_key,
      X-Cron-Secret: v_cron_secret
    },
    body    = '{}'
  )
```

A migration faz, em uma transação:

1. Garante que o secret `supabase_anon_key` exista em `vault.secrets`:
   - Se já existir, atualiza o valor.
   - Se não existir, insere com o valor atual da publishable key (`VITE_SUPABASE_PUBLISHABLE_KEY`).
2. `CREATE OR REPLACE FUNCTION public.trigger_daily_briefing()` com a leitura dos dois secrets do vault e os headers acima. Mantém `SECURITY DEFINER` e `search_path = public` como hoje.
3. Mantém o aviso atual quando algum secret está ausente (`RAISE WARNING ... Job abortado`).

A anon key é pública por design (já está exposta no bundle do front), então armazená-la no vault apenas evita hard-code dentro da função — sem risco de privilégio.

## Validação

- Após aplicar, aguardar 1–2 ticks do cron (1 minuto cada) e:
  - Conferir em `cron.job_run_details` que continua `succeeded`.
  - Conferir nos logs da edge function que as chamadas do dispatcher passam a retornar **200**.
- Para um restaurante com `enabled = true` cujo `send_time` no fuso bata com o tick atual, confirmar que `daily_briefing_config.last_sent_date` é atualizado para o dia corrente e que o e-mail/WhatsApp chega.

## Escopo negativo

- Sem alterar a edge function `daily-briefing-dispatcher` (já corrigida no fluxo manual; o ramo do dispatcher funciona).
- Sem mexer em `supabase/config.toml`, secrets de função, ou no schedule do cron (`* * * * *`).
- Sem alterar UI, RLS ou regras de negócio.
