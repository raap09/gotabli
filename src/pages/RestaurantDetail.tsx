import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Phone, Clock, Users, UserCheck, Heart, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { generateTimeSlotsForDay, isOperatingDay } from "@/lib/operating-hours";
import { sendReservationEmail } from "@/lib/email";
import { useFavorites } from "@/hooks/useFavorites";
import type { Tables } from "@/integrations/supabase/types";

const RestaurantDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isFavorite, toggle } = useFavorites();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [environments, setEnvironments] = useState<Tables<"environments">[]>([]);
  const [loading, setLoading] = useState(true);

  // Profile data (for logged-in users)
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Reservation form
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [peopleCount, setPeopleCount] = useState("2");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [environmentId, setEnvironmentId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Confirmation state
  const [confirmed, setConfirmed] = useState(false);

  // Fetch restaurant + environments
  useEffect(() => {
    if (!id) return;
    const fetchData = async () => {
      const [{ data: r }, { data: e }] = await Promise.all([
        supabase.from("restaurants").select("*").eq("id", id).single(),
        supabase.from("environments").select("*").eq("restaurant_id", id).eq("is_active", true),
      ]);
      setRestaurant(r);
      setEnvironments(e ?? []);
      setLoading(false);
    };
    fetchData();
  }, [id]);

  // Fetch user profile and pre-fill (only if logged in)
  useEffect(() => {
    if (!user) {
      setProfileLoaded(true);
      return;
    }
    const fetchProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("name, phone, email")
        .eq("id", user.id)
        .maybeSingle();

      const name = data?.name || user.user_metadata?.name || "";
      const phone = data?.phone || "";
      const email = data?.email || user.email || "";

      setProfileName(name);
      setProfilePhone(phone);
      setGuestName(name);
      setGuestPhone(phone);
      setGuestEmail(email);
      setProfileLoaded(true);
    };
    fetchProfile();
  }, [user]);

  const operatingDays = (restaurant?.operating_days ?? {}) as Record<string, { open: string; close: string }>;
  const availableSlots = date ? generateTimeSlotsForDay(operatingDays, date) : [];
  const dateIsOperating = date ? isOperatingDay(operatingDays, date) : true;

  const hasName = !!profileName;
  const hasPhone = !!profilePhone;

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;

    if (!guestName.trim()) {
      toast.error("Informe seu nome.");
      return;
    }
    if (!guestPhone.trim()) {
      toast.error("Informe seu telefone/WhatsApp.");
      return;
    }
    if (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      toast.error("Informe um e-mail válido.");
      return;
    }

    if (!isOperatingDay(operatingDays, date)) {
      toast.error("O restaurante não funciona neste dia.");
      return;
    }

    setSubmitting(true);

    // If logged in, update profile with new data
    if (user) {
      const profileUpdates: Record<string, string> = {};
      if (guestName && guestName !== profileName) profileUpdates.name = guestName;
      if (guestPhone && guestPhone !== profilePhone) profileUpdates.phone = guestPhone;

      if (Object.keys(profileUpdates).length > 0) {
        await supabase.from("profiles").update(profileUpdates).eq("id", user.id);
      }
    }

    // For logged-in users, use .select() to get the id back for email
    // For guests (anon), just insert without returning (no SELECT policy)
    if (user) {
      const { data: inserted, error: insertError } = await supabase.from("reservations").insert({
        restaurant_id: restaurant.id,
        user_id: user.id,
        date,
        time_slot: timeSlot,
        people_count: parseInt(peopleCount),
        guest_name: guestName.trim(),
        guest_phone: guestPhone.trim(),
        guest_email: guestEmail.trim(),
        preferred_environment_id: environmentId || null,
        notes: notes || null,
        source: "online" as const,
      }).select("id").single();

      setSubmitting(false);
      if (insertError) {
        toast.error("Erro ao criar reserva: " + insertError.message);
        return;
      }
      if (inserted) sendReservationEmail("confirmation", inserted.id);
    } else {
      const { error: insertError } = await supabase.from("reservations").insert({
        restaurant_id: restaurant.id,
        user_id: null,
        date,
        time_slot: timeSlot,
        people_count: parseInt(peopleCount),
        guest_name: guestName.trim(),
        guest_phone: guestPhone.trim(),
        guest_email: guestEmail.trim(),
        preferred_environment_id: environmentId || null,
        notes: notes || null,
        source: "online" as const,
      });

      setSubmitting(false);
      if (insertError) {
        toast.error("Erro ao criar reserva: " + insertError.message);
        return;
      }
    }

    setConfirmed(true);
    toast.success("Reserva criada com sucesso!");
  };

  if (loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center text-muted-foreground">
        Restaurante não encontrado.
      </div>
    );
  }

  return (
    <div className="container py-12">
      <div className="grid gap-8 lg:grid-cols-3">
        {/* Restaurant info */}
        <div className="lg:col-span-2">
          {restaurant.images && restaurant.images.length > 0 ? (
            <div className="aspect-[16/7] overflow-hidden rounded-xl">
              <img
                src={restaurant.images[0]}
                alt={restaurant.name}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="aspect-[16/7] rounded-xl bg-gradient-to-br from-primary/20 to-accent/20" />
          )}
          <div className="mt-6 flex items-center gap-3">
            <h1 className="font-serif text-3xl font-bold">{restaurant.name}</h1>
            {user && (
              <button onClick={() => toggle(restaurant.id)} className="transition-colors">
                <Heart
                  className={`h-6 w-6 ${
                    isFavorite(restaurant.id)
                      ? "fill-red-500 text-red-500"
                      : "text-muted-foreground hover:text-red-400"
                  }`}
                />
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
            {restaurant.location && (
              <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{restaurant.location}</span>
            )}
            {restaurant.phone && (
              <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{restaurant.phone}</span>
            )}
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />{restaurant.table_duration_minutes}min por mesa
            </span>
          </div>
          <p className="mt-4 text-muted-foreground">{restaurant.description}</p>
        </div>

        {/* Reservation form OR confirmation */}
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-xl">
              {confirmed ? "Reserva confirmada!" : "Fazer reserva"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {confirmed ? (
              <div className="space-y-5 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="font-semibold">{restaurant.name}</p>
                  <p className="text-sm text-muted-foreground">
                    📅 {date} às {timeSlot} · {peopleCount} {parseInt(peopleCount) === 1 ? "pessoa" : "pessoas"}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {guestEmail
                    ? `Enviamos um link de gerenciamento para ${guestEmail}.`
                    : "Você receberá uma confirmação em breve."}
                </p>
                {user ? (
                  <Button variant="outline" className="w-full" onClick={() => navigate("/my-reservations")}>
                    Ver minhas reservas
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <Button variant="outline" className="w-full" onClick={() => { setConfirmed(false); setDate(""); setTimeSlot(""); setNotes(""); }}>
                      Fazer outra reserva
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Quer acompanhar suas reservas?{" "}
                      <a href="/signup" className="font-medium text-primary underline underline-offset-2">
                        Crie sua conta
                      </a>
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleReserve} className="space-y-4">
                <div className="space-y-2">
                  <Label>Data</Label>
                  <Input
                    type="date"
                    value={date}
                    onChange={(e) => { setDate(e.target.value); setTimeSlot(""); }}
                    required
                    min={new Date().toISOString().split("T")[0]}
                  />
                  {date && !dateIsOperating && (
                    <p className="text-xs text-destructive">Restaurante fechado neste dia</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Horário</Label>
                  {availableSlots.length > 0 ? (
                    <Select value={timeSlot} onValueChange={setTimeSlot} required>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {availableSlots.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : date && !dateIsOperating ? (
                    <p className="text-sm text-muted-foreground">Sem horários disponíveis</p>
                  ) : (
                    <Select value={timeSlot} onValueChange={setTimeSlot} disabled>
                      <SelectTrigger><SelectValue placeholder="Selecione a data primeiro" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__placeholder" disabled>Selecione uma data</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Pessoas</Label>
                  <Select value={peopleCount} onValueChange={setPeopleCount}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => (
                        <SelectItem key={n} value={n.toString()}>
                          <span className="flex items-center gap-1"><Users className="h-3 w-3" />{n} {n === 1 ? "pessoa" : "pessoas"}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Guest info — inline, always visible for guests; pre-filled for logged-in */}
                {user && profileLoaded && hasName ? (
                  <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                    <UserCheck className="h-4 w-4 text-primary" />
                    <span className="text-muted-foreground">Reserva em nome de</span>
                    <span className="font-medium">{guestName}</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Seu nome <span className="text-destructive">*</span></Label>
                    <Input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Nome completo" required />
                  </div>
                )}

                {user && profileLoaded && hasPhone ? (
                  <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                    <Phone className="h-4 w-4 text-primary" />
                    <span className="text-muted-foreground">WhatsApp</span>
                    <span className="font-medium">{guestPhone}</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>WhatsApp / Telefone <span className="text-destructive">*</span></Label>
                    <Input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="(11) 99999-9999" required />
                  </div>
                )}

                {/* Email — required for confirmation */}
                {user && profileLoaded && guestEmail ? (
                  <div className="flex items-center gap-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                    <span className="text-muted-foreground">📧</span>
                    <span className="text-muted-foreground">E-mail</span>
                    <span className="font-medium">{guestEmail}</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>E-mail <span className="text-destructive">*</span></Label>
                    <Input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="seu@email.com" required />
                  </div>
                )}

                {environments.length > 0 && (
                  <div className="space-y-2">
                    <Label>Ambiente</Label>
                    <Select value={environmentId} onValueChange={setEnvironmentId}>
                      <SelectTrigger><SelectValue placeholder="Sem preferência" /></SelectTrigger>
                      <SelectContent>
                        {environments.map((env) => (
                          <SelectItem key={env.id} value={env.id}>{env.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Observações</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Alguma observação especial?" rows={2} />
                </div>
                <Button type="submit" className="w-full" disabled={submitting || (date !== "" && !dateIsOperating)}>
                  {submitting ? "Reservando..." : "Confirmar reserva"}
                </Button>
                {!user && (
                  <p className="text-center text-xs text-muted-foreground">
                    Sem necessidade de criar conta
                  </p>
                )}
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RestaurantDetail;
