import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Users, Clock, CheckCircle2, PartyPopper, XCircle, Utensils } from "lucide-react";

type WaitStatus = "waiting" | "called" | "seated" | "cancelled" | "no_show" | "left";

interface StatusData {
  status: WaitStatus;
  position: number | null;
  estimated_wait_minutes: number;
  people_count: number;
  guest_name: string;
  joined_at: string;
  called_at: string | null;
  seated_at: string | null;
  cancelled_at: string | null;
  restaurant_name: string;
  preferred_environment_name: string | null;
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const minutesAgo = (iso: string) => {
  const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return diff;
};

const WaitlistStatusPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const [params] = useSearchParams();
  const token = params.get("token");

  const [data, setData] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [, setTick] = useState(0);
  const intervalRef = useRef<number | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!token) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const { data: result, error } = await supabase.rpc("get_waitlist_status_by_token" as any, {
      _public_token: token,
    });
    const row = Array.isArray(result) ? result[0] : null;
    if (error || !row) {
      setNotFound(true);
      setData(null);
    } else {
      setData(row as unknown as StatusData);
      setNotFound(false);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Realtime subscription on waitlist_entries by token
  useEffect(() => {
    if (!token) return;
    const channel = supabase
      .channel(`waitlist-status-${token}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "waitlist_entries",
          filter: `public_token=eq.${token}`,
        },
        () => {
          fetchStatus();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [token, fetchStatus]);

  // Refresh position every 30s while waiting + tick every 30s for "minutes ago"
  useEffect(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (data?.status === "waiting" || data?.status === "called") {
      intervalRef.current = window.setInterval(() => {
        if (data?.status === "waiting") fetchStatus();
        setTick((t) => t + 1);
      }, 30000);
    }
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [data?.status, fetchStatus]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F4EF]">
        <Loader2 className="h-8 w-8 animate-spin text-[#D84315]" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-5 bg-[#F8F4EF] font-sans" style={{ fontFamily: "'DM Sans', sans-serif" }}>
        <div className="max-w-sm text-center">
          <XCircle className="h-12 w-12 mx-auto mb-4 text-[#D84315]" />
          <h1 className="text-xl font-bold text-[#1C1C1C]">Link inválido ou expirado.</h1>
          <p className="mt-2 text-sm text-[#1C1C1C]/70">
            Verifique o link recebido ou volte para o restaurante.
          </p>
          {slug && (
            <Link
              to={`/r/${slug}`}
              className="inline-block mt-6 px-5 py-2.5 rounded-full bg-[#D84315] text-white text-sm font-medium"
            >
              Ir ao restaurante
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#F8F4EF] text-[#1C1C1C] px-5 py-8"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      <div className="mx-auto max-w-md">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-widest text-[#1C1C1C]/60">Fila de espera</p>
          <h1 className="mt-1 text-2xl font-bold">{data.restaurant_name}</h1>
          <p className="mt-1 text-sm text-[#1C1C1C]/70">Olá, {data.guest_name}</p>
        </div>

        {data.status === "waiting" && (
          <div className="rounded-3xl bg-white shadow-sm p-6 text-center">
            <div className="relative mx-auto mb-4 h-20 w-20 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-[#D84315]/20 animate-ping" />
              <span className="absolute inset-2 rounded-full bg-[#D84315]/30" />
              <Clock className="relative h-8 w-8 text-[#D84315]" />
            </div>
            <p className="text-base font-medium">Você está na fila</p>
            {data.position !== null && (
              <p className="mt-3 text-4xl font-bold text-[#D84315]">
                Nº {data.position}
              </p>
            )}
            <p className="text-sm text-[#1C1C1C]/70 mt-1">da fila</p>

            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#F8F4EF] px-4 py-2 text-sm">
              <Clock className="h-4 w-4" />
              Tempo estimado: ~{data.estimated_wait_minutes} min
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 text-left text-sm">
              <div className="rounded-xl bg-[#F8F4EF] p-3">
                <p className="text-[#1C1C1C]/60 text-xs">Pessoas</p>
                <p className="font-medium flex items-center gap-1.5 mt-0.5">
                  <Users className="h-4 w-4" /> {data.people_count}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8F4EF] p-3">
                <p className="text-[#1C1C1C]/60 text-xs">Entrada</p>
                <p className="font-medium mt-0.5">{fmtTime(data.joined_at)}</p>
              </div>
              {data.preferred_environment_name && (
                <div className="col-span-2 rounded-xl bg-[#F8F4EF] p-3">
                  <p className="text-[#1C1C1C]/60 text-xs">Ambiente preferido</p>
                  <p className="font-medium mt-0.5">{data.preferred_environment_name}</p>
                </div>
              )}
            </div>

            <p className="mt-6 text-xs text-[#1C1C1C]/60">
              Esta página atualiza automaticamente.
            </p>
          </div>
        )}

        {data.status === "called" && (
          <div className="rounded-3xl bg-[#D84315] text-white p-8 text-center shadow-md">
            <PartyPopper className="h-12 w-12 mx-auto mb-3" />
            <h2 className="text-2xl font-bold">Sua mesa está pronta! 🎉</h2>
            <p className="mt-2 text-white/90">Dirija-se ao atendimento</p>
            {data.called_at && (
              <p className="mt-4 text-sm text-white/80">
                Chamado há {minutesAgo(data.called_at)} min
              </p>
            )}
          </div>
        )}

        {data.status === "seated" && (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
            <Utensils className="h-12 w-12 mx-auto mb-3 text-[#D84315]" />
            <h2 className="text-2xl font-bold">Bom apetite!</h2>
            <p className="mt-2 text-[#1C1C1C]/70">Você foi acomodado.</p>
          </div>
        )}

        {(data.status === "cancelled" || (data.status as string) === "left" || data.status === "no_show") && (
          <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-[#1C1C1C]/40" />
            <h2 className="text-xl font-bold">Você saiu da fila.</h2>
            <p className="mt-2 text-[#1C1C1C]/70 text-sm">
              Caso queira voltar, entre na fila novamente.
            </p>
            {slug && (
              <Link
                to={`/r/${slug}/fila`}
                className="inline-block mt-5 px-5 py-2.5 rounded-full bg-[#D84315] text-white text-sm font-medium"
              >
                Entrar na fila
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default WaitlistStatusPublic;