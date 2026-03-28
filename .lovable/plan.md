

## Integração Frontend com Edge Function de Onboarding

### Visão geral

Criar o serviço, hook e componentes de UI para o chat de onboarding com IA. O fluxo: o dono do restaurante abre a página `/admin/onboarding`, conversa com o agente, vê o progresso da configuração em tempo real num card lateral, e confirma ao final.

### Arquivos a criar

**1. `src/services/onboardingService.ts`**
- `sendOnboardingMessage(messages, establishmentId, sessionId)` — chama a Edge Function via fetch com Bearer token
- `getSessionProgress(sessionId)` — consulta `onboarding_sessions` para obter `config_draft`, `tools_called`, `current_step`, `status`

**2. `src/hooks/useOnboarding.ts`**
- Estado: `messages`, `sessionId`, `configDraft`, `toolsCalled`, `loading`
- Init: verifica `localStorage("onboarding_session_id")`, se existir carrega progresso via `getSessionProgress`
- `handleSend(text)`: adiciona msg do usuário, chama `sendOnboardingMessage`, salva `session_id` no state + localStorage, atualiza `configDraft` via `getSessionProgress`
- Retorna: `messages`, `configDraft`, `toolsCalled`, `loading`, `handleSend`, `sessionId`

**3. `src/components/OnboardingChat.tsx`**
- Componente principal do chat
- ScrollArea com mensagens (bolhas diferenciadas agente/usuário)
- Input + botão enviar na parte inferior
- Indicador de loading (skeleton/dots) enquanto aguarda
- Usa `useOnboarding` hook

**4. `src/components/ConfigPreviewCard.tsx`**
- Recebe `configDraft` e `toolsCalled` como props
- Mostra campos preenchidos em linguagem legível (nome, endereço, horários, modo, etc.)
- Calcula progresso: 7 grupos (name/location, operating_days, operating_mode, table_duration_minutes, no_show_tolerance_minutes, waitlist_enabled, set_messages em tools_called)
- Progress bar visual
- Botão "Confirmar e aplicar" visível apenas quando todos os campos obrigatórios estão preenchidos

**5. `src/pages/OnboardingPage.tsx`**
- Layout: grid com chat (2/3) e ConfigPreviewCard (1/3) lado a lado em desktop, empilhados em mobile
- Usa `useUserRestaurant` para obter o `establishment_id`
- Redireciona se não tiver restaurante

### Arquivo a modificar

**6. `src/App.tsx`**
- Adicionar rota `/admin/onboarding` com `ProtectedRoute` apontando para `OnboardingPage`

### Detalhes técnicos

- O chat envia mensagens no formato `{ role: "user", content: "texto" }` — acumula o histórico completo a cada chamada
- A resposta do agente vem como `{ message: string, session_id: string }`
- O `configDraft` é um JSONB com campos como `name`, `location`, `operating_days`, `operating_mode`, etc.
- Progresso calculado client-side verificando presença de campos no draft + `set_messages` no array `tools_called`
- localStorage key: `onboarding_session_id`

