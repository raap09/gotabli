import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { useState, useEffect } from "react";
import {
  Search,
  CalendarCheck,
  Star,
  UtensilsCrossed,
  XCircle,
  Users,
  BarChart3,
  Clock,
  CheckCircle2,
  TrendingUp,
  ShieldCheck,
  Smartphone,
  Settings,
  ToggleRight,
  Database,
  BadgeDollarSign,
  Store,
  Zap,
} from "lucide-react";
import { motion } from "framer-motion";
import heroBg from "@/assets/hero-bg.jpg";
import dashboardPreview from "@/assets/dashboard-preview.jpg";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.15, duration: 0.5 },
  }),
};


const faqItems = [
  {
    q: "Quanto tempo leva para começar a receber reservas?",
    a: "Você pode ter seu restaurante configurado e o link público ativo no mesmo dia do cadastro. Com o agente de IA, a configuração leva em média 5 minutos. Sem IA, você configura manualmente no seu tempo.",
  },
  {
    q: "Preciso trocar meu sistema atual para usar o GoTabli?",
    a: "Não. O GoTabli é a nova base da sua operação — mais completa e mais inteligente. Se você usa WhatsApp ou planilha hoje, o GoTabli substitui completamente sem perda de dados históricos que você queira importar.",
  },
  {
    q: "O WhatsApp está incluído na comunicação automatizada?",
    a: "Sim. O GoTabli envia notificações automáticas por WhatsApp e e-mail — confirmações, lembretes e cancelamentos pelos dois canais, incluídos no plano base. O lembrete confirmativo, com link para o cliente confirmar ou cancelar diretamente pelo WhatsApp, também está incluso.",
  },
  {
    q: "Meus dados de clientes ficam comigo?",
    a: "Sempre. Seus dados nunca são compartilhados com terceiros ou marketplaces. O GoTabli não é um intermediário — é uma ferramenta sua. Em conformidade total com a LGPD.",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Sim. Não há fidelidade mínima nem multa de cancelamento. Se decidir sair, você recebe seus dados exportados. Mas a maioria dos restaurantes fica porque os resultados aparecem nos primeiros 30 dias.",
  },
  {
    q: "O que acontece com a Taxa de Garantia se o cliente cancelar no prazo?",
    a: "O valor pré-autorizado é liberado automaticamente, sem nenhuma ação manual sua. O ciclo completo é automático: hold na reserva, liberação no check-in ou cancelamento dentro do prazo, captura automática no no-show.",
  },
  {
    q: "Funciona para bar com alta rotatividade?",
    a: "Sim. O GoTabli tem 3 modos operacionais: controle por mesas individuais, por ambientes ou pelo estabelecimento como um todo. Você escolhe o que faz mais sentido para o seu formato de operação — seja fine dining ou bar com alta rotatividade.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(faqJsonLd);
    script.id = "faq-jsonld";
    document.head.appendChild(script);
    return () => {
      const el = document.getElementById("faq-jsonld");
      if (el) el.remove();
    };
  }, []);

  return (
    <section style={{ backgroundColor: "#F8F4EF" }} className="py-20">
      <div className="mx-auto max-w-[720px] px-6">
        <motion.div className="text-center" initial="hidden" whileInView="visible" viewport={{ once: true }}>
          <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: "0.18em", color: "#D84315" }}>
            Perguntas Frequentes
          </motion.p>
          <motion.h2 custom={1} variants={fadeUp} className="mx-auto mb-14 font-serif text-[40px] font-bold leading-tight" style={{ color: "#1C1C1C" }}>
            Tudo que você precisa saber antes de decidir
          </motion.h2>
        </motion.div>

        <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }}>
          {faqItems.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <motion.div
                key={i}
                custom={i}
                variants={fadeUp}
                className="mb-2 overflow-hidden rounded-xl"
                style={{ backgroundColor: "#FFFFFF", border: "0.5px solid #E8E0D8" }}
              >
                <button
                  className="flex w-full cursor-pointer items-center justify-between px-6 py-5 text-left"
                  onClick={() => setOpenIndex(isOpen ? -1 : i)}
                >
                  <span className="text-[15px] font-semibold" style={{ color: "#1C1C1C" }}>
                    {item.q}
                  </span>
                  <span className="ml-4 shrink-0 text-[20px] font-light" style={{ color: "#D84315" }}>
                    {isOpen ? "−" : "+"}
                  </span>
                </button>
                <div
                  style={{
                    maxHeight: isOpen ? 300 : 0,
                    transition: "max-height 0.25s ease",
                    overflow: "hidden",
                  }}
                >
                  <div className="px-6 pb-5">
                    <div style={{ borderTop: "0.5px solid #E8E0D8", margin: "0 0 16px 0" }} />
                    <p className="text-[14px]" style={{ color: "#777777", lineHeight: 1.8 }}>
                      {item.a}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}

const problems = [
  {
    icon: XCircle,
    title: "Mesas ociosas",
    description: "Cada mesa vazia na sexta ou sábado representa R$150–400 que não volta.",
  },
  {
    icon: Users,
    title: "No-show recorrente",
    description: "Restaurantes premium perdem até 15% da receita mensal. Sem aviso, sem penalidade.",
  },
  {
    icon: Clock,
    title: "Caos operacional",
    description: "Equipe subdimensionada, fila sem controle, overbooking. O pico virou sinônimo de estresse.",
  },
  {
    icon: BarChart3,
    title: "Decisões no feeling",
    description: "Sem dados de ocupação real, você não sabe onde perde dinheiro, só sente que perde.",
  },
];

