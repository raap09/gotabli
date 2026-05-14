import { useState } from "react";
import { Outlet } from "react-router-dom";
import AdminTopbar from "./AdminTopbar";
import AdminSidebar from "./AdminSidebar";

const AdminLayout = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <AdminTopbar onMenuClick={() => setDrawerOpen((v) => !v)} />
      <AdminSidebar isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <main className="pt-14 md:ml-[220px]">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;