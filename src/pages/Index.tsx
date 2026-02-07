import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, CalendarCheck, Star, UtensilsCrossed } from "lucide-react";
import { motion } from "framer-motion";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.15, duration: 0.5 },
  }),
};

const features = [
  {
    icon: Search,
    title: "Encontre restaurantes",
    description: "Busque e filtre por localização, tipo de cozinha e avaliações.",
  },
  {
    icon: CalendarCheck,
    title: "Reserve em segundos",
    description: "Escolha data, horário e número de pessoas com facilidade.",
  },
  {
    icon: Star,
    title: "Avalie e compartilhe",
    description: "Deixe sua avaliação e ajude outros a encontrar os melhores lugares.",
  },
];

const Index = () => {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-accent/10 py-24 md:py-36">
        <div className="container relative z-10">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            animate="visible"
          >
            <motion.div custom={0} variants={fadeUp} className="mb-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
              <UtensilsCrossed className="h-4 w-4" />
              Reservas simplificadas
            </motion.div>
            <motion.h1
              custom={1}
              variants={fadeUp}
              className="font-serif text-4xl font-bold leading-tight tracking-tight md:text-6xl"
            >
              Sua mesa favorita a um clique de distância
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-6 text-lg text-muted-foreground"
            >
              Descubra os melhores restaurantes, reserve sua mesa instantaneamente e aproveite experiências gastronômicas inesquecíveis.
            </motion.p>
            <motion.div custom={3} variants={fadeUp} className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link to="/restaurants">
                <Button size="lg" className="gap-2 text-base">
                  <Search className="h-4 w-4" />
                  Explorar restaurantes
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="lg" variant="outline" className="text-base">
                  Cadastrar meu restaurante
                </Button>
              </Link>
            </motion.div>
          </motion.div>
        </div>
        {/* Decorative blobs */}
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent/5 blur-3xl" />
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="container">
          <h2 className="mb-12 text-center font-serif text-3xl font-bold">Como funciona</h2>
          <div className="grid gap-8 md:grid-cols-3">
            {features.map((feature, i) => (
              <motion.div
                key={feature.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="rounded-xl border bg-card p-8 text-center shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                  <feature.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="mb-2 font-serif text-xl font-semibold">{feature.title}</h3>
                <p className="text-sm text-muted-foreground">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary py-16">
        <div className="container text-center">
          <h2 className="font-serif text-3xl font-bold text-primary-foreground">
            Pronto para simplificar suas reservas?
          </h2>
          <p className="mt-4 text-primary-foreground/80">
            Cadastre-se gratuitamente e comece a reservar agora mesmo.
          </p>
          <Link to="/signup">
            <Button size="lg" variant="secondary" className="mt-8 text-base">
              Começar agora
            </Button>
          </Link>
        </div>
      </section>
    </>
  );
};

export default Index;
