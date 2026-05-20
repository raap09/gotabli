import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AdminTopbar from "./AdminTopbar";
import AdminSidebar from "./AdminSidebar";
import { NewReservationProvider } from "@/contexts/NewReservationContext";
import OnboardingGuard from "@/components/OnboardingGuard";

const AdminLayout = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  return (
    <NewReservationProvider>
      <div className="min-h-screen bg-background">
        <AdminTopbar onMenuClick={() => setDrawerOpen((v) => !v)} />
        <AdminSidebar isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
        <main className="pt-14 md:ml-[220px]">
          <OnboardingGuard>
            <Outlet />
          </OnboardingGuard>
        </main>
      </div>
    </NewReservationProvider>
  );
};

export default AdminLayout;