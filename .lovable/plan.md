## Objetivo

Adicionar uma aba **"Briefing"** dentro do grupo **Comunicação** da página de Settings, permitindo configurar o briefing diário automático (ativar, horário, fuso, canais, limite de grupo grande) e disparar envio manual.

## Mudanças

### 1. Converter "Comunicação" em grupo dropdown

Em `src/pages/RestaurantSettings.tsx` (~linha 712), o botão único "Comunicação" vira um `DropdownMenu` no mesmo padrão dos grupos Estabelecimento / Capacidade / Regras, com itens:

- **Notificações** → `activeTab = "communication"` (aba existente, conteúdo intacto)
- **Briefing** → `activeTab = "briefing"` (novo)

Nenhuma outra aba ou grupo é alterada.

### 2. Novo componente `src/components/BriefingSettings.tsx`

Recebe `restaurantId: string` por prop. Mesma estrutura visual das outras abas (`Card` + `CardHeader` + `CardContent space-y-6`, blocos `rounded-lg border p-4`, `Switch`, `Input`, `Select`, `Checkbox`, toasts via `sonner`).

**Estado / fetch**

- Ao montar: `select * from daily_briefing_config where restaurant_id = :id`.
- Vazio → defaults: `enabled=false`, `send_time='08:00'`, `timezone='America/Sao_Paulo'`, `channels=['email']`, `large_group_threshold=6`.
- Detecta WhatsApp configurado lendo `restaurants.phone` (e/ou `profiles.phone` do owner). Sem número → opção WhatsApp `disabled` com `Tooltip`: "Configure o número de WhatsApp do estabelecimento primeiro."

**Campos** (renderizam apenas com `enabled = true`, exceto o toggle principal)

1. Toggle "Ativar briefing diário" + sublabel.
2. `Input type="time"` "Horário de envio" (HH:MM).
3. `Select` "Fuso horário" — Brasília / Manaus / Acre / Noronha.
4. Grupo de `Checkbox` "Enviar via" — Email + WhatsApp (mín. 1 selecionado para salvar).
5. `Input type="number"` (min 1, max 50) "Alertar grupos a partir de" + sufixo "pessoas".

**Preview informativo** — card `bg-[#FDF1E8]` sem borda, ícone 📋, texto com `send_time` atualizado em tempo real.

**Botões**

- **Salvar configuração** → `supabase.from('daily_briefing_config').upsert({ restaurant_id, enabled, send_time, timezone, channels, large_group_threshold }, { onConflict: 'restaurant_id' })`. Valida ≥1 canal antes. Toast sucesso/erro.
- **Enviar briefing agora** (apenas se `enabled`) → `supabase.functions.invoke('daily-briefing-dispatcher', { body: { restaurant_id, force: true } })`. **Sem header Authorization manual** — o SDK injeta o Bearer da sessão automaticamente. Loading no botão durante a chamada. Toast sucesso/erro.

### 3. Registrar a `TabsContent`

```tsx
<TabsContent value="briefing">
  <BriefingSettings restaurantId={restaurant.id} />
</TabsContent>
```

## Fora de escopo

- Não alterar a edge function `daily-briefing-dispatcher` nem o schema.
- Não alterar nenhuma outra aba (Geral, Horários, Ambientes, Mesas, Reservas, Bloqueios, Comunicação/Notificações, Garantia, Conta).
- Não exibir `last_sent_date` nem `created_at`.
- Não criar nova rota.
