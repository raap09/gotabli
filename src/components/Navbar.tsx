import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { Button } from "@/components/ui/button";
import { Menu, X } from "lucide-react";
import NotificationBell from "@/components/NotificationBell";

import { useState } from "react";

const Navbar = () => {
  const { user, signOut, userRole } = useAuth();
  const { hasRestaurant } = useUserRestaurant();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const showAdminMenu = userRole === "superadmin" || userRole === "admin" || hasRestaurant;

  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center">
          <span className="font-serif text-xl font-bold tracking-tight">GoTabli</span>
        </Link>

        {/* Desktop */}
        <nav className="hidden items-center gap-6 md:flex">
          <Link to="/restaurants" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            Restaurantes
          </Link>
          {user ? (
            <>
              {userRole === "superadmin" && (
                <Link to="/superadmin" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  Super Admin
                </Link>
              )}
              {showAdminMenu && (
                <Link to="/admin" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  Painel Admin
                </Link>
              )}
              <Link to="/my-reservations" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Minhas Reservas
              </Link>
              {!hasRestaurant && (
                <Link to="/register-restaurant" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                  Cadastrar Restaurante
                </Link>
              )}
              {(userRole === "superadmin" || userRole === "admin") && <NotificationBell />}
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                Sair
              </Button>
            </>
          ) : (
            <>
              <Link to="/my-reservations" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Minhas Reservas
              </Link>
              <Link to="/login" className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
                Entrar
              </Link>
              <Link to="/register-restaurant">
                <Button size="sm">Tenho um restaurante</Button>
              </Link>
            </>
          )}
        </nav>

        {/* Mobile toggle */}
        <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t bg-background p-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <Link to="/restaurants" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
              Restaurantes
            </Link>
            <Link to="/my-reservations" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
              Minhas Reservas
            </Link>
            {user ? (
              <>
                {userRole === "superadmin" && (
                  <Link to="/superadmin" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
                    Super Admin
                  </Link>
                )}
                {showAdminMenu && (
                  <Link to="/admin" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
                    Painel Admin
                  </Link>
                )}
                {!hasRestaurant && (
                  <Link to="/register-restaurant" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
                    Cadastrar Restaurante
                  </Link>
                )}
                {(userRole === "superadmin" || userRole === "admin") && <NotificationBell />}
                <Button variant="ghost" size="sm" onClick={() => { handleSignOut(); setMobileOpen(false); }}>
                  Sair
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium" onClick={() => setMobileOpen(false)}>
                  Entrar
                </Link>
                <Link to="/register-restaurant" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="w-full">Tenho um restaurante</Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};

export default Navbar;
