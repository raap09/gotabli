

## Plano: Agrupar tabs de Configurações em 4 grupos com dropdown

### Problema
A `TabsList` tem 9 itens horizontais que não cabem na tela, causando overflow com scroll e setas.

### Solução
Substituir a `TabsList` por 6 botões na barra (4 grupos dropdown + 2 tabs avulsas), usando `DropdownMenu` para os grupos. Manter `<Tabs>` controlado com estado.

### Arquivo alterado
`src/pages/RestaurantSettings.tsx` — apenas a região das tabs (linhas ~669-680).

### Estrutura da barra

```text
[Estabelecimento ▾] [Capacidade ▾] [Regras ▾] [Comunicação] [🛡 Garantia] [👤 Conta]
```

### Grupos e mapeamento

| Grupo | Items (tab values) |
|---|---|
| Estabelecimento | general, hours |
| Capacidade | environments, tables |
| Regras | reservations, blocks |
| Comunicação | communication (item único, sem dropdown) |

Garantia e Conta permanecem como tabs diretas (add-ons).

### Mudanças técnicas

1. Converter `<Tabs defaultValue="general">` para controlado: `<Tabs value={activeTab} onValueChange={setActiveTab}>`
2. Adicionar estado `activeTab` com valor inicial `"general"`
3. Substituir `<TabsList>` por uma `div` com flex contendo:
   - 3 `DropdownMenu` (Estabelecimento, Capacidade, Regras) — cada trigger styled como tab, mostrando `"Grupo · Item ativo"` quando item do grupo está selecionado
   - 1 botão direto para Comunicação (sem dropdown, só 1 item)
   - 2 botões diretos para Garantia e Conta
4. Cada `DropdownMenuItem` chama `setActiveTab(value)` ao clicar
5. Remover `overflow-x-auto` e `flex-nowrap` — não é mais necessário
6. Todos os `<TabsContent>` permanecem inalterados

### Labels dos items dentro dos dropdowns

| Value | Label |
|---|---|
| general | Geral |
| hours | Horários |
| environments | Ambientes |
| tables | Mesas |
| reservations | Reservas |
| blocks | Bloqueios |

### Comportamento visual
- Tab-grupo ativa: fundo `bg-background shadow-sm` (mesmo estilo do TabsTrigger ativo)
- Tab-grupo inativa: sem fundo, texto `text-muted-foreground`
- Nome exibido: `"Estabelecimento · Geral"` quando general está ativo, apenas `"Estabelecimento"` quando nenhum item do grupo está ativo

### Escopo negativo confirmado
- Nenhum formulário, campo ou lógica interna alterado
- Nenhuma nova seção criada
- Nenhuma chamada ao backend modificada

