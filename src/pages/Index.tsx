import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Search, CalendarCheck, Star, UtensilsCrossed } from "lucide-react";
import { motion } from "framer-motion";
import heroBg from "@/assets/hero-bg.jpg";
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
  const { user } = useAuth();
  const { hasRestaurant } = useUserRestaurant();
  const restaurantLink = user && hasRestaurant ? "/admin" : "/register-restaurant";

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden py-28 md:py-44">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-black/65" />

        <div className="container relative z-10">
          <motion.div
            className="mx-auto max-w-2xl text-center"
            initial="hidden"
            animate="visible"
          >
            <motion.div custom={0} variants={fadeUp} className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-medium text-white backdrop-blur-sm">
              <UtensilsCrossed className="h-4 w-4" />
              Reservas simplificadas
            </motion.div>
            <motion.h1
              custom={1}
              variants={fadeUp}
              className="font-serif text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl"
            >
              Sua mesa favorita a um clique de distância
            </motion.h1>
            <motion.p
              custom={2}
              variants={fadeUp}
              className="mt-6 text-lg text-white/80"
            >
              Descubra os melhores restaurantes, reserve sua mesa instantaneamente e aproveite experiências gastronômicas inesquecíveis.
            </motion.p>

            {/* Two intent CTAs */}
            <motion.div custom={3} variants={fadeUp} className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link to="/restaurants">
                <Button size="lg" className="gap-2 px-8 text-base">
                  <Search className="h-5 w-5" />
                  Quero reservar uma mesa
                </Button>
              </Link>
              <Link to={restaurantLink}>
                <Button size="lg" variant="outline" className="gap-2 border-white/30 bg-white/10 px-8 text-base text-white backdrop-blur-sm hover:bg-white/20">
                  <UtensilsCrossed className="h-5 w-5" />
                  {user && hasRestaurant ? "Ir para meu painel" : "Tenho um restaurante"}
                </Button>
              </Link>
            </motion.div>

            {/* Discrete login link */}
            <motion.p custom={4} variants={fadeUp} className="mt-6 text-sm text-white/60">
              Já tem conta?{" "}
              <Link to="/login" className="font-medium text-white/80 underline underline-offset-2 transition-colors hover:text-white">
                Entrar
              </Link>
            </motion.p>
          </motion.div>
        </div>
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