const solutions = [
  {
    icon: CalendarCheck,
    title: "Agenda inteligente em tempo real",
    description: "Visualize todas as reservas por horário e ambiente em um único painel. Evite conflitos, maximize horários de pico e mantenha controle total da operação.",
  },
  {
    icon: ShieldCheck,
    title: "Redução automática de no-show",
    description: "Confirmações automáticas e regras configuráveis ajudam a reduzir até 70% das faltas, protegendo sua receita.",
  },
  {
    icon: TrendingUp,
    title: "Mais ocupação com marketplace integrado",
    description: "Seu bar ou restaurante aparece para novos clientes que já estão buscando onde reservar.",
  },
  {
    icon: BarChart3,
    title: "Dados para decisões mais lucrativas",
    description: "Acompanhe taxa de comparecimento, horários de maior demanda e padrões de reserva para ajustar estratégia e aumentar faturamento.",
  },
];

const differentials = [
  {
    icon: Settings,
    title: "Controle total das regras",
    description: "Defina horários, limites, tolerância e políticas de confirmação do seu jeito.",
  },
  {
    icon: ToggleRight,
    title: "Aprovação manual opcional",
    description: "Escolha se deseja aprovar reservas manualmente ou automaticamente.",
  },
  {
    icon: Database,
    title: "Dados pertencem ao estabelecimento",
    description: "Informações dos clientes ficam com você, não com intermediários.",
  },
  {
    icon: BadgeDollarSign,
    title: "Sem taxas abusivas por reserva",
    description: "Cresça sua ocupação sem comprometer sua margem.",
  },
  {
    icon: Store,
    title: "Ideal para bares e restaurantes",
    description: "Funciona tanto para reservas formais quanto para operações com alta rotatividade.",
  },
  {
    icon: Zap,
    title: "Implementação em minutos",
    description: "Configure seu estabelecimento e comece a receber reservas rapidamente.",
  },
];

const proofPoints = [
  { value: "−70%", label: "Redução em no-shows" },
  { value: "5 min", label: "Para configurar com IA" },
  { value: "3x", label: "Ticket médio em experiências" },
  { value: "100%", label: "Dados pertencem a você" },
];

