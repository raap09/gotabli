import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t bg-secondary/30">
      <div className="container py-12">
        <div className="grid gap-10 sm:grid-cols-3">
          {/* Marca */}
          <div>
            <Link to="/" className="flex items-center">
              <span className="font-serif text-xl font-bold tracking-tight">GoTabli</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Gestão inteligente de mesas e reservas para restaurantes e bares.
            </p>
          </div>

          {/* Para estabelecimentos */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Para estabelecimentos</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/register-restaurant" className="transition-colors hover:text-foreground">Cadastrar estabelecimento</Link>
              <Link to="/login" className="transition-colors hover:text-foreground">Entrar</Link>
            </nav>
          </div>

          {/* Para clientes */}
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Para clientes</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/restaurants" className="transition-colors hover:text-foreground">Explorar estabelecimentos</Link>
              <Link to="/my-reservations" className="transition-colors hover:text-foreground">Minhas reservas</Link>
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
