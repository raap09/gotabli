import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getSafeRedirect, loginReturnPath } from "@/lib/redirect";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { UtensilsCrossed } from "lucide-react";
import gotabliLogo from "@/assets/gotabli-logo.png";

const Signup = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = getSafeRedirect(searchParams.get("redirect"));
  const isOwner = redirect === "/register-restaurant";
  const [emailSent, setEmailSent] = useState(false);
  const loginPath = redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login";

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: window.location.origin + (loginReturnPath(redirect) || "/"),
      },
    });
    setLoading(false);

    if (error) {
      toast.error(error.message);
    } else if (isOwner) {
      setEmailSent(true);
    } else {
      toast.success("Conta criada! Verifique seu email para confirmar o cadastro.");
      navigate(loginPath);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    const { error } = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + loginReturnPath(redirect),
    });
    setGoogleLoading(false);
    if (error) {
      toast.error("Erro ao cadastrar com Google");
    }
  };

  if (isOwner && emailSent) {
    return (
      <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <img src={gotabliLogo} alt="GoTabli" className="mx-auto mb-2 h-10 w-auto" />
            <CardTitle className="font-serif text-2xl">Confirme seu e-mail</CardTitle>
            <CardDescription>
              Enviamos um link para {email}. Clique nele para continuar o cadastro do seu restaurante.
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Link to="/login?redirect=%2Fregister-restaurant" className="text-sm font-medium text-primary hover:underline">
              Já confirmei, quero entrar
            </Link>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {isOwner ? (
            <img src={gotabliLogo} alt="GoTabli" className="mx-auto mb-2 h-10 w-auto" />
          ) : (
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <UtensilsCrossed className="h-6 w-6 text-primary" />
            </div>
          )}
          <CardTitle className="font-serif text-2xl">{isOwner ? "Crie sua conta GoTabli" : "Criar conta"}</CardTitle>
          <CardDescription>
            {isOwner
              ? "Configure seu restaurante em minutos. 14 dias grátis, sem cartão de crédito."
              : "Cadastre-se para começar a reservar"}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSignup}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input id="name" placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input id="password" type="password" placeholder="Mínimo 6 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-4">
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Criando conta..." : isOwner ? "Criar conta e continuar" : "Cadastrar"}
            </Button>
            <div className="flex w-full items-center gap-3">
              <Separator className="flex-1" />
              <span className="text-xs text-muted-foreground">ou</span>
              <Separator className="flex-1" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full gap-2"
              onClick={handleGoogleSignup}
              disabled={googleLoading}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              {googleLoading ? "Conectando..." : "Cadastrar com Google"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Já tem uma conta?{" "}
              <Link to={loginPath} className="font-medium text-primary hover:underline">
                Entrar
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default Signup;
