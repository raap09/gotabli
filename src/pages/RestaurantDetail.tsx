import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MapPin, Phone, Users, UserCheck, Heart, CheckCircle2, Info, Clock } from "lucide-react";
import { toast } from "sonner";
import { isOperatingDay } from "@/lib/operating-hours";
import { sendReservationEmail, sendReservationEmailByLookup, notifyAdminNewReservation } from "@/lib/email";
import { useFavorites } from "@/hooks/useFavorites";
import { useAvailability } from "@/hooks/useAvailability";
import type { Tables } from "@/integrations/supabase/types";
import RestaurantReviews from "@/components/RestaurantReviews";

const RestaurantDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isFavorite, toggle } = useFavorites();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);

  // Profile data
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileLoaded, setProfileLoaded] = useState(false);

  // Form state
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [peopleCount, setPeopleCount] = useState("2");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [environmentId, setEnvironmentId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [reservationStatus, setReservationStatus] = useState<string>("pending");

  const operatingDays = (restaurant?.operating_days ?? {}) as import("@/lib/operating-hours").OperatingDays;

  const {
    mode,
    loading: availLoading,
    availableSlots,
    environments,
    hasEnvironments,
    getAvailableEnvironmentsForSlot,
    getAvailableTablesForSlot,
    getRemainingCapacity,
    isExclusiveEnvTaken,
    findBestTable,
  } = useAvailability({
    restaurantId: id ?? "",
    date,
    peopleCount: parseInt(peopleCount),
    operatingDays,
    tableDurationMinutes: restaurant?.table_duration_minutes ?? 120,
    maxCapacityPerSlot: (restaurant as any)?.max_capacity_per_slot ?? null,
  });

  // Fetch restaurant
  useEffect(() => {
    if (!id) return;
    supabase.from("restaurants").select("*").eq("id", id).single().then(({ data }) => {
      setRestaurant(data);
      setLoading(false);
    });
  }, [id]);

  // Fetch profile
  useEffect(() => {
    if (!user) { setProfileLoaded(true); return; }
    const fetchProfile = async () => {
      const { data } = await supabase.from("profiles").select("name, phone, email").eq("id", user.id).maybeSingle();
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

  const dateIsOperating = date ? isOperatingDay(operatingDays, date) : true;
  const hasName = !!profileName;
  const hasPhone = !!profilePhone;

  // Available environments for current slot
  const slotEnvironments = timeSlot ? getAvailableEnvironmentsForSlot(timeSlot) : environments;

  const selectedEnv = environmentId ? environments.find((e) => e.id === environmentId) : undefined;
  const selectedEnvMinPeople = (selectedEnv as any)?.min_people as number | null | undefined;
  const selectedEnvIsExclusive = !!(selectedEnv as any)?.is_exclusive;
  const selectedEnvMessage = (selectedEnv as any)?.booking_message as string | null | undefined;

  // Reset dependent fields when parent changes
  const handleDateChange = (v: string) => {
    setDate(v);
    setTimeSlot("");
    setEnvironmentId("");
  };

  const handlePeopleChange = (v: string) => {
    setPeopleCount(v);
    setTimeSlot("");
    setEnvironmentId("");
  };

  const handleReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || submitting) return;

    if (!guestName.trim()) { toast.error("Informe seu nome."); return; }
    if (!guestPhone.trim()) { toast.error("Informe seu telefone/WhatsApp."); return; }
    if (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      toast.error("Informe um e-mail válido."); return;
    }
    if (!isOperatingDay(operatingDays, date)) { toast.error("O restaurante não funciona neste dia."); return; }
    if (selectedEnvMinPeople != null && parseInt(peopleCount) < selectedEnvMinPeople) {
      toast.error(`Este ambiente exige no mínimo ${selectedEnvMinPeople} pessoas.`);
      return;
    }

    setSubmitting(true);

    // Update profile if needed
    if (user) {
      const profileUpdates: Record<string, string> = {};
      if (guestName && guestName !== profileName) profileUpdates.name = guestName;
      if (guestPhone && guestPhone !== profilePhone) profileUpdates.phone = guestPhone;
      if (Object.keys(profileUpdates).length > 0) {
        await supabase.from("profiles").update(profileUpdates).eq("id", user.id);
      }
    }

    const { data: { session: currentSession } } = await supabase.auth.getSession();

    const { data: result, error: rpcError } = await supabase.rpc('create_reservation_safe' as any, {
      _restaurant_id:    restaurant.id,
      _date:             date,
      _time_slot:        timeSlot,
      _people_count:     parseInt(peopleCount),
      _guest_name:       guestName.trim(),
      _guest_phone:      guestPhone.trim(),
      _guest_email:      guestEmail.trim(),
      _notes:            notes || null,
      _preferred_env_id: environmentId || null,
      _table_id:         null,
      _user_id:          currentSession?.user?.id ?? null,
      _source:           'online',
    });

    setSubmitting(false);

    if (rpcError) {
      toast.error('Erro ao processar reserva. Tente novamente.');
      return;
    }

    if (result?.error === 'NO_AVAILABILITY') {
      toast.error(result.message);
      return;
    }

    if (result?.error === 'CONFIG_ERROR') {
      toast.error('Este restaurante não está aceitando reservas no momento. Tente novamente mais tarde.');
      return;
    }

    const reservationId: string | null = result?.id ?? null;
    const reservationStatusResult: string = result?.status ?? 'pending';
    setReservationStatus(reservationStatusResult);

    // Send notifications
    if (reservationId) {
      if (currentSession?.user) {
        sendReservationEmail(reservationStatusResult === 'confirmed' ? 'confirmation' : 'pending', reservationId);
        notifyAdminNewReservation(reservationId);
      } else {
        const lookup = { restaurantId: restaurant.id, date, timeSlot, guestEmail: guestEmail.trim() };
        sendReservationEmailByLookup(reservationStatusResult === 'confirmed' ? 'confirmation' : 'pending', lookup);
        supabase.functions.invoke("notify-admin-new-reservation", {
          body: { lookup, eventType: "new_reservation_admin" },
        }).catch((e) => console.error("Admin notification error:", e));
      }
    }

    setConfirmed(true);
    toast.success(reservationStatusResult === 'confirmed' ? "Reserva confirmada!" : "Reserva criada! Aguardando confirmação do restaurante.");
  };

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Restaurante não encontrado.</div>;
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

  // Should we show environment selection?
  const showEnvironmentPicker = (mode === "tables" && hasEnvironments) || mode === "environments";

  return (
    <div className="container py-12">
      <div className="grid gap-8 lg:grid-cols-3">
        {/* Restaurant info */}
        <div className="lg:col-span-2">
          {restaurant.images && restaurant.images.length > 0 ? (
            <div className="aspect-[16/7] overflow-hidden rounded-xl">
              <img src={restaurant.images[0]} alt={restaurant.name} className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="aspect-[16/7] rounded-xl bg-gradient-to-br from-primary/20 to-accent/20" />
          )}
          <div className="mt-6 flex items-center gap-3">
            <h1 className="font-serif text-3xl font-bold">{restaurant.name}</h1>
            {user && (
              <button onClick={() => toggle(restaurant.id)} className="transition-colors">
                <Heart className={`h-6 w-6 ${isFavorite(restaurant.id) ? "fill-red-500 text-red-500" : "text-muted-foreground hover:text-red-400"}`} />
              </button>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted-foreground">
            {restaurant.location && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{restaurant.location}</span>}
            {restaurant.phone && <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{restaurant.phone}</span>}
            
          </div>
          <p className="mt-4 text-muted-foreground">{restaurant.description}</p>

          <RestaurantReviews restaurantId={restaurant.id} />
        </div>

        {/* Reservation form OR confirmation */}
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-xl">
              {confirmed ? (reservationStatus === 'confirmed' ? "Reserva confirmada!" : "Reserva recebida!") : "Fazer reserva"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {confirmed ? (
              <div className="space-y-5 text-center">
                <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${reservationStatus === 'confirmed' ? 'bg-primary/10' : 'bg-amber-100'}`}>
                  {reservationStatus === 'confirmed' ? (
                    <CheckCircle2 className="h-8 w-8 text-primary" />
                  ) : (
                    <Clock className="h-8 w-8 text-amber-600" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="font-semibold">{restaurant.name}</p>
                  {reservationStatus !== 'confirmed' && (
                    <p className="text-xs text-amber-600">Sua solicitação foi enviada. O restaurante irá confirmar em breve.</p>
                  )}
                  <p className="text-sm text-muted-foreground">
                    📅 {date} às {timeSlot} · {peopleCount} {parseInt(peopleCount) === 1 ? "pessoa" : "pessoas"}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {guestEmail ? `Enviamos um link de gerenciamento para ${guestEmail}.` : "Você receberá uma confirmação em breve."}
                </p>
                {user ? (
                  <Button variant="outline" className="w-full" onClick={() => navigate("/my-reservations")}>Ver minhas reservas</Button>
                ) : (
                  <div className="space-y-3">
                    <Button variant="outline" className="w-full" onClick={() => { setConfirmed(false); setDate(""); setTimeSlot(""); setNotes(""); setEnvironmentId(""); }}>
                      Fazer outra reserva
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Quer acompanhar suas reservas?{" "}
                      <Link to="/signup" className="font-medium text-primary underline underline-offset-2">Crie sua conta</Link>
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleReserve} className="space-y-4">
                {/* 1. People count - first because it affects availability */}
                <div className="space-y-2">
                  <Label>Pessoas</Label>
                  {(() => {
                    const maxByConfig = (restaurant as any).max_people_per_reservation as number | null;
                    const maxByCapacity = (() => {
                      if (mode === "environments") {
                        const caps = environments.filter(e => (e as any).max_capacity != null).map(e => (e as any).max_capacity as number);
                        return caps.length > 0 ? Math.max(...caps) : 50;
                      } else if (mode === "tables") {
                        return (restaurant as any).max_capacity_per_slot ?? 50;
                      } else {
                        return (restaurant as any).max_capacity_per_slot ?? 50;
                      }
                    })();
                    const maxPeople = maxByConfig ? Math.min(maxByConfig, maxByCapacity) : maxByCapacity;
                    const buttonMax = Math.min(10, maxPeople);
                    const buttons = Array.from({ length: buttonMax }, (_, i) => i + 1);
                    const showLargeOption = maxPeople > 10;
                    const isLargeGroup = parseInt(peopleCount) > 10;

                    return (
                      <>
                        {!isLargeGroup ? (
                          <div className="flex flex-wrap gap-2">
                            {buttons.map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => handlePeopleChange(n.toString())}
                                className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium transition-all ${
                                  parseInt(peopleCount) === n
                                    ? "bg-primary text-primary-foreground shadow-md"
                                    : "bg-muted text-foreground hover:bg-muted/80"
                                }`}
                              >
                                {n}
                              </button>
                            ))}
                            {showLargeOption && (
                              <button
                                type="button"
                                onClick={() => handlePeopleChange("11")}
                                className="flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium bg-muted text-foreground hover:bg-muted/80 transition-all"
                              >
                                Grupo maior
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center gap-3">
                              <Input
                                type="number"
                                min={1}
                                max={maxPeople}
                                value={peopleCount}
                                onChange={(e) => {
                                  const val = Math.max(1, Math.min(maxPeople, parseInt(e.target.value) || 1));
                                  handlePeopleChange(val.toString());
                                }}
                                className="w-24"
                              />
                              <span className="text-sm text-muted-foreground">pessoas</span>
                              <button type="button" onClick={() => handlePeopleChange("2")} className="text-xs text-primary underline">Voltar</button>
                            </div>
                            <p className="text-xs text-muted-foreground">Máximo de {maxPeople} pessoas.</p>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* 2. Date */}
                <div className="space-y-2">
                  <Label>Data</Label>
                  <Input type="date" value={date} onChange={(e) => handleDateChange(e.target.value)} required min={new Date().toISOString().split("T")[0]} />
                  {date && !dateIsOperating && <p className="text-xs text-destructive">Restaurante fechado neste dia</p>}
                </div>

                {/* 3. Environment (if applicable) */}
                {showEnvironmentPicker && date && dateIsOperating && (
                  <div className="space-y-2">
                    <Label>Ambiente {mode === "environments" ? <span className="text-destructive">*</span> : ""}</Label>
                    <Select value={environmentId} onValueChange={(v) => { setEnvironmentId(v); setTimeSlot(""); }}>
                      <SelectTrigger><SelectValue placeholder={mode === "environments" ? "Selecione o ambiente" : "Sem preferência"} /></SelectTrigger>
                      <SelectContent>
                        {mode === "tables" && <SelectItem value="__any">Sem preferência</SelectItem>}
                        {environments.map((env) => (
                          <SelectItem key={env.id} value={env.id}>
                            {env.name}
                            {(env as any).is_exclusive ? " • exclusivo" : ""}
                            {(env as any).min_people ? ` • mín. ${(env as any).min_people} pessoas` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {selectedEnvMessage && (
                      <p className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-primary">
                        {selectedEnvMessage}
                      </p>
                    )}
                    {selectedEnvMinPeople != null && parseInt(peopleCount) < selectedEnvMinPeople && (
                      <p className="text-xs text-destructive">
                        Este ambiente exige no mínimo {selectedEnvMinPeople} pessoas.
                      </p>
                    )}
                  </div>
                )}

                {/* 4. Time slot */}
                <div className="space-y-2">
                  <Label>Horário</Label>
                  {availLoading ? (
                    <div className="h-10 animate-pulse rounded-md bg-muted" />
                  ) : availableSlots.length > 0 ? (
                    <Select value={timeSlot} onValueChange={setTimeSlot} required>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {availableSlots.map((s) => {
                          const remaining = getRemainingCapacity(s, environmentId || null);
                          if (selectedEnvIsExclusive) {
                            const taken = isExclusiveEnvTaken(s, selectedEnv);
                            return (
                              <SelectItem key={s} value={s} disabled={taken}>
                                {s}
                                <span className="ml-2 text-xs text-muted-foreground">
                                  ({taken ? "Reservado" : "Disponível"})
                                </span>
                              </SelectItem>
                            );
                          }
                          return (
                            <SelectItem key={s} value={s}>
                              {s}
                              {remaining !== null && <span className="ml-2 text-xs text-muted-foreground">({remaining} vagas)</span>}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  ) : date && dateIsOperating ? (
                    <p className="text-sm text-muted-foreground">Sem horários disponíveis para {parseInt(peopleCount)} {parseInt(peopleCount) === 1 ? "pessoa" : "pessoas"}</p>
                  ) : (
                    <Select disabled><SelectTrigger><SelectValue placeholder="Selecione a data primeiro" /></SelectTrigger><SelectContent><SelectItem value="__" disabled>-</SelectItem></SelectContent></Select>
                  )}
                </div>

                {/* Guest info */}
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

                <div className="space-y-2">
                  <Label>Observações</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Alguma observação especial?" rows={2} />
                </div>

                <Button type="submit" className="w-full" disabled={submitting || (date !== "" && !dateIsOperating)}>
                  {submitting ? "Reservando..." : "Confirmar reserva"}
                </Button>

                {!user && <p className="text-center text-xs text-muted-foreground">Sem necessidade de criar conta</p>}
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default RestaurantDetail;