const Index = () => {
  const { user } = useAuth();
  const { hasRestaurant } = useUserRestaurant();
  const restaurantLink = user && hasRestaurant ? "/admin" : "/register-restaurant";
  const restaurantCTA = user && hasRestaurant ? "Ir para meu painel" : "Cadastrar meu restaurante";

  return (
    <>
      {/* ─── HERO ─── */}
      <section className="relative overflow-hidden py-28 md:py-44">
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-black/65" />

        <div className="container relative z-10">
          <motion.div
            className="mx-auto max-w-3xl text-center"
            initial="hidden"
            animate="visible"
          >
            <motion.div custom={0} variants={fadeUp} className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
              Plataforma de Inteligência Operacional para Restaurantes e Bares
            </motion.div>
            <motion.h1
              custom={1}
              variants={fadeUp}
              className="font-serif text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl"
            >
              Pare de gerenciar reservas. Comece a orquestrar receita.
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-6 text-lg text-white/80 md:text-xl"
            >
              O GoTabli transforma mesas em métricas, reservas em previsibilidade e decisões no feeling em estratégia baseada em dados. Feito para o Brasil. Construído para crescer com você.
            </motion.p>

            <motion.div custom={3} variants={fadeUp} className="mt-10 flex flex-col items-center gap-4">
              <Link to={restaurantLink}>
                <Button size="lg" className="px-10 py-6 text-base">
                  {user && hasRestaurant ? "Ir para meu painel" : "Começar agora — 14 dias grátis"}
                </Button>
              </Link>
              <p className="text-xs text-white/50">
                Sem cartão de crédito. Configure em menos de 5 minutos. Cancele quando quiser.
              </p>
            </motion.div>

            <motion.div custom={4} variants={fadeUp} className="mt-6 flex items-center gap-4 text-sm text-white/60">
              <Link to="/login" className="font-medium text-white/70 underline underline-offset-2 transition-colors hover:text-white">
                Já tem conta? Entrar
              </Link>
              <span className="text-white/30">|</span>
              <Link to="/restaurants" className="font-medium text-white/70 underline underline-offset-2 transition-colors hover:text-white">
                Sou cliente e quero reservar →
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ─── PROVA SOCIAL / NÚMEROS ─── */}
      <section className="border-y border-border/40 bg-secondary/30 py-12">
        <div className="container">
          <div className="grid gap-8 text-center sm:grid-cols-2 lg:grid-cols-4">
            {proofPoints.map((point, i) => (
              <motion.div
                key={point.label}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
              >
                <p className="font-serif text-3xl font-bold text-primary">{point.value}</p>
                <p className="mt-1 text-sm text-muted-foreground">{point.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PROBLEMA ─── */}
      <section className="py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              O custo invisível
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Quanto dinheiro seu bar ou restaurante está deixando na mesa toda semana?
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Pequenos vazamentos operacionais se acumulam. A maioria dos gestores só percebe quando olha o faturamento do mês.
            </motion.p>
          </motion.div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {problems.map((item, i) => (
              <motion.div
                key={item.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center"
              >
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
                  <item.icon className="h-5 w-5 text-destructive" />
                </div>
                <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── POSICIONAMENTO ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              A diferença
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              O GoTabli não é um sistema de reservas.
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Sistemas de reservas contam mesas ocupadas. O GoTabli mede performance e transforma cada dado operacional em decisão estratégica.
            </motion.p>
          </motion.div>

          <div className="mx-auto mt-12 max-w-3xl space-y-4">
            {[
              {
                left: "Você tem 38 reservas hoje",
                right: "Taxa real de ocupação por horário, comparada com a semana anterior",
              },
              {
                left: "Mesa ocupada / livre",
                right: "Horários com desperdício e padrões de pico — identificados automaticamente",
              },
              {
                left: "Confirmações pendentes",
                right: "Receita potencial vs. receita perdida por no-show, com ação automática",
              },
              {
                left: "Nada além disso —",
                right: "Gargalos de mesa, capacidade não aproveitada e onde está o dinheiro",
              },
            ].map((row, i) => (
              <motion.div
                key={i}
                custom={i + 3}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="grid grid-cols-[1fr_48px_1fr] items-stretch"
              >
                {/* Left — outros sistemas */}
                <div className="flex flex-col justify-center rounded-l-xl border border-r-0 bg-muted/30 px-6 py-5">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">Outros sistemas</p>
                  <p className="text-sm text-muted-foreground">{row.left}</p>
                </div>

                {/* Center arrow */}
                <div className="flex items-center justify-center text-primary">
                  <span className="text-lg">→</span>
                </div>

                {/* Right — GoTabli */}
                <div className="flex flex-col justify-center rounded-r-xl border border-l-0 border-l-primary bg-card px-6 py-5" style={{ borderLeftWidth: '3px', borderLeftColor: 'hsl(var(--primary))' }}>
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-primary">GoTabli mostra</p>
                  <p className="text-sm font-medium">{row.right}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Nota de fechamento */}
          <motion.div
            custom={7}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mx-auto mt-10 flex max-w-2xl items-start gap-3 text-sm text-muted-foreground italic"
          >
            <span className="mt-0.5 inline-block h-2 w-2 shrink-0 rounded-full bg-primary" />
            <p>Mesa → métrica. Reserva → receita potencial. Ocupação → estratégia. GoTabli não organiza reservas — organiza receita.</p>
          </motion.div>
        </div>
      </section>

      {/* ─── AS 3 CAMADAS ─── */}
      <section className="py-20">
        <div className="mx-auto max-w-[1100px] px-6">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p
              custom={0}
              variants={fadeUp}
              className="mb-3 text-[11px] font-semibold uppercase"
              style={{ letterSpacing: '0.18em', color: '#D84315' }}
            >
              A plataforma
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-[40px] font-bold leading-tight" style={{ color: '#1C1C1C' }}>
              Uma plataforma que cresce com a sua operação
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mx-auto mt-3 max-w-[560px] text-base" style={{ color: '#777777', marginBottom: '56px' }}>
              Você entra pelo operacional e evolui naturalmente para inteligência e crescimento. Cada camada amplifica o valor da anterior.
            </motion.p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={3}
            className="relative grid gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]"
          >
            {/* Card 1 — Operacional */}
            <div className="rounded-2xl bg-white p-8" style={{ borderTop: '4px solid #D84315' }}>
              <p className="text-[13px] font-semibold" style={{ color: '#D84315' }}>01</p>
              <h3 className="mt-1 font-serif text-[22px] font-bold" style={{ color: '#1C1C1C' }}>Operacional</h3>
              <p className="mb-5 text-[13px]" style={{ color: '#999999' }}>A base da operação diária</p>
              <ul className="space-y-1 text-[14px] leading-[2]" style={{ color: '#444444' }}>
                {['Reservas Online', 'Agenda Operacional', 'Fila de Espera Inteligente', 'Cardápio Digital'].map((item) => (
                  <li key={item}><span style={{ color: '#D84315' }}>•</span> {item}</li>
                ))}
              </ul>
            </div>

            {/* Arrow 1 */}
            <div className="hidden items-center justify-center md:flex" style={{ color: '#CCCCCC', fontSize: '20px' }}>→</div>
            <div className="flex items-center justify-center md:hidden" style={{ color: '#CCCCCC', fontSize: '20px' }}>↓</div>

            {/* Card 2 — Inteligência */}
            <div className="rounded-2xl bg-white p-8" style={{ borderTop: '4px solid #7B3F00' }}>
              <p className="text-[13px] font-semibold" style={{ color: '#7B3F00' }}>02</p>
              <h3 className="mt-1 font-serif text-[22px] font-bold" style={{ color: '#1C1C1C' }}>Inteligência</h3>
              <p className="mb-5 text-[13px]" style={{ color: '#999999' }}>Dados que orientam decisões</p>
              <ul className="space-y-1 text-[14px] leading-[2]" style={{ color: '#444444' }}>
                {['Analytics e Relatórios', 'CRM Operacional', 'Comunicação Automatizada'].map((item) => (
                  <li key={item}><span style={{ color: '#7B3F00' }}>•</span> {item}</li>
                ))}
              </ul>
            </div>

            {/* Arrow 2 */}
            <div className="hidden items-center justify-center md:flex" style={{ color: '#CCCCCC', fontSize: '20px' }}>→</div>
            <div className="flex items-center justify-center md:hidden" style={{ color: '#CCCCCC', fontSize: '20px' }}>↓</div>

            {/* Card 3 — Crescimento */}
            <div className="rounded-2xl bg-white p-8" style={{ borderTop: '4px solid #4E342E' }}>
              <p className="text-[13px] font-semibold" style={{ color: '#4E342E' }}>03</p>
              <h3 className="mt-1 font-serif text-[22px] font-bold" style={{ color: '#1C1C1C' }}>Crescimento</h3>
              <p className="mb-5 text-[13px]" style={{ color: '#999999' }}>Receita e conversão avançadas</p>
              <ul className="space-y-1 text-[14px] leading-[2]" style={{ color: '#444444' }}>
                {['Experiências Gastronômicas', 'Taxa de Reserva Garantida', 'Onboarding com Agente de IA'].map((item) => (
                  <li key={item}><span style={{ color: '#4E342E' }}>•</span> {item}</li>
                ))}
              </ul>
            </div>
          </motion.div>

          {/* Nota de rodapé */}
          <motion.p
            custom={4}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mt-8 text-center text-[13px] italic"
            style={{ color: '#999999' }}
          >
            Tudo incluído no plano base de R$197/mês — exceto Taxa de Garantia (add-on R$67/mês) e Cardápio Digital (add-on R$37/mês).
          </motion.p>
        </div>
      </section>

      {/* ─── OS 5 DIFERENCIAIS ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="mx-auto max-w-[1100px] px-6">
          <motion.div
            className="mx-auto max-w-[700px] text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              Diferenciais
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-[38px] font-bold leading-tight" style={{ marginBottom: '56px', color: '#1C1C1C' }}>
              Por que restaurantes que testaram outros sistemas ficam com o GoTabli
            </motion.h2>
          </motion.div>

          {/* Row 1 — 3 cards */}
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Onboarding com Agente de IA',
                badge: 'único no Brasil',
                body: 'Configure seu restaurante inteiro em 5 minutos. Nosso agente de IA conduz você por 8 etapas em linguagem natural — horários, mesas, políticas, mensagens automáticas. Sem manual. Sem treinamento.',
                impact: 'Setup em horas nos concorrentes → 5 minutos no GoTabli',
              },
              {
                num: '02',
                title: 'Fila de Espera com Scoring Inteligente',
                body: 'Não é uma lista de espera. É um sistema de otimização de ocupação em tempo real. 3 algoritmos configuráveis + scoring automático que sugere qual cliente acomodar com base em tamanho de grupo, tempo de espera e preferência de ambiente.',
                impact: 'Redução de 40% na desistência de fila. Conversão automática em reserva com check-in.',
              },
              {
                num: '03',
                title: 'Taxa de Garantia com Ciclo Automatizado',
                body: 'No-show custa R$150–300 por mesa vazia. A Taxa de Garantia faz pré-autorização do cartão, libera automaticamente no check-in e captura automaticamente no no-show. Com regras condicionais: só fins de semana, só grupos grandes, só determinados ambientes.',
                impact: 'Redução de até 80% nos no-shows. Receita recuperada em mesas que antes ficavam vazias.',
              },
            ].map((card, i) => (
              <motion.div
                key={card.num}
                custom={i + 2}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-2xl p-8"
                style={{ backgroundColor: '#FFFFFF', borderLeft: '4px solid #D84315' }}
              >
                <p className="mb-3 text-[11px] font-semibold" style={{ letterSpacing: '0.12em', color: '#D84315' }}>{card.num}</p>
                <h3 className="mb-2 text-[18px] font-semibold" style={{ color: '#1C1C1C' }}>{card.title}</h3>
                {card.badge && (
                  <span className="mb-4 inline-block rounded-full px-[10px] py-[3px] text-[10px] font-semibold text-white" style={{ backgroundColor: '#D84315' }}>
                    {card.badge}
                  </span>
                )}
                <p className="mt-4 text-[14px] leading-[1.7]" style={{ color: '#666666', marginBottom: '20px' }}>{card.body}</p>
                <div style={{ borderTop: '0.5px solid #E0E0E0', margin: '20px 0' }} />
                <p className="text-[13px] font-medium" style={{ color: '#1C1C1C' }}>{card.impact}</p>
              </motion.div>
            ))}
          </div>

          {/* Row 2 — 2 cards centralized */}
          <div className="mt-4 flex flex-col items-center justify-center gap-4 md:flex-row">
            {[
              {
                num: '04',
                title: 'Experiências Gastronômicas com Pré-Pagamento',
                body: 'Jantares harmonizados, menus degustação, eventos exclusivos — com catálogo visual, pré-pagamento via Stripe e controle de capacidade por data. O cliente escolhe a experiência antes da data, não o contrário.',
                impact: 'Ticket médio até 3x maior. Receita antecipada garantida. No-shows zerados em eventos premium.',
              },
              {
                num: '05',
                title: 'Lembrete Confirmativo',
                badge: 'não apenas informativo',
                body: 'A maioria dos sistemas envia lembretes. GoTabli envia lembretes com link de confirmação ou cancelamento embutido — e rastreia a resposta. Antecedência configurável em qualquer número de horas.',
                impact: 'Redução de até 35% nos no-shows com lembretes confirmativos. Zero trabalho manual.',
              },
            ].map((card, i) => (
              <motion.div
                key={card.num}
                custom={i + 5}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="w-full max-w-[360px] rounded-2xl p-8"
                style={{ backgroundColor: '#FFFFFF', borderLeft: '4px solid #D84315' }}
              >
                <p className="mb-3 text-[11px] font-semibold" style={{ letterSpacing: '0.12em', color: '#D84315' }}>{card.num}</p>
                <h3 className="mb-2 text-[18px] font-semibold" style={{ color: '#1C1C1C' }}>{card.title}</h3>
                {card.badge && (
                  <span className="mb-4 inline-block rounded-full px-[10px] py-[3px] text-[10px] font-semibold text-white" style={{ backgroundColor: '#D84315' }}>
                    {card.badge}
                  </span>
                )}
                <p className="mt-4 text-[14px] leading-[1.7]" style={{ color: '#666666', marginBottom: '20px' }}>{card.body}</p>
                <div style={{ borderTop: '0.5px solid #E0E0E0', margin: '20px 0' }} />
                <p className="text-[13px] font-medium" style={{ color: '#1C1C1C' }}>{card.impact}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── COMO FUNCIONA ─── */}
      <section className="py-20" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="mx-auto max-w-[1100px] px-6">
          <motion.div
            className="text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              Começando
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="mx-auto font-serif text-[40px] font-bold leading-tight" style={{ color: '#1C1C1C' }}>
              Comece a receber reservas ainda hoje
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mx-auto mt-3 text-[16px]" style={{ color: '#777777', marginBottom: '64px' }}>
              Sem implantação demorada. Sem consultoria cara. Sem treinamento de equipe.
            </motion.p>
          </motion.div>

          {/* Steps grid */}
          <div className="relative grid gap-12 md:grid-cols-3 md:gap-0">
            {/* Dashed connector lines - desktop only */}
            <div className="absolute left-0 right-0 top-[24px] z-0 hidden md:block">
              <div className="mx-auto flex items-center justify-center">
                <div className="w-1/3" />
                <div className="w-1/3" style={{ borderTop: '1.5px dashed #E0D8D0' }} />
                <div className="w-1/3" />
              </div>
            </div>
            <div className="absolute left-0 right-0 top-[24px] z-0 hidden md:block">
              <div className="mx-auto grid grid-cols-3">
                <div />
                <div style={{ borderTop: '1.5px dashed #E0D8D0', marginLeft: '24px', marginRight: '24px', marginTop: '0px' }} />
                <div />
              </div>
            </div>

            {/* Proper connector: spans from circle 1 center to circle 3 center */}
            <div className="absolute top-[23px] z-0 hidden md:block" style={{ left: 'calc(16.666% )', right: 'calc(16.666%)', borderTop: '1.5px dashed #E0D8D0' }} />

            {/* Step 1 */}
            <motion.div
              className="relative z-10 text-center"
              custom={3}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <div className="mx-auto mb-6 flex h-[48px] w-[48px] items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ backgroundColor: '#D84315' }}>
                1
              </div>
              <h3 className="mb-3 text-[18px] font-semibold" style={{ color: '#1C1C1C' }}>Cadastre seu estabelecimento</h3>
              <p className="text-[14px] leading-[1.7]" style={{ color: '#777777' }}>
                Crie sua conta em menos de 2 minutos. Sem cartão de crédito. Sem compromisso.
              </p>
            </motion.div>

            {/* Step 2 */}
            <motion.div
              className="relative z-10 text-center"
              custom={4}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <div className="mx-auto mb-6 flex h-[48px] w-[48px] items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ backgroundColor: '#D84315' }}>
                2
              </div>
              <h3 className="mb-3 text-[18px] font-semibold" style={{ color: '#1C1C1C' }}>Configure com o Agente de IA</h3>
              <p className="text-[14px] leading-[1.7]" style={{ color: '#777777' }}>
                Nossa IA pergunta, você responde em linguagem natural. 8 etapas, 5 minutos. Ou configure manualmente — você escolhe.
              </p>
              <span className="mt-4 inline-block rounded-full px-[14px] py-[4px] text-[12px] font-semibold" style={{ backgroundColor: '#FFF0EB', color: '#D84315' }}>
                5 min com IA
              </span>
            </motion.div>

            {/* Step 3 */}
            <motion.div
              className="relative z-10 text-center"
              custom={5}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
            >
              <div className="mx-auto mb-6 flex h-[48px] w-[48px] items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ backgroundColor: '#D84315' }}>
                3
              </div>
              <h3 className="mb-3 text-[18px] font-semibold" style={{ color: '#1C1C1C' }}>Comece a receber reservas</h3>
              <p className="text-[14px] leading-[1.7]" style={{ color: '#777777' }}>
                Compartilhe seu link público personalizado. Seu painel já está operacional. Você pode começar no mesmo dia.
              </p>
            </motion.div>
          </div>

          {/* Closing line + CTA */}
          <div className="mt-12 text-center">
            <p className="text-[15px] font-medium" style={{ color: '#1C1C1C' }}>
              Você pode começar no mesmo dia.
            </p>
            <a href="/signup">
              <button className="mt-4 cursor-pointer rounded-lg border-none px-8 py-[14px] text-[15px] font-semibold text-white transition-opacity hover:opacity-90" style={{ backgroundColor: '#D84315' }}>
                Criar minha conta grátis
              </button>
            </a>
            <p className="mt-2 text-[12px]" style={{ color: '#AAAAAA' }}>
              Sem cartão de crédito. Configure em 5 minutos.
            </p>
          </div>
        </div>
      </section>

      {/* ─── PREVIEW DO SISTEMA ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              O sistema
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Veja sua operação em tempo real
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Visualize mesas, reservas confirmadas, cancelamentos e ocupação futura em um único painel simples e intuitivo.
            </motion.p>
          </motion.div>

          <motion.div
            custom={3}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mx-auto mt-12 max-w-3xl overflow-hidden rounded-xl border bg-card shadow-lg"
          >
            <img
              src={dashboardPreview}
              alt="Painel de gestão de reservas do GoTabli mostrando agenda em tempo real"
              className="w-full"
              loading="lazy"
            />
          </motion.div>

          <motion.div
            custom={4}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mx-auto mt-8 max-w-2xl"
          >
            <ul className="flex flex-col items-center gap-3 text-sm text-muted-foreground sm:flex-row sm:justify-center sm:gap-6">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Visualização por horário e ambiente
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Status de confirmação em tempo real
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Controle de capacidade e ocupação futura
              </li>
            </ul>
          </motion.div>

          <motion.div
            custom={5}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mt-8 text-center"
          >
            <Link to={restaurantLink}>
              <Button variant="outline" size="lg" className="gap-2">
                <Eye className="h-4 w-4" />
                Ver demonstração do sistema
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* ─── PREÇO TRANSPARENTE ─── */}
      <section className="py-20" style={{ backgroundColor: '#FFFFFF' }}>
        <div className="mx-auto max-w-[1100px] px-6">
          <motion.div
            className="text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              Investimento
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="mx-auto font-serif text-[40px] font-bold leading-tight" style={{ color: '#1C1C1C' }}>
              Preço fixo. Sem surpresa. Sem comissão por reserva.
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mx-auto mt-3 max-w-[540px] text-[16px]" style={{ color: '#777777', marginBottom: '40px' }}>
              Você paga uma assinatura mensal previsível. Nenhum percentual vai embora a cada reserva.
            </motion.p>
          </motion.div>

          {/* Grid: Plano Base + Add-ons */}
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr]" style={{ alignItems: 'start' }}>

            {/* Card Plano Base */}
            <motion.div
              className="rounded-2xl p-10"
              style={{ backgroundColor: '#FFFFFF', border: '1.5px solid #D84315' }}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              custom={3}
            >
              <span className="mb-5 inline-block rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white" style={{ backgroundColor: '#D84315', letterSpacing: '0.12em' }}>
                Plano Base
              </span>

              <div className="flex items-baseline gap-1">
                <span className="text-[64px] font-extrabold leading-none" style={{ color: '#1C1C1C' }}>R$197</span>
                <span className="text-[18px] font-normal" style={{ color: '#AAAAAA' }}>/mês</span>
              </div>
              <p className="mt-2 text-[13px]" style={{ color: '#AAAAAA', marginBottom: '32px' }}>
                14 dias grátis para começar · Sem cartão de crédito
              </p>

              <div style={{ borderTop: '0.5px solid #E8E0D8', marginBottom: '28px' }} />

              <p className="mb-4 text-[12px] font-semibold uppercase" style={{ letterSpacing: '0.1em', color: '#AAAAAA' }}>
                O que está incluso:
              </p>

              <ul className="flex flex-col gap-3">
                {[
                  'Reservas Online com link público personalizado',
                  'Agenda Operacional com KPIs em tempo real',
                  'Analytics e Relatórios',
                  'CRM Operacional construído automaticamente',
                  'Comunicação Automatizada por e-mail e WhatsApp',
                  'Fila de Espera Inteligente com QR Code e scoring',
                  'Experiências Gastronômicas + pré-pagamento Stripe',
                  'Onboarding com Agente de IA conversacional',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2 text-[14px]" style={{ color: '#444444' }}>
                    <span className="mt-0.5 text-[14px] font-bold" style={{ color: '#D84315' }}>✓</span>
                    {item}
                  </li>
                ))}
              </ul>

              <div style={{ borderTop: '0.5px solid #E8E0D8', margin: '28px 0' }} />

              <a href="/signup" className="block">
                <button className="w-full cursor-pointer rounded-lg border-none py-4 text-[15px] font-semibold text-white transition-opacity hover:opacity-90" style={{ backgroundColor: '#D84315' }}>
                  Começar 14 dias grátis
                </button>
              </a>
              <p className="mt-2.5 text-center text-[12px]" style={{ color: '#AAAAAA' }}>
                Sem cartão. Cancele quando quiser.
              </p>
            </motion.div>

            {/* Add-ons */}
            <div className="flex flex-col gap-4">
              {/* Add-on 1 */}
              <motion.div
                className="rounded-xl p-7"
                style={{ backgroundColor: '#FFFFFF', border: '0.5px solid #E8E0D8' }}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={4}
              >
                <p className="text-[10px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#D84315' }}>ADD-ON</p>
                <h4 className="my-1.5 text-[16px] font-semibold" style={{ color: '#1C1C1C' }}>Taxa de Reserva Garantida</h4>
                <div className="flex items-baseline gap-1">
                  <span className="text-[32px] font-bold leading-none" style={{ color: '#1C1C1C' }}>R$67</span>
                  <span className="text-[14px]" style={{ color: '#AAAAAA' }}>/mês</span>
                </div>
                <span className="mt-2 inline-block rounded-full px-2.5 py-[3px] text-[11px] font-semibold" style={{ backgroundColor: '#FFF0EB', color: '#D84315' }}>
                  7 dias grátis
                </span>
                <div style={{ borderTop: '0.5px solid #E8E0D8', margin: '16px 0' }} />
                <p className="text-[13px] leading-relaxed" style={{ color: '#777777' }}>
                  Pré-autorização de cartão com captura automática no no-show. Reduz até 80% das faltas.
                </p>
              </motion.div>

              {/* Add-on 2 */}
              <motion.div
                className="rounded-xl p-7"
                style={{ backgroundColor: '#FFFFFF', border: '0.5px solid #E8E0D8' }}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={5}
              >
                <p className="text-[10px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#D84315' }}>ADD-ON</p>
                <h4 className="my-1.5 text-[16px] font-semibold" style={{ color: '#1C1C1C' }}>Cardápio Digital</h4>
                <div className="flex items-baseline gap-1">
                  <span className="text-[32px] font-bold leading-none" style={{ color: '#1C1C1C' }}>R$37</span>
                  <span className="text-[14px]" style={{ color: '#AAAAAA' }}>/mês</span>
                </div>
                <div style={{ borderTop: '0.5px solid #E8E0D8', margin: '16px 0' }} />
                <p className="text-[13px] leading-relaxed" style={{ color: '#777777' }}>
                  Cardápio online com QR Code, analytics de visualização por item e atualização instantânea.
                </p>
              </motion.div>

              <p className="mt-2 text-[12px] leading-relaxed" style={{ color: '#AAAAAA' }}>
                Add-ons podem ser contratados e cancelados a qualquer momento, independentemente do plano base.
              </p>
            </div>
          </div>

          {/* Linha de Garantia */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-8">
            {[
              'Contrato mensal · sem fidelidade',
              'Seus dados sempre pertencem a você',
              'Suporte incluso no plano',
            ].map((text) => (
              <div key={text} className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full" style={{ backgroundColor: '#D84315' }} />
                <span className="text-[13px]" style={{ color: '#777777' }}>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── GOTABLI VS ALTERNATIVAS ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="mx-auto max-w-[1100px] px-6">
          <motion.div
            className="text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-3 text-[11px] font-semibold uppercase" style={{ letterSpacing: '0.18em', color: '#D84315' }}>
              Por que trocar
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="mx-auto mb-10 font-serif text-[40px] font-bold leading-tight" style={{ color: '#1C1C1C', maxWidth: 680 }}>
              Você já usa alguma dessas alternativas hoje?
            </motion.h2>
          </motion.div>

          {/* Bloco 1 — GoTabli vs WhatsApp */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="mb-14">
            <motion.p custom={0} variants={fadeUp} className="mb-4 text-[13px] font-semibold uppercase" style={{ letterSpacing: '0.08em', color: '#1C1C1C' }}>
              GoTabli vs WhatsApp
            </motion.p>
            <motion.div custom={1} variants={fadeUp} className="overflow-hidden rounded-xl" style={{ border: '0.5px solid #E8E0D8' }}>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr style={{ backgroundColor: '#F8F4EF' }}>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#AAAAAA', width: '35%' }}>Aspecto</th>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#D84315', width: '32.5%' }}>GoTabli</th>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#AAAAAA', width: '32.5%' }}>WhatsApp</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Controle de capacidade', 'Automático em tempo real', 'Inexistente — risco de overbooking'],
                    ['Dados do cliente', 'CRM automático com histórico completo', 'Perdidos em conversas'],
                    ['No-shows', 'Taxa de garantia + lembrete confirmativo', 'Sem controle possível'],
                    ['Fila de espera', 'QR Code + scoring inteligente', 'Caderno ou memória'],
                    ['Analytics', 'Dashboard com heatmap e tendências', 'Zero dados'],
                    ['Tempo do gestor por dia', '~5 minutos', '2–4 horas'],
                  ].map(([aspecto, gotabli, whatsapp], i) => (
                    <tr key={i} style={{ backgroundColor: i % 2 === 0 ? '#FFFFFF' : '#F8F4EF', borderTop: '0.5px solid #E8E0D8' }}>
                      <td className="py-4 px-5 text-[14px] leading-normal" style={{ fontWeight: 500, color: '#1C1C1C' }}>{aspecto}</td>
                      <td className="py-4 px-5 text-[14px] leading-normal" style={{ fontWeight: 500, color: '#2E7D32' }}>{gotabli}</td>
                      <td className="py-4 px-5 text-[14px] leading-normal" style={{ color: '#AAAAAA' }}>{whatsapp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </motion.div>

          {/* Bloco 2 — GoTabli vs Concorrentes */}
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }}>
            <motion.p custom={0} variants={fadeUp} className="mb-4 text-[13px] font-semibold uppercase" style={{ letterSpacing: '0.08em', color: '#1C1C1C' }}>
              GoTabli vs Concorrentes
            </motion.p>
            <motion.div custom={1} variants={fadeUp} className="overflow-hidden rounded-xl" style={{ border: '0.5px solid #E8E0D8' }}>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr style={{ backgroundColor: '#F8F4EF' }}>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#AAAAAA', width: '28%' }}>Feature</th>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#D84315', width: '24%' }}>GoTabli</th>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#AAAAAA', width: '24%' }}>GetIn</th>
                    <th className="py-3.5 px-5 text-[11px] font-bold uppercase" style={{ letterSpacing: '0.12em', color: '#AAAAAA', width: '24%' }}>SevenRooms</th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    ['Onboarding com IA', '✓ Agente conversacional', '✗ Wizard manual', '✗ Setup complexo e demorado'],
                    ['Fila inteligente', '✓ 3 algoritmos + scoring', '△ FIFO básico', '✗ Básica'],
                    ['Taxa de garantia condicional', '✓ Regras granulares e automáticas', '△ No-show limitado', '△ Valor fixo apenas'],
                    ['Experiências gastronômicas', '✓ Catálogo completo + pré-pagamento', '✗ Não disponível', '△ Eventos limitados'],
                    ['Idioma nativo', '✓ pt-BR 100% nativo', '✓ pt-BR nativo', '△ Inglês com tradução parcial'],
                    ['Conformidade LGPD', '✓ Totalmente nativa', '△ Parcial', '△ Baseada em GDPR'],
                    ['Preço inicial', '✓ R$197/mês (melhor custo-benefício)', '✗ Sob consulta (a partir de R$289/mês)', '✗ Sob consulta (muito mais caro)'],
                  ] as [string, string, string, string][]).map(([feature, gotabli, getin, seven], i) => {
                    const cellColor = (val: string) => {
                      if (val.startsWith('✓')) return { color: '#2E7D32', fontWeight: 500 };
                      if (val.startsWith('✗')) return { color: '#C62828' };
                      if (val.startsWith('△')) return { color: '#F57F17' };
                      return { color: '#AAAAAA' };
                    };
                    return (
                      <tr key={i} style={{ backgroundColor: i % 2 === 0 ? '#FFFFFF' : '#F8F4EF', borderTop: '0.5px solid #E8E0D8' }}>
                        <td className="py-4 px-5 text-[14px] leading-normal" style={{ fontWeight: 500, color: '#1C1C1C' }}>{feature}</td>
                        <td className="py-4 px-5 text-[14px] leading-normal" style={{ fontWeight: 500, color: '#2E7D32' }}>{gotabli}</td>
                        <td className="py-4 px-5 text-[14px] leading-normal" style={cellColor(getin)}>{getin}</td>
                        <td className="py-4 px-5 text-[14px] leading-normal" style={cellColor(seven)}>{seven}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </motion.div>
          </motion.div>

          {/* Nota de rodapé */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            custom={0}
            className="mx-auto mt-12 max-w-[600px] rounded-xl p-5"
            style={{ backgroundColor: '#F8F4EF', borderLeft: '3px solid #D84315' }}
          >
            <p className="text-[14px] italic leading-relaxed" style={{ color: '#444444', lineHeight: 1.7 }}>
              GoTabli foi construído para o Brasil: português nativo, precificação em Reais, conformidade LGPD e integração WhatsApp real — não é uma tradução de produto gringo.
            </p>
          </motion.div>
        </div>
      </section>

      {/* ─── FAQ ─── */}
      <FaqSection />

      {/* ─── EARLY PARTNERS ─── */}
      <section className="relative overflow-hidden border-y border-primary/10 bg-gradient-to-b from-primary/5 via-background to-primary/5 py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.div custom={0} variants={fadeUp} className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <Star className="h-5 w-5 text-primary" />
            </motion.div>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Programa Fundadores GoTabli
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-lg text-muted-foreground">
              Os primeiros bares e restaurantes parceiros terão acesso vitalício gratuito ao plano profissional da plataforma.
            </motion.p>
          </motion.div>

          <motion.div
            custom={3}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mx-auto mt-10 max-w-xl text-center"
          >
            <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
              <p>
                Estamos selecionando até 20 estabelecimentos para participar do Programa Fundadores GoTabli.
              </p>
              <p>
                Os parceiros fundadores terão acesso vitalício gratuito ao plano profissional e participarão ativamente da evolução da plataforma nos primeiros meses.
              </p>
              <p>
                Buscamos bares e restaurantes que queiram organizar suas reservas, reduzir no-show e contribuir com feedback real para aprimorar o sistema.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "Acesso vitalício gratuito ao plano profissional",
                "Prioridade em novas funcionalidades",
                "Destaque no marketplace",
                "Canal direto com os fundadores",
                "Participação ativa na evolução do produto",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-lg border bg-card px-4 py-3 text-left text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  {item}
                </div>
              ))}
            </div>

            <p className="mt-8 text-xs text-muted-foreground">
              O acesso vitalício é destinado a estabelecimentos que utilizarem ativamente a plataforma durante o período inicial.
            </p>

            <Link to="/register-restaurant" className="mt-6 inline-block">
              <Button size="lg" className="gap-2 text-base shadow-md">
                Quero participar do Programa Fundadores
              </Button>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">Sem cartão. Sem compromisso. Vagas limitadas.</p>
          </motion.div>
        </div>
      </section>

      {/* ─── COMO FUNCIONA (passo a passo B2B) ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.h2 custom={0} variants={fadeUp} className="font-serif text-3xl font-bold">
              Comece a organizar suas reservas em poucos minutos
            </motion.h2>
            <motion.p custom={1} variants={fadeUp} className="mt-4 text-muted-foreground">
              Sem complexidade. Sem implantação demorada.
            </motion.p>
          </motion.div>

          <div className="mx-auto mt-12 grid max-w-3xl gap-8 md:grid-cols-3">
            {[
              { step: "1", title: "Cadastre seu estabelecimento", desc: "Crie sua conta gratuitamente em menos de 2 minutos." },
              { step: "2", title: "Configure suas regras", desc: "Defina horários, capacidade, confirmação automática e políticas de tolerância." },
              { step: "3", title: "Comece a receber reservas", desc: "Visualize tudo no painel e tenha controle total da ocupação do seu bar ou restaurante." },
            ].map((item, i) => (
              <motion.div
                key={item.step}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="text-center"
              >
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary font-serif text-lg font-bold text-primary-foreground">
                  {item.step}
                </div>
                <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>

          <motion.p
            custom={4}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mt-10 text-center text-sm text-muted-foreground"
          >
            Você pode começar no mesmo dia.
          </motion.p>
        </div>
      </section>

      {/* ─── CTA FINAL ─── */}
      <section className="py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl rounded-2xl bg-primary p-10 text-center md:p-16"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.h2 custom={0} variants={fadeUp} className="font-serif text-3xl font-bold text-primary-foreground md:text-4xl">
              Pronto para ter mais controle e menos mesas vazias?
            </motion.h2>
            <motion.p custom={1} variants={fadeUp} className="mt-4 text-primary-foreground/80">
              Garanta sua vaga como estabelecimento fundador e organize suas reservas de forma profissional desde o primeiro dia.
            </motion.p>
            <motion.p custom={2} variants={fadeUp} className="mt-3 text-sm text-primary-foreground/60">
              Após o lançamento oficial, o acesso será via assinatura mensal.
            </motion.p>
            <motion.div custom={3} variants={fadeUp} className="mt-8">
              <Link to="/register-restaurant">
                <Button size="lg" variant="secondary" className="gap-2 text-base shadow-md">
                  <CheckCircle2 className="h-5 w-5" />
                  Garantir acesso vitalício como fundador
                </Button>
              </Link>
            </motion.div>
            <motion.p custom={4} variants={fadeUp} className="mt-4 text-xs text-primary-foreground/60">
              Sem cartão. Sem compromisso. Vagas limitadas.
            </motion.p>
          </motion.div>
        </div>
      </section>

      {/* ─── VISIBILIDADE / MARKETPLACE ─── */}
      <section className="py-16">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.h2 custom={0} variants={fadeUp} className="font-serif text-2xl font-bold md:text-3xl">
              Mais visibilidade para o seu estabelecimento
            </motion.h2>
            <motion.p custom={1} variants={fadeUp} className="mt-4 text-sm text-muted-foreground leading-relaxed">
              Além de organizar suas reservas, o GoTabli permite que seu bar ou restaurante apareça para novos clientes que já estão buscando onde reservar.
            </motion.p>

            <motion.ul custom={2} variants={fadeUp} className="mt-6 inline-flex flex-col gap-2 text-left text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary/60" />
                Exposição no marketplace GoTabli
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary/60" />
                Novos clientes orgânicos
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-primary/60" />
                Mais ocupação sem depender apenas de redes sociais
              </li>
            </motion.ul>

            <motion.div custom={3} variants={fadeUp} className="mt-6">
              <Link to="/restaurants" className="text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground">
                Explorar marketplace →
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>
    </>
  );
};

export default Index;
