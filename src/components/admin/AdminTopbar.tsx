import { Menu, Plus, User as UserIcon, LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useNewReservation } from "@/contexts/NewReservationContext";

interface AdminTopbarProps {
  onMenuClick: () => void;
}

const initialsFrom = (name: string | undefined, email: string | undefined): string => {
  if (name && name.trim()) {
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? "";
    const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase() || "U";
  }
  if (email) return email.slice(0, 2).toUpperCase();
  return "U";
};

const AdminTopbar = ({ onMenuClick }: AdminTopbarProps) => {
  const { user } = useAuth();
  const { restaurant } = useUserRestaurant();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { openNewReservation } = useNewReservation();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    navigate("/");
  };

  const fullName = (user?.user_metadata as any)?.full_name as string | undefined;
  const initials = initialsFrom(fullName, user?.email ?? undefined);

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 flex h-14 items-center px-4"
      style={{ background: "#1C1C1C", borderBottom: "1px solid rgba(255,255,255,0.06)" }}
    >
      {/* Hamburguer (mobile) */}
      <button
        type="button"
        aria-label="Abrir menu"
        onClick={onMenuClick}
        className="mr-2 inline-flex h-9 w-9 items-center justify-center rounded-md text-white/70 hover:text-white hover:bg-white/[0.06] md:hidden"
      >
        <Menu size={20} strokeWidth={1.75} />
      </button>

      {/* Logo */}
      <div className="flex items-center gap-2">
        <div
          className="flex h-7 w-7 items-center justify-center rounded-[6px]"
          style={{ background: "#1C1C1C", border: "1px solid rgba(255,255,255,0.20)" }}
        >
          <span className="text-[11px] font-bold text-white">GT</span>
        </div>
        <span
          className="font-serif text-[14px] font-semibold text-white"
          style={{ letterSpacing: "-0.3px" }}
        >
          GoTabli
        </span>
      </div>

      {/* Right side */}
      <div className="ml-auto flex items-center gap-3">
        {pathname === "/admin" && (
          <button
            type="button"
            onClick={openNewReservation}
            className="inline-flex items-center gap-1.5 rounded-md text-white transition-colors hover:bg-[#B83710]"
            style={{
              background: "#D84315",
              padding: "6px 14px",
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <Plus size={14} strokeWidth={2} />
            <span>Nova Reserva</span>
          </button>
        )}
        {restaurant?.name && (
          <span
            className="hidden md:inline-flex items-center text-[12px] text-white/80"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.10)",
              borderRadius: 20,
              padding: "4px 10px",
              maxWidth: 220,
            }}
          >
            <span className="truncate">{restaurant.name}</span>
          </span>
        )}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-7 w-7 items-center justify-center rounded-full text-white focus:outline-none focus:ring-2 focus:ring-white/30"
            style={{ background: "#D84315", fontSize: 11, fontWeight: 600 }}
            aria-label={fullName || user?.email || "Usuário"}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            {initials}
          </button>
          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[160px] overflow-hidden rounded-md bg-white text-foreground shadow-md"
              style={{ border: "0.5px solid rgba(0,0,0,0.12)" }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate("/admin/settings#conta");
                }}
                className="flex w-full items-center gap-2 hover:bg-secondary"
                style={{ padding: "8px 14px", fontSize: 13 }}
              >
                <UserIcon size={14} strokeWidth={1.75} />
                Perfil
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 text-destructive hover:bg-secondary"
                style={{ padding: "8px 14px", fontSize: 13 }}
              >
                <LogOut size={14} strokeWidth={1.75} />
                Sair
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default AdminTopbar;