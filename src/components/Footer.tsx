import { Link } from "react-router-dom";
import gotabliLogo from "@/assets/gotabli-logo.png";

const Footer = () => {
  return (
    <footer className="border-t bg-secondary/30">
      <div className="container py-12">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <Link to="/" className="flex items-center gap-2">
              <img src={gotabliLogo} alt="GoTabli" className="h-7 w-7" />
              <span className="font-serif text-lg font-bold">GoTabli</span>
            </Link>
            <p className="mt-3 text-sm text-muted-foreground">
              A maneira mais fácil de reservar sua mesa nos melhores restaurantes.
            </p>
          </div>
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Links</h4>
            <nav className="flex flex-col gap-2 text-sm text-muted-foreground">
              <Link to="/restaurants" className="hover:text-foreground">Restaurantes</Link>
              <Link to="/signup" className="hover:text-foreground">Cadastrar Restaurante</Link>
            </nav>
          </div>
          <div>
            <h4 className="mb-3 font-serif text-sm font-semibold">Contato</h4>
            <p className="text-sm text-muted-foreground">contato@gotabli.com</p>
          </div>
        </div>
        <div className="mt-8 border-t pt-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} GoTabli. Todos os direitos reservados.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
