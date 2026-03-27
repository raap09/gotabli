

## Datas específicas de disponibilidade para experiências

### Contexto
O banco já possui o campo `available_dates` (text array) na tabela `experiences`, e o hook `usePublicExperiences` já filtra por essas datas. O que falta é a UI no painel admin para o restaurante gerenciar essas datas.

### O que será feito

**Arquivo: `src/pages/ExperiencesAdmin.tsx`**

1. Adicionar estado `selectedDates` (string array, formato `YYYY-MM-DD`) ao formulário de criação/edição
2. No `resetForm`, limpar `selectedDates`
3. No `openEdit`, carregar `exp.available_dates` no estado
4. No `handleSave`, enviar `available_dates: selectedDates` no payload (já existe mas está hardcoded como `[]`)
5. Adicionar seção no formulário (após "Dias disponíveis") com:
   - Label "Datas específicas (vazio = todas as datas dos dias selecionados)"
   - Um date picker (Calendar component) no modo `multiple` para selecionar várias datas
   - Lista das datas selecionadas com botão de remover individual
   - As datas selecionadas serão exibidas como chips/badges ordenadas cronologicamente

6. No card de listagem de experiências, mostrar quantidade de datas específicas quando existirem (ex: "3 datas")

### Lógica de negócio
- Se `available_dates` estiver vazio, a experiência estará disponível em todos os dias configurados em `available_days`
- Se `available_dates` tiver valores, a experiência só aparecerá nessas datas específicas (filtro já implementado no `usePublicExperiences`)

### Componentes utilizados
- `Calendar` (shadcn) com `mode="multiple"` e `pointer-events-auto`
- `Badge` para exibir datas selecionadas
- `Popover` para conter o calendário

