

## Plano: Mover barra de credibilidade para logo após o Hero (seção 2) com novos dados

### Mudanças

#### 1. Atualizar dados do `proofPoints` (linha ~118-123)

Trocar para:
```typescript
const proofPoints = [
  { value: "−70%", label: "Redução em no-shows" },
  { value: "5 min", label: "Para configurar com IA" },
  { value: "3x", label: "Ticket médio em experiências" },
  { value: "100%", label: "Dados pertencem a você" },
];
```

#### 2. Mover a seção "PROVA SOCIAL / NÚMEROS" (linhas ~475-494)

- Remover de sua posição atual (entre CTA Fundadores e Como Funciona)
- Inserir logo após o fechamento da seção Hero (após linha ~187), antes da seção "PROBLEMA"

### Arquivo alterado

| Arquivo | Mudança |
|---|---|
| `src/pages/Index.tsx` | Atualizar `proofPoints` + mover seção para posição 2 |

