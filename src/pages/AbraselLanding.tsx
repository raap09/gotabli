import { useState, useEffect, useRef } from "react";
import { motion, useInView } from "framer-motion";
import { X, Check, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/* ─── types ─── */
type ModalVariant = "default" | "founder" | "member" | "trial";

const modalTitles: Record<ModalVariant, string> = {
  default: "Garantir condição Abrasel",
  founder: "Garantir vaga Founder Restaurant",
  member: "Aderir ao Member Abrasel",
  trial: "Começar teste grátis",
};

/* ─── progress bar component ─── */
const FounderProgress = () => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  return (
    <div ref={ref} className="mt-6">
      <p className="text-[13px] font-semibold text-muted-foreground text-center">
        42 de 100 vagas preenchidas
      </p>
      <div className="mt-2 h-1.5 rounded-full bg-secondary overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ background: "linear-gradient(90deg, #e85d3f, #ff7659)" }}
          initial={{ width: 0 }}
          animate={inView ? { width: "42%" } : {}}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </div>
    </div>
  );
};

/* ─── main component ─── */
const AbraselLanding = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalVariant, setModalVariant] = useState<ModalVariant>("default");
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", restaurant: "", whatsapp: "", city: "" });

  const openModal = (variant: ModalVariant = "default") => {
    setModalVariant(variant);
    setModalOpen(true);
    setSubmitted(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Lead Abrasel:", { ...form, variant: modalVariant });
    setSubmitted(true);
    setTimeout(() => {
      setModalOpen(false);
      setForm({ name: "", restaurant: "", whatsapp: "", city: "" });
      setSubmitted(false);
    }, 2500);
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  /* ─── fade-in helper ─── */
  const fadeUp = {
    hidden: { opacity: 0, y: 24 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  /* ════════════════════════════════════════════════════
     RENDER
     ════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen font-sans text-foreground antialiased">
      {/* ───────── 1. HEADER (STICKY) ───────── */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur shadow-sm">
        <div className="container flex items-center justify-between py-3">
          <div className="flex items-center gap-2">
            <span className="font-serif text-xl font-bold tracking-tight" style={{ color: "#1a3a52" }}>
              GoTabli
            </span>
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ background: "rgba(232,93,63,0.10)", color: "#e85d3f" }}
            >
              × Abrasel
            </span>
          </div>
          <Button
            onClick={() => openModal()}
            className="rounded-full text-sm font-semibold"
            style={{ background: "#e85d3f", color: "#fff" }}
          >
            Garantir condição
          </Button>
        </div>
      </header>

      {/* ───────── 2. HERO ───────── */}
      <section
        className="relative overflow-hidden py-24 md:py-32"
        style={{ background: "linear-gradient(135deg, #0f2238, #1a3a52)" }}
      >
        {/* subtle pattern */}
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }} />
        <div className="container relative text-center text-white">
          <motion.div initial="hidden" animate="visible" variants={fadeUp}>
            <span className="inline-block rounded-full border px-4 py-1.5 text-sm font-medium" style={{ background: "rgba(255,255,255,0.15)", borderColor: "rgba(255,255,255,0.20)" }}>
              ✓ Programa oficial para associados Abrasel
            </span>
            <h1 className="mx-auto mt-8 max-w-3xl font-serif text-[38px] font-bold leading-tight md:text-[56px]">
              Pare de perder reservas no WhatsApp.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed opacity-90 md:text-[22px]">
              Gestão de reservas, lista de espera e ocupação de mesas em um só lugar. Condição exclusiva para associados Abrasel.
            </p>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Button
                onClick={() => scrollTo("solucao")}
                className="rounded-full px-8 py-3 text-base font-semibold"
                style={{ background: "#e85d3f", color: "#fff" }}
              >
                Quero ver como funciona
              </Button>
              <Button
                variant="outline"
                onClick={() => openModal()}
                className="rounded-full border-white/40 px-8 py-3 text-base font-semibold text-white hover:bg-white/10"
                style={{ background: "transparent" }}
              >
                Garantir condição Abrasel
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ───────── 3. PROBLEMA ───────── */}
      <section className="py-20 md:py-28">
        <div className="container">
          <motion.h2 initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mx-auto max-w-3xl text-center font-serif text-[32px] font-bold leading-snug md:text-[42px]">
            Se você gerencia reservas pelo WhatsApp, provavelmente está perdendo dinheiro.
          </motion.h2>

          <div className="mt-14 grid gap-6 sm:grid-cols-2">
            {[
              { title: "Reservas perdidas", text: "Mensagens se perdem nas conversas e clientes simplesmente não aparecem." },
              { title: "Mesas vazias", text: "Desorganização faz você perder ocupação em horários críticos." },
              { title: "Erros constantes", text: "Cliente chega e a mesa já foi dada para outra pessoa." },
              { title: "Tempo desperdiçado", text: "Equipe perde tempo respondendo mensagens ao invés de atender clientes." },
            ].map((p, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={{ ...fadeUp, visible: { ...fadeUp.visible, transition: { duration: 0.5, delay: i * 0.1 } } }}
                className="rounded-xl border-l-4 bg-secondary/40 p-6"
                style={{ borderLeftColor: "#e85d3f" }}
              >
                <span className="text-2xl font-bold" style={{ color: "#e85d3f" }}>×</span>
                <h3 className="mt-2 font-serif text-lg font-bold">{p.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
              </motion.div>
            ))}
          </div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mx-auto mt-14 max-w-2xl rounded-2xl p-8 text-center" style={{ background: "linear-gradient(135deg, #fff5f3, #ffe9e5)" }}>
            <h3 className="font-serif text-xl font-bold">Quantas mesas seu restaurante deixa de ocupar por causa disso?</h3>
            <Button onClick={() => openModal()} className="mt-5 rounded-full px-8 font-semibold" style={{ background: "#e85d3f", color: "#fff" }}>
              Quero resolver isso agora
            </Button>
          </motion.div>
        </div>
      </section>

      {/* ───────── 4. SOLUÇÃO ───────── */}
      <section id="solucao" className="bg-secondary/30 py-20 md:py-28">
        <div className="container">
          <motion.h2 initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mx-auto max-w-3xl text-center font-serif text-[32px] font-bold leading-snug md:text-[42px]">
            O GoTabli organiza toda a operação de reservas do seu restaurante.
          </motion.h2>

          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {[
              { icon: "📅", title: "Reservas organizadas", text: "Controle total das reservas em um painel simples que qualquer pessoa da equipe consegue usar." },
              { icon: "📋", title: "Lista de espera digital", text: "Organize filas sem confusão na porta. Notifique clientes automaticamente quando a mesa ficar pronta." },
              { icon: "🗂️", title: "Gestão de mesas", text: "Visualize ocupação em tempo real e maximize o uso do seu salão nos horários de pico." },
            ].map((s, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={{ ...fadeUp, visible: { ...fadeUp.visible, transition: { duration: 0.5, delay: i * 0.12 } } }}
                className="rounded-2xl bg-card p-8 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-xl text-3xl" style={{ background: "linear-gradient(135deg, #e85d3f, #ff7659)" }}>
                  {s.icon}
                </div>
                <h3 className="mt-5 font-serif text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <Button onClick={() => scrollTo("demo")} className="rounded-full px-8 font-semibold" style={{ background: "#e85d3f", color: "#fff" }}>
              Quero ver o sistema
            </Button>
          </div>
        </div>
      </section>

      {/* ───────── 5. DEMONSTRAÇÃO VISUAL ───────── */}
      <section id="demo" className="bg-secondary/20 py-20 md:py-28">
        <div className="container">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center">
            <h2 className="font-serif text-[32px] font-bold md:text-[42px]">Veja como funciona na prática</h2>
            <p className="mt-3 text-muted-foreground">Tudo em um único sistema simples para a equipe usar</p>
          </motion.div>

          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {[
              { icon: "📊", title: "Painel de Reservas", text: "Visualize todas as reservas do dia de forma clara e organizada", gradient: "linear-gradient(135deg, #e0e7ff, #c7d2fe)" },
              { icon: "🗺️", title: "Mapa de Mesas", text: "Veja ocupação em tempo real e otimize distribuição de clientes", gradient: "linear-gradient(135deg, #d1fae5, #a7f3d0)" },
              { icon: "⏱️", title: "Lista de Espera", text: "Gerencie fila de forma profissional e reduza tempo de espera", gradient: "linear-gradient(135deg, #fef3c7, #fde68a)" },
            ].map((d, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={{ ...fadeUp, visible: { ...fadeUp.visible, transition: { duration: 0.5, delay: i * 0.12 } } }}
                className="overflow-hidden rounded-2xl bg-card shadow-sm"
              >
                <div className="flex h-60 items-center justify-center text-6xl" style={{ background: d.gradient }}>
                  {d.icon}
                </div>
                <div className="p-6">
                  <h3 className="font-serif text-lg font-bold">{d.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{d.text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── 6. BENEFÍCIOS ───────── */}
      <section className="py-20 md:py-28">
        <div className="container">
          <motion.h2 initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center font-serif text-[32px] font-bold md:text-[42px]">
            Restaurantes que organizam reservas faturam mais
          </motion.h2>

          <div className="mx-auto mt-14 grid max-w-4xl gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: "📈", title: "Aumente a ocupação", text: "Aproveite melhor suas mesas nos horários de pico" },
              { icon: "✓", title: "Reduza erros", text: "Elimine conflitos de reserva e clientes insatisfeitos" },
              { icon: "💬", title: "Menos WhatsApp", text: "Pare de depender de mensagens desorganizadas" },
              { icon: "👥", title: "Equipe organizada", text: "Recepção mais profissional e eficiente" },
              { icon: "⭐", title: "Melhor experiência", text: "Cliente satisfeito volta mais vezes" },
            ].map((b, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={{ ...fadeUp, visible: { ...fadeUp.visible, transition: { duration: 0.5, delay: i * 0.08 } } }}
                className="flex flex-col items-center text-center"
              >
                <div
                  className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-[3px] bg-secondary/40 text-2xl"
                  style={{ borderColor: "#e85d3f" }}
                >
                  {b.icon}
                </div>
                <h3 className="mt-4 font-serif text-sm font-bold">{b.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{b.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── 7. PRICING ───────── */}
      <section id="pricing" className="py-24 md:py-28" style={{ background: "linear-gradient(135deg, #0f2238, #1a3a52)" }}>
        <div className="container">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center text-white">
            <h2 className="font-serif text-[32px] font-bold md:text-[42px]">Condição exclusiva para associados Abrasel</h2>
            <p className="mt-3 opacity-80">Escolha a opção ideal para seu restaurante</p>
          </motion.div>

          <div className="mt-16 grid items-center gap-8 md:grid-cols-3">
            {/* FOUNDER */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="rounded-[20px] bg-white p-8 shadow-xl md:p-10">
              <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: "#e85d3f" }}>Founder Restaurants</span>
              <span className="mt-3 inline-block rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: "#e85d3f" }}>
                100 primeiros restaurantes
              </span>
              <div className="mt-5">
                <span className="text-5xl font-bold" style={{ color: "#0f2238", fontFamily: "DM Sans" }}>R$ 118</span>
                <span className="ml-1 text-lg text-muted-foreground">/mês</span>
              </div>
              <p className="mt-2 text-[15px] font-bold" style={{ color: "#10b981" }}>40% de desconto vitalício</p>
              <ul className="mt-6 space-y-3">
                {["Desconto permanente para sempre", "Setup gratuito e personalizado", "Onboarding prioritário dedicado", "Suporte VIP via WhatsApp", "Badge \"Founder Restaurant\"", "Acesso antecipado a novos recursos", "Análises e relatórios avançados", "Integração prioritária com outros sistemas"].map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#10b981" }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => openModal("founder")}
                className="mt-8 w-full rounded-full py-3 font-semibold text-white"
                style={{ background: "#1a3a52" }}
              >
                Quero ser Founder
              </Button>
              <FounderProgress />
            </motion.div>

            {/* MEMBER ABRASEL - FEATURED */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              variants={fadeUp}
              className="relative rounded-[20px] bg-white p-8 shadow-2xl md:scale-105 md:p-10"
              style={{ border: "3px solid #e85d3f" }}
            >
              <span
                className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full px-5 py-1.5 text-xs font-bold uppercase tracking-wider text-white"
                style={{ background: "#e85d3f" }}
              >
                Mais popular
              </span>
              <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: "#e85d3f" }}>Member Abrasel</span>
              <div className="mt-5">
                <span className="text-5xl font-bold" style={{ color: "#0f2238", fontFamily: "DM Sans" }}>R$ 167</span>
                <span className="ml-1 text-lg text-muted-foreground">/mês</span>
              </div>
              <p className="mt-2 text-[15px] font-bold" style={{ color: "#10b981" }}>15% de desconto por 12 meses</p>
              <ul className="mt-6 space-y-3">
                {["Desconto garantido no primeiro ano", "Setup gratuito (economize R$ 497)", "Suporte prioritário Abrasel", "Treinamento completo da equipe", "Migração de dados sem custo", "Confirmações automáticas ilimitadas", "Relatórios de ocupação e performance", "Integrações com redes sociais"].map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#10b981" }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => openModal("member")}
                className="mt-8 w-full rounded-full py-3 font-semibold text-white"
                style={{ background: "#e85d3f" }}
              >
                Quero aderir agora
              </Button>
            </motion.div>

            {/* EARLY ACCESS */}
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="rounded-[20px] bg-white p-8 shadow-xl md:p-10">
              <span className="text-[13px] font-bold uppercase tracking-wider" style={{ color: "#e85d3f" }}>Early Access</span>
              <div className="mt-5">
                <span className="text-5xl font-bold" style={{ color: "#0f2238", fontFamily: "DM Sans" }}>R$ 0</span>
                <span className="ml-1 text-lg text-muted-foreground">/primeiros 2 meses</span>
              </div>
              <p className="mt-2 text-[15px] font-bold" style={{ color: "#10b981" }}>Teste sem compromisso</p>
              <ul className="mt-6 space-y-3">
                {["2 meses completamente grátis", "Setup gratuito e rápido", "Sem cartão de crédito para começar", "Cancele a qualquer momento", "Acesso total ao sistema", "Suporte completo incluído", "Exportação de dados garantida"].map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "#10b981" }} />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => openModal("trial")}
                className="mt-8 w-full rounded-full py-3 font-semibold text-white"
                style={{ background: "#1a3a52" }}
              >
                Quero testar grátis
              </Button>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ───────── 9. PROCESSO ───────── */}
      <section className="py-20 md:py-28">
        <div className="container">
          <motion.h2 initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center font-serif text-[32px] font-bold md:text-[42px]">
            Começar leva poucos minutos
          </motion.h2>

          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {[
              { step: "1", title: "Agende uma demonstração", text: "Mostramos como o GoTabli funciona no seu restaurante em 15 minutos" },
              { step: "2", title: "Configuramos seu restaurante", text: "Nossa equipe te acompanha em todo o setup, em poucos minutos tudo pronto" },
              { step: "3", title: "Comece a receber reservas", text: "Sua equipe já pode começar a usar no mesmo dia, com treinamento incluído" },
            ].map((s, i) => (
              <motion.div
                key={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={{ ...fadeUp, visible: { ...fadeUp.visible, transition: { duration: 0.5, delay: i * 0.15 } } }}
                className="flex flex-col items-center text-center"
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white"
                  style={{ background: "#e85d3f", fontFamily: "DM Sans" }}
                >
                  {s.step}
                </div>
                <h3 className="mt-5 font-serif text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────── 10. URGÊNCIA ───────── */}
      <section className="border-y-2 py-16" style={{ background: "linear-gradient(135deg, #fff5f3, #ffe9e5)", borderColor: "rgba(232,93,63,0.1)" }}>
        <div className="container">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mx-auto max-w-[700px] text-center">
            <h2 className="font-serif text-[32px] font-bold md:text-[42px]">⏰ Programa Abrasel por tempo limitado</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              As condições especiais estão disponíveis apenas para associados da Abrasel e podem ser encerradas a qualquer momento. Garanta sua vaga agora.
            </p>
            <Button
              onClick={() => openModal()}
              className="mt-8 rounded-full px-12 py-4 text-lg font-semibold text-white"
              style={{ background: "#e85d3f" }}
            >
              Garantir condição Abrasel
            </Button>
          </motion.div>
        </div>
      </section>

      {/* ───────── 11. FAQ ───────── */}
      <section className="py-20 md:py-28">
        <div className="container">
          <motion.h2 initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="text-center font-serif text-[32px] font-bold md:text-[42px]">
            Perguntas frequentes
          </motion.h2>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} className="mx-auto mt-12 max-w-3xl">
            <Accordion type="single" collapsible className="space-y-4">
              {[
                { q: "Preciso mudar meu sistema atual?", a: "Não. O GoTabli funciona de forma independente e pode ser usado junto com seu sistema atual de gestão. Fazemos a integração de forma simples e rápida." },
                { q: "Minha equipe precisa de treinamento?", a: "O sistema é muito simples de usar, mas oferecemos treinamento completo para sua equipe sem custo adicional. A maioria dos restaurantes está operando em menos de 1 dia." },
                { q: "Funciona para bares também?", a: "Sim! O GoTabli funciona perfeitamente para bares, restaurantes, bistrôs, churrascarias e qualquer estabelecimento que trabalhe com reservas e controle de mesas." },
                { q: "Posso cancelar se não gostar?", a: "Sim, você pode cancelar a qualquer momento, sem multas ou taxas. Queremos que você use o GoTabli porque está satisfeito, não porque está preso em um contrato." },
                { q: "Quanto tempo leva para implementar?", a: "A configuração inicial leva menos de 1 hora. Você pode começar a usar no mesmo dia da contratação. Nossa equipe faz todo o setup e migração de dados gratuitamente." },
              ].map((faq, i) => (
                <AccordionItem key={i} value={`faq-${i}`} className="rounded-xl border-none bg-secondary/40 px-6">
                  <AccordionTrigger className="text-left font-serif text-base font-semibold hover:no-underline">
                    {faq.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                    {faq.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </motion.div>
        </div>
      </section>

      {/* ───────── 12. CTA FINAL ───────── */}
      <section className="relative overflow-hidden py-24 md:py-28" style={{ background: "linear-gradient(135deg, #0f2238, #1a3a52)" }}>
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")" }} />
        <div className="container relative text-center text-white">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp}>
            <h2 className="mx-auto max-w-2xl font-serif text-[36px] font-bold leading-tight md:text-[48px]">
              Organize as reservas do seu restaurante.
            </h2>
            <p className="mt-5 text-[22px] opacity-90">Condição exclusiva para associados Abrasel.</p>
            <Button
              onClick={() => openModal()}
              className="mt-10 rounded-full px-12 py-5 text-xl font-semibold text-white"
              style={{ background: "#e85d3f" }}
            >
              Agendar demonstração
            </Button>
          </motion.div>
        </div>
      </section>

      {/* ───────── 13. FOOTER ───────── */}
      <footer className="py-10" style={{ background: "#0f2238" }}>
        <div className="container text-center">
          <p className="font-serif text-lg font-bold text-white">GoTabli</p>
          <p className="mt-1 text-sm text-white/70">Sistema de gestão de reservas para restaurantes</p>
          <p className="mt-4 text-sm text-white/70">
            Parceiro oficial Abrasel
            <span className="mx-2">|</span>
            <a href="#" className="hover:text-white">Termos</a>
            <span className="mx-2">|</span>
            <a href="#" className="hover:text-white">Privacidade</a>
          </p>
          <p className="mt-6 text-sm text-white/60">© 2026 GoTabli. Todos os direitos reservados.</p>
        </div>
      </footer>

      {/* ───────── MODAL DE CONVERSÃO ───────── */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-[500px] rounded-[20px] p-10 sm:p-12">
          <DialogHeader>
            <DialogTitle className="font-serif text-[28px] font-bold">
              {modalTitles[modalVariant]}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              Preencha os dados abaixo e nossa equipe entrará em contato em até 2 horas
            </DialogDescription>
          </DialogHeader>

          {submitted ? (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full" style={{ background: "#10b981" }}>
                <Check className="h-8 w-8 text-white" />
              </div>
              <p className="mt-4 font-serif text-lg font-bold">Obrigado!</p>
              <p className="mt-1 text-sm text-muted-foreground">Nossa equipe entrará em contato em até 2 horas.</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <Input
                placeholder="Ex: João Silva"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <Input
                placeholder="Ex: Restaurante Sabor & Arte"
                value={form.restaurant}
                onChange={(e) => setForm({ ...form, restaurant: e.target.value })}
                required
              />
              <Input
                type="tel"
                placeholder="Ex: (11) 99999-9999"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                required
              />
              <Input
                placeholder="Ex: São Paulo"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                required
              />
              <Button
                type="submit"
                className="w-full rounded-full py-3 text-base font-semibold text-white"
                style={{ background: "#e85d3f" }}
              >
                Quero garantir minha vaga
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AbraselLanding;
