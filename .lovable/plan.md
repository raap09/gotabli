Hipótese nova: o problema não é mais o `min`, e sim o `onChange` controlado que faz clamp a cada tecla; ao tentar editar `11` para `12`, o estado intermediário `1` troca a UI para os botões, e valores temporariamente inválidos/vazios viram `1` ou o máximo (`42`).

Plano de correção:

1. Ajustar somente a página pública de reserva (`src/pages/RestaurantPublic.tsx`)
   - Substituir o clamp agressivo dentro do `onChange` do input de “Grupo maior”.
   - Permitir estados intermediários naturais de digitação, como campo vazio, `1`, `12`, `24`, etc.
   - Manter `min={1}` e `max={maxPeople}` no input.

2. Evitar que a UI saia do modo “Grupo maior” enquanto o cliente está editando
   - O input deve continuar visível enquanto `showLargeGroupInput` estiver ativo, mesmo se o valor temporário for menor ou igual a 10.
   - Assim o cliente poderá apagar/editar `11` e digitar qualquer valor entre `1` e `42` sem o campo desaparecer.

3. Normalizar o valor sem travar a digitação
   - No `onChange`, aceitar apenas números.
   - Se o valor digitado exceder `maxPeople`, limitar ao máximo.
   - Se ficar vazio, manter vazio temporariamente para permitir edição.
   - Em `onBlur`, se o campo estiver vazio ou menor que `1`, ajustar para `1`.

4. Preservar o restante do fluxo
   - Não alterar backend.
   - Não alterar `large_group_threshold`.
   - Não alterar validação de capacidade.
   - Não alterar formulários administrativos.
   - Manter o aviso/fluxo de grupo grande baseado na lógica existente de grupo grande, separada do limite mínimo do input.

Critérios de aceite após a mudança:
- O cliente consegue digitar qualquer valor de `1` até o máximo do slot/restaurante.
- Digitar `12`, `24`, `30`, `41`, etc. não volta para `1` nem pula para `42`.
- O campo não desaparece enquanto o cliente edita valores menores que 11 dentro do modo “Grupo maior”.
- O botão “Voltar” continua retornando para seleção rápida com valor `2`.
- Nenhuma tela fora da reserva pública será alterada.