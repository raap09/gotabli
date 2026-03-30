

## Mapeamento Completo de Funcionalidades — GoTabli (DOCX)

### Objetivo
Gerar um documento DOCX profissional e estruturado com todas as funcionalidades do GoTabli, baseado na análise real do código-fonte, pronto para uso em marketing, vendas e treinamento.

### Estrutura do Documento

**Capa**: GoTabli — Mapeamento de Funcionalidades do Produto

**10 Blocos Funcionais** (identificados no código):

1. **Reservas Online** — Link público, fluxo mobile-first 2 etapas, seleção de data/horário/pessoas, preferência de ambiente, confirmação automática ou manual, limite de pessoas por reserva
2. **Agenda Operacional** — Visão semanal/mensal, KPIs em tempo real (pessoas hoje, confirmadas, pendentes, ocupação %), confirmação em lote, check-in, no-show, edição de reservas, busca por nome/telefone
3. **Fila de Espera Inteligente** — Página pública self-service com QR Code, 3 algoritmos de prioridade (FIFO, Balanced, Max Occupancy), scoring inteligente de sugestões por mesa, realtime via WebSocket, notificações WhatsApp/Email
4. **Experiências Gastronômicas** — Catálogo visual, experiências fechadas ou add-ons, pré-pagamento via Stripe, controle de capacidade por data, dias/horários/ambientes específicos, precificação por pessoa ou reserva
5. **Comunicação Automatizada** — E-mail e WhatsApp integrados, lembretes informativos ou confirmativos, antecedência livre (qualquer hora), notificação ao admin de nova reserva, notificação de cancelamento
6. **Taxa de Reserva Garantida** — Pré-autorização Stripe (hold), captura automática em no-show, estorno em cancelamento, liberação no check-in, regras condicionais (fins de semana, horário de pico, grupos, datas, ambientes), modo teste
7. **CRM Operacional** — Sincronização automática por telefone, métricas de fidelidade (visitas, taxa no-show), tags personalizadas, notas internas, histórico de comunicações, preferência de ambiente
8. **Analytics e Relatórios** — Períodos diário/semanal/mensal/custom, taxa de ocupação por modo, heatmap de reservas, relatório financeiro de garantias, analytics de experiências, tendências comparativas
9. **Cardápio Digital** — Categorias e itens com preços, QR Code para impressão, link público dedicado, controle de visibilidade, analytics de visualização
10. **Gestão e Onboarding** — Agente de IA conversacional (8 passos), 3 modos de operação (mesas/ambientes/estabelecimento), horários com 2 períodos, bloqueios de data/horário, ambientes com capacidade, assinaturas e add-ons

**Para cada funcionalidade**: Nome, O que é, Problema que resolve, Como funciona, Valor para o restaurante, Diferencial competitivo, Uso de tecnologia, Oportunidade de monetização

**Seção Final**: 5 maiores diferenciais, GoTabli vs WhatsApp, GoTabli vs concorrentes (GetIn/SevenRooms)

### Implementação Técnica
- Gerar via `docx-js` (Node.js)
- Formatação profissional com estilos de heading, tabelas, cores da marca
- Output: `/mnt/documents/gotabli_mapeamento_funcionalidades.docx`
- QA visual obrigatório (conversão PDF → imagens → inspeção)

