

## Correções — Feedback Hocus Pocus Station

### Resumo

Corrigir 3 problemas: (1) reservas falhando por falta de `establishment_config`, (2) deadlock no campo de capacidade global, (3) mensagem técnica exposta ao cliente. Apenas o Hocus Pocus será corrigido no banco — nenhum outro estabelecimento será alterado.

---

### 1. Migration: Criar `establishment_config` APENAS para o Hocus Pocus + trigger para novos restaurantes

```sql
-- Inserir config APENAS para o Hocus Pocus (id: 64c81703-...)
INSERT INTO establishment_config (establishment_id, config)
VALUES ('64c81703-9b11-46f1-94a1-204b2307abd0', '{"operating_mode": "environments"}')
ON CONFLICT DO NOTHING;

-- Trigger para futuros restaurantes (não altera dados existentes)
CREATE OR REPLACE FUNCTION create_default_establishment_config()
RETURNS TRIGGER ...
  INSERT INTO establishment_config (establishment_id, config)
  VALUES (NEW.id, '{"operating_mode": "establishment"}');
```

### 2. Corrigir deadlock do campo de capacidade (`RestaurantSettings.tsx`)

- **Linha 866**: Remover `disabled={operatingMode !== 'establishment'}` — campo sempre editável
- **Linha 232-236**: Remover validação que bloqueia troca para Global se capacidade vazia — permitir que o admin preencha e troque no mesmo fluxo
- **Linha 257-259**: Em `applyModeChange`, quando `establishmentConfig` for null, fazer `INSERT` (upsert) em vez de falhar

### 3. Mascarar CONFIG_ERROR para clientes

- **`RestaurantPublic.tsx` L421**: Trocar `toast.error(result.message)` por mensagem genérica
- **`RestaurantDetail.tsx` L167**: Idem
- `ManualReservationForm.tsx` mantém a mensagem técnica (é admin)

### 4. Email de alteração de conta

Configurar o domínio de email para que os emails de autenticação (alteração de email, reset de senha) usem a mesma infraestrutura Resend já configurada.

---

### Arquivos alterados

| Arquivo | Alteração |
|---------|-----------|
| Migration SQL | Insert config Hocus Pocus + trigger novos restaurantes |
| `RestaurantSettings.tsx` | Remover disabled, upsert na applyModeChange |
| `RestaurantPublic.tsx` | Mensagem genérica para CONFIG_ERROR |
| `RestaurantDetail.tsx` | Mensagem genérica para CONFIG_ERROR |
| Email domain | Configurar domínio auth emails |

