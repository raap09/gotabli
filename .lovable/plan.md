## Teste do canal WhatsApp no daily-briefing-dispatcher

Estado atual de `daily_briefing_config` para Bar do Ronaldo:
- `channels = ['email']` → WhatsApp não é disparado hoje
- `owner_phone = 11976431470` (será normalizado para `+5511976431470`)
- Função já tem o branch WhatsApp implementado usando Twilio (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_NUMBER` — todos já configurados como secrets)

### Passos do teste

1. **Habilitar canal WhatsApp na config** (apenas para o restaurante de teste):
   ```sql
   UPDATE daily_briefing_config
   SET channels = ARRAY['email','whatsapp']
   WHERE restaurant_id = '2cc10fbb-de26-45e0-a0ee-5903b76fa213';
   ```
   (via migration, já que `psql` é select/insert apenas)

2. **Disparar em modo Force** com o token do owner logado (raap09@yahoo.com.br) via `supabase--curl_edge_functions`:
   ```json
   { "force": true, "restaurant_id": "2cc10fbb-de26-45e0-a0ee-5903b76fa213" }
   ```
   Esperado: HTTP 200 com `results` contendo `{channel:"email",status:"sent"}` **e** `{channel:"whatsapp",status:"sent"}`.

3. **Verificar** registros em `communication_logs` com `event_type='daily_briefing'` e `channel='whatsapp'` para confirmar `status='sent'` (ou capturar erro do Twilio se houver).

4. **Confirmar entrega** com o usuário no WhatsApp +55 11 97643-1470.

### Rollback opcional

Após validar, decidir com o usuário se mantém `['email','whatsapp']` ou volta para `['email']`. Sem alterações de código nesta tarefa — apenas configuração e teste.
