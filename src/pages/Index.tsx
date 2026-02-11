import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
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
  Sparkles,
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

const problems = [
  {
    icon: XCircle,
    title: "Mesas vazias em horário de pico",
    description: "Cada mesa ociosa em sexta ou sábado representa receita que nunca será recuperada.",
  },
  {
    icon: Users,
    title: "No-show recorrente",
    description: "Clientes que reservam e não aparecem podem gerar milhares em prejuízo ao longo do mês.",
  },
  {
    icon: Clock,
    title: "Overbooking e desorganização",
    description: "Controle manual aumenta risco de conflito, atraso e experiência negativa.",
  },
  {
    icon: BarChart3,
    title: "Decisões sem previsibilidade",
    description: "Sem dados claros de ocupação e comparecimento, você opera sem visão real do seu potencial de faturamento.",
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

const clientBenefits = [
  {
    icon: Search,
    title: "Descubra novos lugares",
    description: "Explore restaurantes por localização, avaliações e disponibilidade.",
  },
  {
    icon: Smartphone,
    title: "Reserve em segundos",
    description: "Escolha data, horário e número de pessoas com poucos cliques.",
  },
  {
    icon: Star,
    title: "Avalie e compartilhe",
    description: "Deixe sua opinião e ajude a comunidade a encontrar os melhores lugares.",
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
  { value: "100%", label: "Gratuito para começar" },
  { value: "24/7", label: "Reservas online sempre ativas" },
  { value: "–70%", label: "Redução esperada em no-shows" },
  { value: "2min", label: "Para cadastrar seu restaurante" },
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
              <UtensilsCrossed className="h-4 w-4" />
              Plataforma para bares e restaurantes
            </motion.div>
            <motion.h1
              custom={1}
              variants={fadeUp}
              className="font-serif text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl"
            >
              Lote suas mesas, reduza no-shows e tenha controle total da operação do seu bar ou restaurante.
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-6 text-lg text-white/80 md:text-xl"
            >
              O GoTabli é a plataforma de reservas feita para bares e restaurantes que querem mais ocupação, menos faltas e gestão profissional sem planilhas ou WhatsApp.
            </motion.p>

            <motion.div custom={3} variants={fadeUp} className="mt-10 flex flex-col items-center">
              <Link to={restaurantLink}>
                <Button size="lg" className="gap-2 px-10 py-6 text-base">
                  <UtensilsCrossed className="h-5 w-5" />
                  {user && hasRestaurant ? "Ir para meu painel" : "Cadastrar meu estabelecimento gratuitamente"}
                </Button>
              </Link>
              <p className="mt-3 text-xs text-white/50">
                Sem cartão de crédito. Cadastro em menos de 2 minutos.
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

      {/* ─── PROBLEMA ─── */}
      <section className="py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">
              O desafio
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Quanto dinheiro seu bar ou restaurante está deixando na mesa?
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Pequenos erros na gestão de reservas podem gerar grandes perdas todos os meses.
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

      {/* ─── SOLUÇÃO ─── */}
      <section className="bg-secondary/30 py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">
              A solução
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Como o GoTabli transforma reservas em receita previsível
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Mais controle, menos faltas e mais ocupação com uma gestão inteligente de reservas.
            </motion.p>
          </motion.div>

          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {solutions.map((item, i) => (
              <motion.div
                key={item.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="flex gap-4 rounded-xl border bg-card p-6 shadow-sm"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                </div>
              </motion.div>
            ))}
          </div>

          <motion.p
            custom={5}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeUp}
            className="mx-auto mt-12 max-w-2xl text-center text-base text-muted-foreground italic"
          >
            Se cada mesa tem um ticket médio de R$120, pequenas melhorias na ocupação podem representar milhares a mais por mês.
          </motion.p>
        </div>
      </section>

      {/* ─── DIFERENCIAIS ─── */}
      <section className="py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.p custom={0} variants={fadeUp} className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">
              Diferenciais
            </motion.p>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold md:text-4xl">
              Por que escolher o GoTabli?
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Mais do que um sistema de reservas. Uma plataforma feita para o crescimento do seu bar ou restaurante.
            </motion.p>
          </motion.div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {differentials.map((item, i) => (
              <motion.div
                key={item.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-xl border bg-card p-6 text-center shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-serif text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
              </motion.div>
            ))}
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
            <motion.p custom={0} variants={fadeUp} className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">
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
              Seja um dos estabelecimentos fundadores do GoTabli
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-lg text-muted-foreground">
              Os primeiros bares e restaurantes parceiros terão acesso vitalício gratuito à plataforma.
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
            <p className="text-sm leading-relaxed text-muted-foreground">
              Estamos abrindo vagas limitadas para estabelecimentos que desejam organizar suas reservas, reduzir no-show e aumentar ocupação desde o início da plataforma.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {[
                "Acesso vitalício gratuito",
                "Prioridade em novas funcionalidades",
                "Destaque no marketplace",
                "Canal direto com os fundadores",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-lg border bg-card px-4 py-3 text-left text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                  {item}
                </div>
              ))}
            </div>

            <p className="mt-8 text-xs text-muted-foreground">
              As vagas são limitadas aos primeiros estabelecimentos que se cadastrarem.
            </p>

            <Link to="/register-restaurant" className="mt-6 inline-block">
              <Button size="lg" className="gap-2 text-base shadow-md">
                Quero garantir minha vaga gratuita
              </Button>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">Sem cartão. Sem compromisso.</p>
          </motion.div>
        </div>
      </section>

      {/* ─── PROVA SOCIAL / NÚMEROS ─── */}
      <section className="bg-primary py-16">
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
                <p className="font-serif text-4xl font-bold text-primary-foreground">{point.value}</p>
                <p className="mt-1 text-sm text-primary-foreground/70">{point.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── BENEFÍCIOS PARA CLIENTES FINAIS ─── */}
      <section className="py-20">
        <div className="container">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.div custom={0} variants={fadeUp} className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-accent/20">
              <Sparkles className="h-5 w-5 text-accent-foreground" />
            </motion.div>
            <motion.h2 custom={1} variants={fadeUp} className="font-serif text-3xl font-bold">
              Seus clientes também ganham
            </motion.h2>
            <motion.p custom={2} variants={fadeUp} className="mt-4 text-muted-foreground">
              Quando você oferece reservas pelo GoTabli, seus clientes têm uma experiência moderna e sem atrito.
            </motion.p>
          </motion.div>

          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {clientBenefits.map((item, i) => (
              <motion.div
                key={item.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-xl border bg-card p-8 text-center shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                  <item.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 font-serif text-xl font-semibold">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.description}</p>
              </motion.div>
            ))}
          </div>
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
            <motion.div custom={2} variants={fadeUp} className="mt-8">
              <Link to="/register-restaurant">
                <Button size="lg" variant="secondary" className="gap-2 text-base shadow-md">
                  <CheckCircle2 className="h-5 w-5" />
                  Garantir acesso gratuito vitalício
                </Button>
              </Link>
            </motion.div>
            <motion.p custom={3} variants={fadeUp} className="mt-4 text-xs text-primary-foreground/60">
              Sem cartão. Sem compromisso. Vagas limitadas.
            </motion.p>
            <motion.div custom={4} variants={fadeUp} className="mt-6">
              <a href="https://instagram.com/go.tabli" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-primary-foreground/70 transition-colors hover:text-primary-foreground">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
                Siga-nos no Instagram @go.tabli
              </a>
            </motion.div>
          </motion.div>
        </div>
      </section>
    </>
  );
};

export default Index;
