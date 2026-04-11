import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarDays, Clock, Users, Mail, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { format, differenceInHours, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import ReviewForm from "@/components/ReviewForm";
import { sendReservationEmail, notifyAdminCancellation } from "@/lib/email";

type ReservationWithRestaurant = {
  id: string;
  date: string;
  time_slot: string;
  people_count: number;
  status: string;
  guest_name: string;
  notes: string | null;
  created_at: string;
  restaurant_id: string;
  restaurants: { name: string; location: string; cancellation_hours: number } | null;
};

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pendente", variant: "secondary" },
  confirmed: { label: "Confirmada", variant: "default" },
  cancelled: { label: "Cancelada", variant: "destructive" },
  no_show: { label: "No-show", variant: "destructive" },
  checked_in: { label: "Check-in", variant: "outline" },
};

const MagicLinkForm = () => {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/my-reservations`,
      },
    });
    setSending(false);

    if (error) {
      toast.error("Erro ao enviar link. Tente novamente.");
    } else {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <Mail className="h-7 w-7 text-primary" />
            </div>
            <CardTitle className="font-serif text-xl">Verifique seu email</CardTitle>
            <CardDescription>
              Enviamos um link de acesso para <strong>{email}</strong>. Clique no link para ver suas reservas.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-muted-foreground">
              O link expira em 1 hora. Verifique também a pasta de spam.
            </p>
            <Button variant="ghost" size="sm" onClick={() => { setSent(false); setEmail(""); }}>
              Usar outro email
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
            <CalendarDays className="h-7 w-7 text-primary" />
          </div>
          <CardTitle className="font-serif text-xl">Minhas Reservas</CardTitle>
          <CardDescription>
            Informe o email usado na reserva para receber um link de acesso — sem senha necessária.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSendLink} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full gap-2" disabled={sending}>
              {sending ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Enviando...</>
              ) : (
                <>Enviar link de acesso <ArrowRight className="h-4 w-4" /></>
              )}
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Tem conta com senha?{" "}
            <a href="/login" className="font-medium text-primary underline underline-offset-2">
              Entrar
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

const MyReservations = () => {
  const { user, loading: authLoading } = useAuth();
  const [reservations, setReservations] = useState<ReservationWithRestaurant[]>([]);
  const [reviews, setReviews] = useState<Set<string>>(new Set());
  const [showReviewFor, setShowReviewFor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimed, setClaimed] = useState(false);

  // Claim orphan reservations on first load after magic link auth
  useEffect(() => {
    if (!user || claimed) return;
    const claimReservations = async () => {
      try {
        await supabase.rpc("claim_guest_reservations", { _user_id: user.id, _user_email: user.email });
      } catch (err) {
        console.error("Error claiming reservations:", err);
      }
      setClaimed(true);
    };
    claimReservations();
  }, [user, claimed]);

  const fetchData = async () => {
    if (!user) return;
    const [{ data: res }, { data: rev }] = await Promise.all([
      supabase
        .from("reservations")
        .select("id, date, time_slot, people_count, status, guest_name, notes, created_at, restaurant_id, restaurants(name, location, cancellation_hours)")
        .eq("user_id", user.id)
        .order("date", { ascending: false }),
      supabase
        .from("reviews")
        .select("reservation_id")
        .eq("user_id", user.id),
    ]);
    setReservations((res as unknown as ReservationWithRestaurant[]) ?? []);
    setReviews(new Set((rev ?? []).map((r) => r.reservation_id)));
    setLoading(false);
  };

  useEffect(() => {
    if (!user || !claimed) return;
    fetchData();
  }, [user, claimed]);

  const canCancel = (r: ReservationWithRestaurant) => {
    if (r.status !== "pending" && r.status !== "confirmed") return false;
    const cancellationHours = r.restaurants?.cancellation_hours ?? 2;
    const reservationDateTime = parseISO(`${r.date}T${r.time_slot}`);
    return differenceInHours(reservationDateTime, new Date()) >= cancellationHours;
  };

  const handleCancel = async (r: ReservationWithRestaurant) => {
    if (!canCancel(r)) {
      const hours = r.restaurants?.cancellation_hours ?? 2;
      toast.error(`Cancelamento permitido até ${hours}h antes da reserva`);
      return;
    }
    const { error } = await supabase
      .from("reservations")
      .update({ status: "cancelled" as const })
      .eq("id", r.id);
    if (error) {
      toast.error("Erro ao cancelar reserva");
    } else {
      sendReservationEmail("cancellation", r.id);
      notifyAdminCancellation(r.id);
      toast.success("Reserva cancelada");
      fetchData();
    }
  };

  const canReview = (r: ReservationWithRestaurant) => {
    return r.status === "checked_in" && !reviews.has(r.id);
  };

  // Show loading while auth initializes
  if (authLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Not logged in — show magic link form
  if (!user) {
    return <MagicLinkForm />;
  }

  // Logged in but still loading reservations
  if (loading) {
    return (
      <div className="container py-12">
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-12">
      <h1 className="mb-8 font-serif text-3xl font-bold">Minhas Reservas</h1>

      {reservations.length === 0 ? (
        <div className="py-20 text-center text-muted-foreground">
          Você ainda não tem reservas.
        </div>
      ) : (
        <div className="space-y-4">
          {reservations.map((r) => {
            const status = statusMap[r.status] ?? { label: r.status, variant: "secondary" as const };
            return (
              <Card key={r.id}>
                <CardContent className="flex flex-col gap-4 p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif font-semibold">
                          {r.restaurants?.name ?? "Restaurante"}
                        </h3>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {format(new Date(r.date + "T00:00:00"), "dd 'de' MMMM, yyyy", { locale: ptBR })}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />{r.time_slot}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />{r.people_count} pessoas
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {canCancel(r) && (
                        <Button variant="destructive" size="sm" onClick={() => handleCancel(r)}>
                          Cancelar
                        </Button>
                      )}
                      {canReview(r) && (
                        <Button variant="outline" size="sm" onClick={() => setShowReviewFor(showReviewFor === r.id ? null : r.id)}>
                          Avaliar
                        </Button>
                      )}
                    </div>
                  </div>
                  {showReviewFor === r.id && user && (
                    <ReviewForm
                      reservationId={r.id}
                      restaurantId={r.restaurant_id}
                      userId={user.id}
                      onSubmitted={() => {
                        setShowReviewFor(null);
                        fetchData();
                      }}
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyReservations;
