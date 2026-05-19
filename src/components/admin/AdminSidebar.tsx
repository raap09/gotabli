import { useNavigate, useLocation } from "react-router-dom";
import { ADMIN_NAV, type AdminNavItem } from "./adminNavConfig";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useSubscription } from "@/hooks/useSubscription";

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const AdminSidebar = ({ isOpen, onClose }: AdminSidebarProps) => {
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();
  const { restaurant } = useUserRestaurant();
  const { addons, restaurantAddons } = useSubscription(restaurant?.id ?? null);

  const isAddonActive = (slug: string): boolean =>
    restaurantAddons.some(
      (ra) =>
        ra.status !== "cancelled" &&
        addons.find((a) => a.id === ra.addon_id)?.slug === slug,
    );

  const handleClick = (item: AdminNavItem) => (e: React.MouseEvent) => {
    e.preventDefault();
    let target = item.to;
    if (item.addonSlug && !isAddonActive(item.addonSlug) && !item.lockedInPage) {
      target = "/admin/subscription";
    }
    navigate(target);
    onClose();
  };

  return (
    <>
      {/* Overlay (mobile) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 md:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      <aside
        className={`fixed left-0 bottom-0 z-30 w-[220px] overflow-y-auto py-3 transition-transform duration-[220ms] ease-out md:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ top: 56, background: "#1C1C1C" }}
      >
        {ADMIN_NAV.map((group, groupIdx) => (
          <div key={group.label}>
            {groupIdx > 0 && <div className="my-1.5 mx-4 h-px bg-white/[0.08]" />}
            <div className="px-4 py-2 text-[11px] uppercase text-white/30 select-none" style={{ letterSpacing: "0.08em" }}>
              {group.label}
            </div>
            <ul>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.matchActive(pathname, hash);
                const showAddonBadge = !!item.addonSlug && !isAddonActive(item.addonSlug);
                return (
                  <li key={item.label}>
                    <a
                      href={item.to}
                      onClick={handleClick(item)}
                      className={`group relative flex items-center gap-3 px-4 py-2 text-[13px] cursor-pointer transition-colors duration-150 ${
                        active
                          ? "text-white font-medium"
                          : "text-white/60 hover:bg-white/[0.06] hover:text-white/90"
                      }`}
                      style={active ? { background: "rgba(216,67,21,0.18)" } : undefined}
                    >
                      {active && (
                        <span
                          aria-hidden
                          className="absolute left-0"
                          style={{
                            top: 4,
                            bottom: 4,
                            width: 3,
                            background: "#D84315",
                            borderTopRightRadius: 2,
                            borderBottomRightRadius: 2,
                          }}
                        />
                      )}
                      <Icon
                        size={17}
                        strokeWidth={1.5}
                        className={
                          active ? "" : "text-white/45 group-hover:text-white/90"
                        }
                        style={active ? { color: "#D84315" } : undefined}
                      />
                      <span className="flex-1">{item.label}</span>
                      {showAddonBadge && (
                        <span
                          className="px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            background: "rgba(216,67,21,0.22)",
                            color: "#D84315",
                            borderRadius: 10,
                            border: "0.5px solid rgba(216,67,21,0.35)",
                          }}
                        >
                          Add-on
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </aside>
    </>
  );
};

export default AdminSidebar;