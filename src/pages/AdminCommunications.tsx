import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { ArrowLeft, MessageCircle } from "lucide-react";
import CommunicationLogs from "@/components/CommunicationLogs";
import type { Tables } from "@/integrations/supabase/types";

const AdminCommunications = () => {
  const { user, userRole } = useAuth();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      let r: Tables<"restaurants"> | null = null;
      if (userRole === "superadmin") {
        const { data } = await supabase.from("restaurants").select("*").limit(1).maybeSingle();
        r = data;
      } else {
        const { data } = await supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
        r = data;
      }
      setRestaurant(r);
      setLoading(false);
    };
    fetch();
  }, [user, userRole]);

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center">
        <p className="text-muted-foreground">Nenhum restaurante encontrado.</p>
      </div>
    );
  }

  return (
    <div className="container py-12">
      <div className="mb-8 flex items-center gap-4">
        <Link to="/admin">
          <Button variant="ghost" size="icon" className="h-9 w-9">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="flex items-center gap-2 font-serif text-2xl font-bold">
            <MessageCircle className="h-6 w-6 text-primary" />
            Comunicações
          </h1>
          <p className="text-sm text-muted-foreground">Histórico de notificações enviadas aos clientes</p>
        </div>
      </div>
      <CommunicationLogs restaurantId={restaurant.id} />
    </div>
  );
};

export default AdminCommunications;
