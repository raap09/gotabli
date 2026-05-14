import { Menu } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";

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
        <div
          className="flex h-7 w-7 items-center justify-center rounded-full text-white"
          style={{ background: "#D84315", fontSize: 11, fontWeight: 600 }}
          aria-label={fullName || user?.email || "Usuário"}
        >
          {initials}
        </div>
      </div>
    </header>
  );
};

export default AdminTopbar;