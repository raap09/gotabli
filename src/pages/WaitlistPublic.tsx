import { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Loader2, CheckCircle2, Clock, Timer } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Step = "form" | "confirmed";

const WaitlistPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);
  const [environments, setEnvironments] = useState<Tables<"environments">[]>([]);
  const [queueCount, setQueueCount] = useState<number | null>(null);

  // Form state
  const [step, setStep] = useState<Step>("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [people, setPeople] = useState(2);
  const [envId, setEnvId] = useState("none");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [publicToken, setPublicToken] = useState<string | null>(null);

  // Fetch restaurant
  useEffect(() => {
    if (!slug) return;
    const fetchData = async () => {
      const { data: rest } = await supabase
        .from("restaurants")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      setRestaurant(rest);

      if (rest) {
        // Fetch environments
        const { data: envs } = await supabase
          .from("environments")
          .select("*")
          .eq("restaurant_id", rest.id)
          .eq("is_active", true);
        setEnvironments(envs ?? []);

        // Fetch queue count
        const { count } = await supabase
          .from("waitlist_entries")
          .select("*", { count: "exact", head: true })
          .eq("restaurant_id", rest.id)
          .in("status", ["waiting", "called"]);
        setQueueCount(count ?? 0);
      }

      setLoading(false);
    };
    fetchData();
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || submitting) return;

    if (!name.trim()) { toast.error("Informe seu nome."); return; }
    if (!phone.trim()) { toast.error("Informe seu telefone/WhatsApp."); return; }
    if (people < 1) { toast.error("Número de pessoas inválido."); return; }

    setSubmitting(true);

    const { data: inserted, error } = await supabase
      .from("waitlist_entries")
      .insert({
        restaurant_id: restaurant.id,
        guest_name: name.trim(),
        guest_phone: phone.trim(),
        guest_email: email.trim(),
        people_count: people,
        preferred_environment_id: envId && envId !== "none" ? envId : null,
        notes: notes.trim() || null,
        user_id: null,
      })
      .select("id, public_token")
      .single();

    if (error) {
      toast.error("Erro ao entrar na fila: " + error.message);
      setSubmitting(false);
      return;
    }

    setPublicToken((inserted as any)?.public_token ?? null);

    // Fire-and-forget: notify guest with status link (email + WhatsApp)
    if ((inserted as any)?.id) {
      supabase.functions
        .invoke("notify-waitlist-joined", { body: { entryId: (inserted as any).id } })
        .catch((err) => console.error("Waitlist join notification error:", err));
    }

    // Estimate position
    const { count: waitingCount } = await supabase
      .from("waitlist_entries")
      .select("*", { count: "exact", head: true })
      .eq("restaurant_id", restaurant.id)
      .eq("status", "waiting");
    setPosition(waitingCount ?? null);

    setStep("confirmed");
    setSubmitting(false);
    toast.success("Você entrou na fila!");
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4 text-center text-muted-foreground">
        Restaurante não encontrado.
      </div>
    );
  }

  if (restaurant.status !== "approved") {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="font-serif text-2xl font-bold text-foreground">
            Este restaurante ainda não está aceitando reservas online.
          </h1>
        </div>
      </div>
    );
  }

  // ─── CONFIRMED ────────────────────────────
  if (step === "confirmed") {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10">
          <CheckCircle2 className="h-10 w-10 text-accent" />
        </div>
        <h1 className="font-serif text-2xl font-bold">Você está na fila!</h1>
        <p className="mt-2 text-lg font-medium">{restaurant.name}</p>

        <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
            <Users className="h-3.5 w-3.5" /> {people} {people === 1 ? "pessoa" : "pessoas"}
          </span>
          {position !== null && (
            <span className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-primary font-medium">
              <Timer className="h-3.5 w-3.5" /> {position}º na fila
            </span>
          )}
        </div>

        <div className="mt-8 rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground max-w-xs">
          <Clock className="mx-auto mb-2 h-5 w-5 text-primary" />
          <p>Fique atento ao seu telefone! Você será notificado quando sua mesa estiver pronta.</p>
        </div>

        {publicToken && (
          <Button
            className="mt-6"
            onClick={() => {
              const url = `${window.location.origin}/r/${slug}/fila/status?token=${publicToken}`;
              window.open(url, "_blank", "noopener");
            }}
          >
            Acompanhar minha posição
          </Button>
        )}

        <Button
          variant="outline"
          className="mt-6"
          onClick={() => {
            setStep("form");
            setName("");
            setPhone("");
            setEmail("");
            setPeople(2);
            setEnvId("none");
            setNotes("");
            setPublicToken(null);
          }}
        >
          Adicionar outra pessoa
        </Button>
      </div>
    );
  }

  // ─── FORM ─────────────────────────────────
  return (
    <div className="mx-auto max-w-md px-4 pb-10 pt-6">
      {/* Header */}
      <div className="mb-6 text-center">
        {restaurant.images && restaurant.images.length > 0 ? (
          <div className="mx-auto mb-4 h-16 w-16 overflow-hidden rounded-full border-2 border-border shadow-sm">
            <img src={restaurant.images[0]} alt={restaurant.name} className="h-full w-full object-cover" />
          </div>
        ) : (
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
            {restaurant.name.charAt(0)}
          </div>
        )}
        <h1 className="font-serif text-xl font-bold">{restaurant.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Entrar na fila de espera</p>
      </div>

      {/* Queue info */}
      {queueCount !== null && queueCount > 0 && (
        <div className="mb-6 flex items-center justify-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
          <Users className="h-4 w-4 text-primary" />
          <span>
            <span className="font-semibold text-primary">{queueCount}</span>{" "}
            {queueCount === 1 ? "pessoa" : "pessoas"} na fila
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* People count */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold">Quantas pessoas?</Label>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setPeople(n)}
                className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium transition-all ${
                  people === n
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "bg-muted text-foreground hover:bg-muted/80"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Name */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Seu nome *</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome completo"
            required
          />
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Telefone / WhatsApp *</Label>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="(11) 99999-9999"
            required
          />
        </div>

        {/* Email (optional) */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Email <span className="text-muted-foreground font-normal">(opcional)</span></Label>
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@exemplo.com"
            type="email"
          />
        </div>

        {/* Environment */}
        {environments.length > 0 && (
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Ambiente preferido</Label>
            <Select value={envId} onValueChange={setEnvId}>
              <SelectTrigger><SelectValue placeholder="Sem preferência" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem preferência</SelectItem>
                {environments.map((env) => (
                  <SelectItem key={env.id} value={env.id}>{env.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Notes */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold">Observações <span className="text-muted-foreground font-normal">(opcional)</span></Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: cadeirinha de bebê, acessibilidade..."
            rows={2}
          />
        </div>

        <Button type="submit" className="w-full h-12 text-base" disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <>
              <Users className="mr-2 h-4 w-4" />
              Entrar na fila
            </>
          )}
        </Button>
      </form>

      {/* Link to reservation */}
      <div className="mt-6 text-center text-sm text-muted-foreground">
        Prefere agendar um horário?{" "}
        <Link to={`/r/${slug}`} className="font-medium text-primary underline underline-offset-2">
          Fazer reserva
        </Link>
      </div>
    </div>
  );
};

export default WaitlistPublic;
