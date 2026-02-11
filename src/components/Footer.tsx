import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t bg-secondary/30">
      <div className="container py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* Marca */}
          <div>
            <Link to="/" className="flex items-center">
              <span className="font-serif text-xl font-bold tracking-tight">GoTabli</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Plataforma de gestão de reservas para bares e restaurantes.
            </p>
          </div>

          {/* Para estabelecimentos */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Para estabelecimentos</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/register-restaurant" className="transition-colors hover:text-foreground">Cadastrar estabelecimento</Link>
              <Link to="/login" className="transition-colors hover:text-foreground">Entrar</Link>
              <a href="#como-funciona" className="transition-colors hover:text-foreground">Como funciona</a>
              <a href="#parceiros-fundadores" className="transition-colors hover:text-foreground">Programa de parceiros fundadores</a>
            </nav>
          </div>

          {/* Marketplace */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Marketplace</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/restaurants" className="transition-colors hover:text-foreground">Explorar estabelecimentos</Link>
              <a href="#como-reservar" className="transition-colors hover:text-foreground">Como reservar</a>
              <Link to="/my-reservations" className="transition-colors hover:text-foreground">Minhas reservas</Link>
            </nav>
          </div>

          {/* Empresa */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Empresa</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <a href="#sobre" className="transition-colors hover:text-foreground">Sobre</a>
              <a href="mailto:contato@gotabli.com" className="transition-colors hover:text-foreground">Contato</a>
              <a href="#privacidade" className="transition-colors hover:text-foreground">Política de privacidade</a>
              <a href="#termos" className="transition-colors hover:text-foreground">Termos de uso</a>
            </nav>
          </div>
        </div>

        {/* Linha inferior */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>© 2026 GoTabli. Todos os direitos reservados.</p>
          <a
            href="https://instagram.com/gotabli"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-foreground"
          >
            Instagram: @gotabli
          </a>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
