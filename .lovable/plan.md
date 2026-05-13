# Briefing Diário — Parte 1/3: Schema e Agendamento

Implementar apenas a base de dados e o cron job. Sem edge function e sem frontend.

## Adaptações ao spec original

- Tabela real é **`restaurants`** (não `establishments`) com **`owner_user_id`** (não `owner_id`).
- `pg_cron` e `pg_net` já estão habilitadas — Passo 0 desnecessário.
- Coluna FK mantém o nome `restaurant_id`.

## Etapa A — Migration única

1. **Tabela `daily_briefing_config`**
   - `restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE UNIQUE`
   - `enabled boolean NOT NULL DEFAULT false`
   - `send_time time NOT NULL DEFAULT '08:00:00'`
   - `timezone text NOT NULL DEFAULT 'America/Sao_Paulo'`
   - `channels text[] NOT NULL DEFAULT '{email}'`
   - `large_group_threshold int NOT NULL DEFAULT 6`
   - `last_sent_date date`
   - `id`, `created_at`, `updated_at` padrão
   - CHECKs:
     - `channels <@ ARRAY['email','whatsapp']::text[]`
     - `large_group_threshold >= 1`
     - **`channels_not_empty`: `array_length(channels, 1) >= 1`** *(novo)*

2. **Trigger `updated_at`** — reusa `public.update_updated_at_column()` existente.

3. **RLS habilitada** com duas policies:
   - `owner_manage_briefing_config` (authenticated): usa `public.is_admin_of_restaurant(restaurant_id)` (cobre owner + superadmin, padrão do projeto).
   - `service_role_full_access_briefing` (service_role): USING/CHECK true.

4. **Função `public.trigger_daily_briefing()`** SECURITY DEFINER:
   - `SELECT decrypted_secret INTO v_secret FROM vault.decrypted_secrets WHERE name = 'briefing_cron_secret';`
   - **Guard novo:** se `v_secret IS NULL`, `RAISE WARNING 'briefing_cron_secret não encontrado no vault. Job abortado.'; RETURN;`
   - Lê URL via `current_setting('app.supabase_url', true)`; se NULL, `RAISE EXCEPTION`.
   - `net.http_post` para `…/functions/v1/daily-briefing-dispatcher` com header `X-Cron-Secret`.

## Etapa B — Configurações sensíveis (via `supabase--insert`, não migration)

Após aprovação da migration:

1. `SELECT vault.create_secret(<uuid>, 'briefing_cron_secret', 'Secret de autenticação do job de briefing diário');`
2. `ALTER DATABASE postgres SET app.supabase_url = 'https://qetvmsdziaznkslxkivk.supabase.co';`
   - Fallback se bloqueado: hardcodar URL no corpo da função (URL é pública).
3. `SELECT cron.schedule('daily-briefing-check', '* * * * *', 'SELECT public.trigger_daily_briefing()');`

UUID é gerado inline e exposto no resultado para uso na Etapa C.

## Etapa C — Edge Functions secret

`secrets--add_secret` para `BRIEFING_CRON_SECRET` com o mesmo UUID da Etapa B.

## Ordem de execução

1. `supabase--migration` (Etapa A)
2. `supabase--insert` (Etapa B)
3. `secrets--add_secret` (Etapa C)

## Escopo negativo

- Sem edge function, sem frontend
- Sem alteração em `restaurants`, `establishment_config` ou outras tabelas existentes
