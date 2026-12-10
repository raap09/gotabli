import { useEffect, useState } from "react";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Store, CheckCircle2 } from "lucide-react";

const RegisterRestaurant = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [form, setForm] = useState({ name: "", location: "", phone: "" });
  const { loading: restaurantLoading, hasRestaurant } = useUserRestaurant();

  useEffect(() => {
    if (!registered && !restaurantLoading && hasRestaurant) {
      navigate("/admin", { replace: true });
    }
  }, [registered, restaurantLoading, hasRestaurant, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    const { error } = await supabase.from("restaurants").insert({
      name: form.name,
      location: form.location,
      phone: form.phone,
      owner_user_id: user.id,
    });
    setLoading(false);

    if (error) {
      toast.error("Erro ao cadastrar restaurante");
      console.error(error);
    } else {
      // Clear any stale onboarding flag from previous sessions
      localStorage.removeItem("onboarding_completed");
      await supabase
        .from("user_roles")
        .update({ role: "admin" as any })
        .eq("user_id", user.id);
      setRegistered(true);
    }
  };

  if (registered) {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-5 p-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <CheckCircle2 className="h-8 w-8 text-primary" />
            </div>
            <h2 className="font-serif text-2xl font-bold">Restaurante cadastrado!</h2>
            <p className="text-sm text-muted-foreground">
              Seu restaurante foi cadastrado com sucesso. Agora configure os detalhes para ativar suas reservas online.
            </p>
            <Button className="w-full" onClick={() => navigate("/admin")}>
              Ir para o painel
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (restaurantLoading || hasRestaurant) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Store className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="font-serif text-2xl">Cadastrar Restaurante</CardTitle>
          <CardDescription>Preencha os dados do seu estabelecimento</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome do restaurante</Label>
              <Input id="name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Endereço completo</Label>
              <Input id="location" placeholder="Rua, número, bairro, cidade" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefone</Label>
              <Input id="phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Cadastrando..." : "Cadastrar"}
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  );
};

export default RegisterRestaurant;
