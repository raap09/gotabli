

## Plano: Atualizar Hero Section da página principal

### Mudanças no arquivo `src/pages/Index.tsx`

**Seção Hero (linhas 133-189)** sera reescrita com:

1. **Badge**: Trocar texto de "Plataforma para bares e restaurantes" para "Plataforma de Inteligência Operacional para Restaurantes e Bares"

2. **H1**: Trocar headline atual para: "Seu restaurante está cheio — ou apenas ocupado?"

3. **Subheadline**: Trocar para: "O GoTabli transforma mesas em métricas, reservas em previsibilidade e decisões no feeling em estratégia baseada em dados. Feito para o Brasil. Construído para crescer com você."

4. **CTA Principal**: Texto do botão muda para "Começar agora — 14 dias grátis" (remove o ícone UtensilsCrossed, mantém estilo `size="lg"` com link para `/register-restaurant` ou `/admin` conforme lógica existente)

5. **Microcopy**: Trocar para "Sem cartão de crédito. Configure em menos de 5 minutos. Cancele quando quiser."

6. **CTA Secundário**: Adicionar um segundo botão `variant="outline"` com texto "Ver uma demonstração →" (link placeholder `#demo` por enquanto, pode ser atualizado depois com URL de vídeo)

7. **Links abaixo**: Manter os dois links existentes ("Já tem conta? Entrar" e "Sou cliente e quero reservar →") — já estão conforme o briefing

### Arquivo alterado

| Arquivo | Mudança |
|---|---|
| `src/pages/Index.tsx` | Reescrever conteúdo da seção Hero (linhas ~147-186) |

Nenhuma mudança estrutural, apenas conteúdo textual e adição do botão secundário de demo.

