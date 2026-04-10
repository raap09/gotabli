## Permitir alteração de email de login e senha

### Objetivo

Adicionar uma aba "Conta" na página de configurações do restaurante onde o usuário pode alterar o email usado para login e a senha da conta.

### Como funciona

O Supabase Auth tem suporte nativo para ambas as operações via `supabase.auth.updateUser()`. As duas ações são independentes — cada uma tem seu próprio formulário e botão. O email só muda depois que o usuário clica no link de confirmação enviado para o novo endereço — até lá, o email atual permanece ativo. A senha muda imediatamente após a confirmação.

### Implementação

**1. Nova aba "Conta" em** `src/pages/RestaurantSettings.tsx`

Adicionar `<TabsTrigger value="account">Conta</TabsTrigger>` na lista de abas existentes.

Criar `<TabsContent value="account">` com dois Cards separados, empilhados verticalmente:

- **Card 1 — Alterar email**
- **Card 2 — Alterar senha**

---

**Card 1 — Alterar email**

- Campo read-only exibindo o email atual, lido de `user.email`
- Campo de input para o novo email
- Botão "Alterar email"

Comportamento do botão:

- Desabilitar durante o envio (loading state)
- Validar formato de email antes de enviar
- Validar que o novo email é diferente do atual — se for igual, não chamar a API e exibir mensagem inline: *"O novo email é igual ao email atual."*
- Chamar `supabase.auth.updateUser({ email: newEmail })`
- **Sucesso:** toast com a mensagem *"Link de confirmação enviado para [novo email]. A alteração só será efetivada após você clicar no link."* — limpar o campo após o envio
- **Erro:** toast com a mensagem retornada pela API (`error.message`), não uma mensagem genérica

Após o envio bem-sucedido, continuar exibindo o email antigo no campo read-only — lido de `user.email`, que só será atualizado pelo Supabase após a confirmação do link. Não tentar exibir o novo email como "pendente" em nenhum campo ou label.

---

**Card 2 — Alterar senha**

- Campo de input tipo `password` para a nova senha
- Campo de input tipo `password` para confirmação da nova senha
- Botão "Alterar senha"

Comportamento do botão:

- Desabilitar durante o envio (loading state)
- Validar que os dois campos são iguais — se diferentes, exibir mensagem inline: *"As senhas não coincidem."* sem chamar a API
- Validar comprimento mínimo de 8 caracteres — se não atingido, exibir mensagem inline: *"A senha deve ter pelo menos 8 caracteres."*
- Chamar `supabase.auth.updateUser({ password: newPassword })`
- **Sucesso:** toast com a mensagem *"Senha alterada com sucesso."* — limpar ambos os campos após o envio
- **Erro:** toast com a mensagem retornada pela API (`error.message`), não uma mensagem genérica

---

### Arquivos a editar

- `src/pages/RestaurantSettings.tsx` — adicionar aba "Conta" com os dois formulários

### Sem alterações de banco

Ambas as operações usam a API nativa do Supabase Auth. Nenhuma migração necessária.

### Critérios de aceitação

- Aba "Conta" aparece nas configurações do restaurante
- Card de email e card de senha são exibidos separadamente
- Campo de email atual é read-only e exibe `user.email`
- Botão de email desabilitado durante envio
- Envio de email bloqueado se novo email for igual ao atual
- Toast de sucesso de email exibe o novo endereço na mensagem
- Email exibido no campo read-only não muda após o envio
- Botão de senha desabilitado durante envio
- Envio de senha bloqueado se os campos não coincidirem
- Envio de senha bloqueado se tiver menos de 8 caracteres
- Toast de sucesso de senha confirma a alteração
- Ambos os campos de senha são limpos após envio bem-sucedido
- Erros de ambos os formulários exibem a mensagem retornada pela API