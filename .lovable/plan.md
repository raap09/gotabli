

## Horários específicos (time slots) por experiência

### Contexto
O campo `available_time_slots` (text array) já existe na tabela `experiences` e já é usado no `RestaurantPublic.tsx` para filtrar os slots disponíveis. O payload no `handleSave` envia `available_time_slots: []` hardcoded. Falta apenas a UI no admin.

### O que será feito

**Arquivo: `src/pages/ExperiencesAdmin.tsx`**

1. Adicionar estado `selectedTimeSlots` (string array, formato `HH:MM`)
2. No `resetForm`, limpar `selectedTimeSlots`
3. No `openEdit`, carregar `exp.available_time_slots` no estado
4. No `handleSave`, enviar `available_time_slots: selectedTimeSlots` no payload (substituir o `[]` hardcoded)
5. Adicionar seção no formulário (após "Datas específicas") com:
   - Label "Horários específicos (vazio = todos os horários do restaurante)"
   - Input para digitar horário (HH:MM) com botão "Adicionar", ou seleção a partir dos horários do restaurante (`operating_days`)
   - Gerar slots baseados no `operating_days` do restaurante (usando `generateTimeSlotsForDay` ou gerando um conjunto union de todos os dias) para oferecer checkboxes/botões de seleção rápida
   - Exibir horários selecionados como badges removíveis, ordenados cronologicamente
6. No card de listagem, mostrar quantidade de horários específicos quando existirem

### Abordagem para listar horários disponíveis
- Extrair todos os horários únicos de todos os períodos configurados no `operating_days` do restaurante
- Exibir como grid de botões toggle (similar aos dias da semana)
- Permitir também input manual para horários fora do padrão

### Componentes utilizados
- Botões toggle para seleção rápida dos slots do restaurante
- `Badge` para exibir horários selecionados
- `Input` + botão para horário customizado
- `Clock` icon para o card de listagem

