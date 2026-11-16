# Taxa GoTabli de R$ 10 por ingresso (experiências pré-pagas)

## Exemplo refeito (ingresso de R$ 180)

Stripe estimada: 3,99% + R$ 0,39 sobre o valor cobrado.

| Opção escolhida pelo restaurante | Cliente paga | Stripe (~) | GoTabli | Restaurante recebe (~) |
|---|---|---|---|---|
| Restaurante absorve a taxa | R$ 180,00 | R$ 7,57 | R$ 10,00 | R$ 162,43 |
| Cliente paga a taxa | R$ 190,00 | R$ 7,97 | R$ 10,00 | R$ 172,03 |

Exemplo para 30 ingressos: absorvendo, restaurante recebe ~R$ 4.873; repassando, ~R$ 5.161.

## O que muda
1. Cada experiência ganha a opção "Quem paga a taxa GoTabli (R$ 10 por ingresso)": **Restaurante** (padrão) ou **Cliente**.
2. Se "Cliente": a página de compra mostra "Taxa de serviço R$ 10 × N pessoas" e soma ao total.
3. O painel de vendas da experiência mostra, por compra: valor bruto, taxa GoTabli e valor líquido do restaurante.
4. Em reembolso total, a taxa GoTabli é devolvida junto (Stripe não devolve a dela).

## Ponto de atenção
Hoje todo o dinheiro entra na conta Stripe da GoTabli e o repasse ao restaurante é feito fora do sistema. Este plano registra e calcula a taxa e o líquido para o repasse; não cria repasse automático (isso exigiria Stripe Connect, projeto separado).

## Detalhes técnicos
- Migração: `experiences.platform_fee_payer text not null default 'restaurant'` (check restaurant|guest); `experience_bookings.platform_fee_cents int not null default 0`.
- Constante única `PLATFORM_FEE_PER_TICKET_CENTS = 1000` no edge function `create-experience-checkout` (valor calculado no servidor).
- Checkout: se payer = guest, adiciona line item "Taxa de serviço GoTabli" (1000 × people_count); grava `platform_fee_cents = 1000 × people_count` sempre.
- UI: seletor no formulário de experiência; linha de taxa no resumo público; colunas no painel de reservas da experiência.
- Teste: cálculo de taxa (R$ 10 × pessoas) e total para cliente nos dois modos.
- Salvar em memória: taxa GoTabli R$ 10 fixo por ingresso, pagador escolhido por experiência.
