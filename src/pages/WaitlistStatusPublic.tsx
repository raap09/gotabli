import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Clock, CheckCircle2, Phone, Armchair, XCircle, Timer, Users, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

interface WaitlistStatus {
  entry_id: string;
  guest_name: string;
  status: string;
  people_count: number;
  preferred_environment_name: string | null;
  joined_at: string;
  called_at: string | null;
  seated_at: string | null;
  cancelled_at: string | null;
  position: number;
  estimated_wait_minutes: number;
  restaurant_name: string;
  restaurant_slug: string;
}

const WaitlistStatusPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<WaitlistStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!token) { setNotFound(true); setLoading(false); return; }

    const { data } = await supabase.rpc("get_waitlist_status_by_token" as any, {
      _public_token: token,
    } as any);

    const row = (data as WaitlistStatus[] | null)?.[0] ?? null;
    if (!row) {
      setNotFound(true);
    } else {
      setStatus(row);
      setNotFound(false);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Realtime: re-fetch on any change to this entry.
  useEffect(() => {
    if (!token) return;

    const channel = supabase
      .channel(`waitlist-status-${token}`)
      .on(
        "postgres_changes" as any,
        { event: "*", schema: "public", table: "waitlist_entries", filter: `public_token=eq.${token}` },
        () => fetchStatus()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [token, fetchStatus]);

  // Polling fallback — only for active statuses where RLS may suppress events.
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;

    if (status?.status === "waiting" || status?.status === "called") {
      intervalRef.current = setInterval(fetchStatus, 30_000);
    }

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [status?.status, fetchStatus]);

  const handleLeave = async () => {
    if (!token) return;
    setLeaving(true);
    const { data, error } = await supabase.rpc("leave_waitlist_by_token" as any, {
      p_token: token,
    } as any);
    setLeaving(false);

    const row = Array.isArray(data) ? data[0] : null;
    if (error || !row?.success) {
      toast.error(row?.message || "Não foi possível sair da fila.");
      return;
    }
    await fetchStatus();
  };

  // ─── Loading ──────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // ─── Token inválido ───────────────────────────────────────────────────────
  if (notFound || !status) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center gap-4">
        <XCircle className="h-12 w-12 text-destructive/60" />
        <h1 className="font-serif text-xl font-bold">Link inválido</h1>
        <p className="text-sm text-muted-foreground max-w-xs">
          Este link de acompanhamento não foi encontrado ou expirou.
        </p>
        {slug && (
          <Link to={`/r/${slug}`}>
            <Button variant="outline" className="mt-2">Ir ao restaurante</Button>
          </Link>
        )}
      </div>
    );
  }

  const { restaurant_name, restaurant_slug, guest_name, people_count,
          position, estimated_wait_minutes, preferred_environment_name } = status;

  // ─── WAITING ──────────────────────────────────────────────────────────────
  if (status.status === "waiting") {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
          <Clock className="h-10 w-10 text-primary" />
        </div>
        <h1 className="font-serif text-2xl font-bold">Aguardando sua vez</h1>
        <p className="text-lg font-medium">{restaurant_name}</p>
        <p className="text-sm text-muted-foreground">Olá, {guest_name}!</p>

        <div className="flex flex-wrap justify-center gap-3 text-sm">
          <span className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-primary font-semibold">
            <Timer className="h-3.5 w-3.5" />
            {position === 0 ? "Próximo da fila!" : `${position}º na fila`}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
            <Users className="h-3.5 w-3.5" />
            {people_count} {people_count === 1 ? "pessoa" : "pessoas"}
          </span>
          {preferred_environment_name && (
            <span className="rounded-full bg-muted px-3 py-1.5">{preferred_environment_name}</span>
          )}
        </div>

        {estimated_wait_minutes > 0 && (
          <p className="text-sm text-muted-foreground">Tempo estimado: ~{estimated_wait_minutes} min</p>
        )}

        <div className="mt-2 rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground max-w-xs">
          <p>Fique atento ao telefone! Você será notificado quando sua mesa estiver pronta.</p>
        </div>

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm" className="mt-2 gap-2" disabled={leaving}>
              <LogOut className="h-3.5 w-3.5" />
              Sair da fila
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Sair da fila?</AlertDialogTitle>
              <AlertDialogDescription>
                Você perderá sua posição e precisará entrar novamente.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleLeave} disabled={leaving}>
                {leaving ? "Saindo..." : "Confirmar saída"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  // ─── CALLED ───────────────────────────────────────────────────────────────
  if (status.status === "called") {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/10 animate-pulse">
          <Phone className="h-10 w-10 text-amber-600" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-amber-700">Sua mesa está pronta!</h1>
        <p className="text-lg font-medium">{restaurant_name}</p>
        <p className="text-sm text-muted-foreground">
          {guest_name}, dirija-se à recepção agora.
        </p>
        <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm">
          <Users className="h-3.5 w-3.5" />
          {people_count} {people_count === 1 ? "pessoa" : "pessoas"}
        </span>
      </div>
    );
  }

  // ─── SEATED ───────────────────────────────────────────────────────────────
  if (status.status === "seated") {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10">
          <Armchair className="h-10 w-10 text-emerald-600" />
        </div>
        <h1 className="font-serif text-2xl font-bold text-emerald-700">Aproveite!</h1>
        <p className="text-lg font-medium">{restaurant_name}</p>
        <p className="text-sm text-muted-foreground">{guest_name}, você foi acomodado. Bom apetite!</p>
        <Link to={`/r/${restaurant_slug}`}>
          <Button variant="outline" className="mt-2">Ver cardápio</Button>
        </Link>
      </div>
    );
  }

  // ─── CANCELLED / LEFT / NO_SHOW ───────────────────────────────────────────
  if (status.status === "left") {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
          <LogOut className="h-10 w-10 text-muted-foreground" />
        </div>
        <h1 className="font-serif text-2xl font-bold">Você saiu da fila.</h1>
        <p className="text-lg font-medium">{restaurant_name}</p>
        <p className="text-sm text-muted-foreground max-w-xs">
          Se quiser, escaneie o QR Code novamente para entrar.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center gap-4">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted">
        <CheckCircle2 className="h-10 w-10 text-muted-foreground" />
      </div>
      <h1 className="font-serif text-2xl font-bold">Você saiu da fila</h1>
      <p className="text-lg font-medium">{restaurant_name}</p>
      <p className="text-sm text-muted-foreground">
        Sua entrada foi encerrada. Até a próxima, {guest_name}!
      </p>
      <Link to={`/r/${restaurant_slug}/fila`}>
        <Button variant="outline" className="mt-2">Entrar na fila novamente</Button>
      </Link>
    </div>
  );
};

export default WaitlistStatusPublic;
