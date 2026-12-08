import { useEffect, useState, useMemo, useCallback } from "react";
import { Link, useParams, useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useAvailability } from "@/hooks/useAvailability";
import { usePublicExperiences } from "@/hooks/useExperiences";
import { isOperatingDay } from "@/lib/operating-hours";
import { sendReservationEmail, sendReservationEmailByLookup, notifyAdminNewReservation } from "@/lib/email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import ExperienceSelector from "@/components/ExperienceSelector";
import ExperienceCatalog from "@/components/ExperienceCatalog";
import { Users, ChevronLeft, CheckCircle2, CalendarDays, Clock, Loader2, Shield, Sparkles, UtensilsCrossed, ListOrdered, Star } from "lucide-react";
import { toast } from "sonner";

import { trackEvent } from "@/lib/analytics";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";

interface GuaranteePolicy {
  id: string;
  is_enabled: boolean;
  value_type: string;
  value_amount: number;
  free_cancellation_hours: number;
  apply_weekends_only: boolean;
  apply_peak_hours_only: boolean;
  apply_min_group_size: number | null;
  apply_specific_dates: string[];
  apply_environments: string[];
  policy_text: string;
  policy_version: number;
  test_mode: boolean;
  test_days: number[];
}

const formatGuaranteeCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

type Step = "decision" | "experience_browse" | "selection" | "identification" | "confirmed";

const RestaurantPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [loading, setLoading] = useState(true);

  // Allow skipping decision page via ?flow=reserve, ?flow=experiences or ?flow=waitlist
  const flowParam = searchParams.get("flow");

  // Step
  const [step, setStep] = useState<Step>(flowParam === "reserve" ? "selection" : flowParam === "experiences" ? "experience_browse" : "decision");

  // Step 1 — Selection
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [peopleCount, setPeopleCount] = useState("2");
  const [environmentId, setEnvironmentId] = useState("");
  const [showLargeGroupInput, setShowLargeGroupInput] = useState(false);

  // Step 2 — Identification
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [reservationStatus, setReservationStatus] = useState<string>("pending");
  const [guaranteeAccepted, setGuaranteeAccepted] = useState(false);
  const [selectedExperienceIds, setSelectedExperienceIds] = useState<string[]>([]);
  const [selectedExperience, setSelectedExperience] = useState<import("@/hooks/useExperiences").Experience | null>(null);
  const [isExperienceFlow, setIsExperienceFlow] = useState(false);
  const [experienceBookedCount, setExperienceBookedCount] = useState(0);

  // Guarantee
  const [guaranteePolicy, setGuaranteePolicy] = useState<GuaranteePolicy | null>(null);

  // Profile
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileLoaded, setProfileLoaded] = useState(false);

  const operatingDays = (restaurant?.operating_days ?? {}) as import("@/lib/operating-hours").OperatingDays;

  const {
    mode,
    loading: availLoading,
    availableSlots,
    environments,
    hasEnvironments,
    getAvailableEnvironmentsForSlot,
    getRemainingCapacity,
    findBestTable,
  } = useAvailability({
    restaurantId: restaurant?.id ?? "",
    date,
    peopleCount: parseInt(peopleCount),
    operatingDays,
    tableDurationMinutes: restaurant?.table_duration_minutes ?? 120,
    maxCapacityPerSlot: restaurant?.max_capacity_per_slot ?? null,
  });

  const { experiences: availableExperiences } = usePublicExperiences(
    restaurant?.id ?? null, date, parseInt(peopleCount)
  );

  // Fetch all active experiences (regardless of date) for decision page
  const { experiences: allExperiences, loading: experiencesLoading } = usePublicExperiences(restaurant?.id ?? null);

  const hasActiveExperiences = allExperiences.length > 0;
  const waitlistEnabled = (restaurant as any)?.waitlist_enabled === true;

  useEffect(() => {
    if (!slug) return;

    if (flowParam === "waitlist") {
      navigate(`/r/${slug}/fila`, { replace: true });
      return;
    }

    if (flowParam || loading || experiencesLoading || step !== "decision") return;

    const optionCount = 1 + (hasActiveExperiences ? 1 : 0) + (waitlistEnabled ? 1 : 0);
    if (optionCount !== 1) return;

    if (waitlistEnabled) {
      navigate(`/r/${slug}/fila`, { replace: true });
      return;
    }

    setIsExperienceFlow(false);
    setSelectedExperience(null);
    setSelectedExperienceIds([]);
    setStep(hasActiveExperiences ? "experience_browse" : "selection");
  }, [flowParam, hasActiveExperiences, loading, experiencesLoading, navigate, slug, step, waitlistEnabled]);

  const toggleExperience = useCallback((id: string) => {
    setSelectedExperienceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const experienceTotalCents = useMemo(() => {
    return availableExperiences
      .filter((e) => selectedExperienceIds.includes(e.id))
      .reduce((sum, e) => {
        const qty = e.pricing_type === "per_person" ? parseInt(peopleCount) : 1;
        return sum + e.price_cents * qty;
      }, 0);
  }, [availableExperiences, selectedExperienceIds, peopleCount]);

  // Fetch restaurant by slug
  useEffect(() => {
    if (!slug) return;
    const fetchRestaurant = async () => {
      // Fetch by slug (any status, owner sees pending; public sees approved)
      const { data } = await (supabase.from("restaurants").select("*") as any)
        .eq("slug", slug)
        .maybeSingle();
      setRestaurant(data);
      setLoading(false);

      // Fetch guarantee policy
      if (data?.id) {
        const { data: gp } = await (supabase
          .from("guarantee_policies")
          .select("*")
          .eq("restaurant_id", data.id)
          .eq("is_enabled", true)
          .maybeSingle() as any);
        setGuaranteePolicy(gp);
      }
    };
    fetchRestaurant();
  }, [slug]);

  // Fetch profile for authenticated users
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

  // Fetch experience bookings count for capacity check
  useEffect(() => {
    if (!selectedExperience || !date || !restaurant?.id) {
      setExperienceBookedCount(0);
      return;
    }
    const fetchBookedCount = async () => {
      // Get reservations linked to this experience for the selected date
      const { data: bookings } = await supabase
        .from("experience_bookings")
        .select("people_count, reservation_id")
        .eq("experience_id", selectedExperience.id)
        .eq("restaurant_id", restaurant.id)
        .in("status", ["pending", "confirmed", "paid"]);

      if (!bookings || bookings.length === 0) {
        setExperienceBookedCount(0);
        return;
      }

      // Filter bookings by date via their linked reservations
      const reservationIds = bookings
        .map((b) => b.reservation_id)
        .filter(Boolean) as string[];

      if (reservationIds.length === 0) {
        setExperienceBookedCount(0);
        return;
      }

      const { data: reservations } = await supabase
        .from("reservations")
        .select("id, date")
        .in("id", reservationIds)
        .eq("date", date)
        .in("status", ["pending", "confirmed", "checked_in"]);

      const validResIds = new Set((reservations ?? []).map((r) => r.id));
      const total = bookings
        .filter((b) => b.reservation_id && validResIds.has(b.reservation_id))
        .reduce((sum, b) => sum + b.people_count, 0);

      setExperienceBookedCount(total);
    };
    fetchBookedCount();
  }, [selectedExperience, date, restaurant?.id]);

  const experienceRemainingSpots = useMemo(() => {
    if (!selectedExperience?.max_participants) return null; // unlimited
    return Math.max(0, selectedExperience.max_participants - experienceBookedCount);
  }, [selectedExperience, experienceBookedCount]);

  const dateIsOperating = date ? isOperatingDay(operatingDays, date) : true;

  // Check if guarantee applies to current selection
  const guaranteeApplies = useMemo(() => {
    if (!guaranteePolicy || !guaranteePolicy.is_enabled) return false;
    const gp = guaranteePolicy;
    
    // Test mode: only on specific days
    if (gp.test_mode && date) {
      const dayOfWeek = new Date(date + "T12:00:00").getDay();
      if (!gp.test_days.includes(dayOfWeek)) return false;
    }
    
    // Weekends only
    if (gp.apply_weekends_only && date) {
      const dayOfWeek = new Date(date + "T12:00:00").getDay();
      if (![0, 5, 6].includes(dayOfWeek)) return false; // Fri, Sat, Sun
    }
    
    // Min group size
    if (gp.apply_min_group_size && parseInt(peopleCount) < gp.apply_min_group_size) return false;
    
    // Specific dates
    if (gp.apply_specific_dates.length > 0 && date && !gp.apply_specific_dates.includes(date)) return false;
    
    // Specific environments
    if (gp.apply_environments.length > 0 && environmentId && !gp.apply_environments.includes(environmentId)) return false;
    
    return true;
  }, [guaranteePolicy, date, peopleCount, environmentId]);

  // Paid experience prepayment replaces the guarantee hold
  const experiencePaysGuarantee = selectedExperienceIds.length > 0 && experienceTotalCents > 0;
  const needsGuarantee = guaranteeApplies && !experiencePaysGuarantee;

  const guaranteeAmount = useMemo(() => {
    if (!guaranteePolicy || !guaranteeApplies) return 0;
    const gp = guaranteePolicy;
    if (gp.value_type === "fixed_per_person") return gp.value_amount * parseInt(peopleCount);
    if (gp.value_type === "fixed_per_table") return gp.value_amount;
    // percentage and full_prepaid would need estimated consumption — use value_amount as flat for now
    return gp.value_amount;
  }, [guaranteePolicy, guaranteeApplies, peopleCount]);

  const showEnvironmentPicker = (mode === "tables" && hasEnvironments) || mode === "environments";
  const slotEnvironments = timeSlot ? getAvailableEnvironmentsForSlot(timeSlot) : environments;

  // Disable days that are not operating
  const calendarDisabledDays = useMemo(() => {
    return (day: Date) => {
      if (day < new Date(new Date().toDateString())) return true;
      const dateStr = format(day, "yyyy-MM-dd");
      if (!isOperatingDay(operatingDays, dateStr)) return true;
      // Experience constraints
      if (selectedExperience) {
        const dayOfWeek = day.getDay();
        if (selectedExperience.available_days && selectedExperience.available_days.length > 0) {
          if (!selectedExperience.available_days.includes(dayOfWeek)) return true;
        }
        if (selectedExperience.available_dates && selectedExperience.available_dates.length > 0) {
          if (!selectedExperience.available_dates.includes(dateStr)) return true;
        }
      }
      return false;
    };
  }, [operatingDays, selectedExperience]);

  const canContinue = !!date && dateIsOperating && !!timeSlot && parseInt(peopleCount) > 0 &&
    (mode !== "environments" || !restaurant?.environment_required || !!environmentId);

  // Handlers
  const handleDateSelect = (day: Date | undefined) => {
    if (!day) return;
    setDate(format(day, "yyyy-MM-dd"));
    setTimeSlot("");
    setEnvironmentId("");
  };

  const handlePeopleChange = (v: string) => {
    setPeopleCount(v);
    setTimeSlot("");
    setEnvironmentId("");
  };

  const goToStep2 = () => {
    if (canContinue) setStep("identification");
  };

  const goBackToStep1 = () => {
    setStep("selection");
  };

  // Re-validate availability when returning to step 2 or submitting
  const revalidateSlot = (): boolean => {
    if (!availableSlots.includes(timeSlot)) {
      toast.error("Este horário não está mais disponível. Selecione outro.");
      setStep("selection");
      setTimeSlot("");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant || submitting) return;

    if (!guestName.trim()) { toast.error("Informe seu nome."); return; }
    const maxPeople = (restaurant as any).max_people_per_reservation;
    if (maxPeople && parseInt(peopleCount) > maxPeople) {
      toast.error(`Máximo de ${maxPeople} pessoas por reserva.`); return;
    }
    if (!guestPhone.trim()) { toast.error("Informe seu telefone/WhatsApp."); return; }
    if (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      toast.error("Informe um e-mail válido."); return;
    }

    // Experience capacity check
    if (isExperienceFlow && experienceRemainingSpots !== null && experienceRemainingSpots < parseInt(peopleCount)) {
      toast.error("Experiência esgotada. Escolha outra data ou experiência.");
      setStep("selection");
      return;
    }

    // Guarantee CDC check
    if (needsGuarantee && !guaranteeAccepted) {
      toast.error("Você precisa aceitar a política de garantia para continuar.");
      return;
    }
    setSubmitting(true);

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

    if (rpcError) {
      setSubmitting(false);
      toast.error('Erro ao processar reserva. Tente novamente.');
      return;
    }

    if (result?.error === 'NO_AVAILABILITY') {
      setSubmitting(false);
      toast.error(result.message);
      setStep("selection");
      setTimeSlot("");
      return;
    }

    if (result?.error === 'CONFIG_ERROR') {
      setSubmitting(false);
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
      } else {
        const lookup = { restaurantId: restaurant.id, date, timeSlot, guestEmail: guestEmail.trim() };
        sendReservationEmailByLookup(reservationStatusResult === 'confirmed' ? 'confirmation' : 'pending', lookup);
      }
      notifyAdminNewReservation(reservationId);
    }

    // If guarantee applies, redirect to Stripe for hold
    if (needsGuarantee && reservationId && guaranteePolicy) {
      try {
        const { data: holdData, error: holdError } = await supabase.functions.invoke("create-guarantee-hold", {
          body: {
            reservation_id: reservationId,
            restaurant_id: restaurant.id,
            amount_cents: guaranteeAmount,
            guest_email: guestEmail.trim(),
            guest_name: guestName.trim(),
            guest_phone: guestPhone.trim(),
            people_count: parseInt(peopleCount),
            policy_version: guaranteePolicy.policy_version,
            policy_text: guaranteePolicy.policy_text,
            user_id: user?.id || null,
          },
        });
        if (holdError) throw holdError;
        if (holdData?.url) {
          window.location.href = holdData.url;
          return;
        }
      } catch (err) {
        console.error("Guarantee hold error:", err);
        toast.error("Erro ao processar garantia. Sua reserva foi criada sem garantia.");
      }
    }

    // If experiences selected with payment, redirect to Stripe checkout (same tab)
    if (experiencePaysGuarantee) {
      let message = "Não foi possível iniciar o pagamento da experiência. Tente novamente.";
      try {
        const { data: expData, error: expError } = await supabase.functions.invoke("create-experience-checkout", {
          body: {
            experience_ids: selectedExperienceIds,
            reservation_id: reservationId,
            restaurant_id: restaurant.id,
            people_count: parseInt(peopleCount),
            guest_name: guestName.trim(),
            guest_email: guestEmail.trim(),
          },
        });
        if (expError) {
          try {
            const body = await (expError as any).context?.json?.();
            if (body?.error) message = body.error;
          } catch { /* ignore */ }
          throw expError;
        }
        if (expData?.url) {
          window.location.href = expData.url;
          return;
        }
        if (expData?.error) message = expData.error;
      } catch (err) {
        console.error("Experience checkout error:", err);
      }
      setSubmitting(false);
      toast.error(message);
      return;
    }

    setSubmitting(false);
    setStep("confirmed");
    toast.success(reservationStatus === 'confirmed' ? "Reserva confirmada!" : "Reserva criada! Aguardando confirmação do restaurante.");
  };

  // Loading state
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

  // Pending restaurants show a simple "not accepting reservations" message
  if (restaurant.status !== "approved") {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="max-w-md text-center space-y-4">
          <h1 className="font-serif text-2xl font-bold text-foreground">
            Este restaurante ainda não está aceitando reservas online.
          </h1>
        </div>
      </div>
    );
  }

  const selectedDate = date ? new Date(date + "T00:00:00") : undefined;
  const formattedDate = selectedDate
    ? format(selectedDate, "dd 'de' MMMM", { locale: ptBR })
    : "";

  // ─── CONFIRMED ────────────────────────────────────
  if (step === "confirmed") {
    const isPending = reservationStatus !== 'confirmed';
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 py-10 text-center">
        <div className={`mb-6 flex h-20 w-20 items-center justify-center rounded-full ${isPending ? 'bg-amber-100' : 'bg-accent/10'}`}>
          {isPending ? (
            <Clock className="h-10 w-10 text-amber-600" />
          ) : (
            <CheckCircle2 className="h-10 w-10 text-accent" />
          )}
        </div>
        <h1 className="font-serif text-2xl font-bold">{isPending ? "Reserva recebida!" : "Reserva confirmada!"}</h1>
        {isPending && (
          <p className="mt-1 text-sm text-muted-foreground">Sua solicitação foi enviada. O restaurante irá confirmar em breve.</p>
        )}
        <p className="mt-2 text-lg font-medium">{restaurant.name}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> {formattedDate}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
            <Clock className="h-3.5 w-3.5" /> {timeSlot}
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
            <Users className="h-3.5 w-3.5" /> {peopleCount} {parseInt(peopleCount) === 1 ? "pessoa" : "pessoas"}
          </span>
        </div>
        {guestEmail && (
          <p className="mt-6 text-sm text-muted-foreground">
            Enviamos os detalhes para <span className="font-medium text-foreground">{guestEmail}</span>
          </p>
        )}
        <div className="mt-8 w-full space-y-3">
          {user ? (
            <Button variant="outline" className="w-full" asChild>
              <Link to="/my-reservations">Ver minhas reservas</Link>
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setStep("selection");
                  setDate("");
                  setTimeSlot("");
                  setNotes("");
                  setEnvironmentId("");
                }}
              >
                Fazer outra reserva
              </Button>
              <p className="text-xs text-muted-foreground">
                Quer acompanhar suas reservas?{" "}
                <Link to="/signup" className="font-medium text-primary underline underline-offset-2">
                  Crie sua conta
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  // ─── DECISION PAGE ─────────────────────────────────
  if (step === "decision") {
    // Count available options: reserve (always), experiences (conditional), waitlist (conditional)
    const availableOptions: ("reserve" | "experiences" | "waitlist")[] = ["reserve"];
    if (hasActiveExperiences) availableOptions.push("experiences");
    if (waitlistEnabled) availableOptions.push("waitlist");

    const handleDecision = (choice: "reserve" | "experiences" | "waitlist") => {
      trackEvent({
        eventType: "decision_page_choice",
        category: "navigation",
        restaurantId: restaurant.id,
        metadata: { choice, hasExperiences: hasActiveExperiences },
      });

      if (choice === "reserve") {
        setIsExperienceFlow(false);
        setSelectedExperience(null);
        setSelectedExperienceIds([]);
        setStep("selection");
      } else if (choice === "experiences") {
        trackEvent({
          eventType: "experience_catalog_view",
          category: "interaction",
          restaurantId: restaurant.id,
        });
        setStep("experience_browse");
      } else if (choice === "waitlist") {
        navigate(`/r/${slug}/fila`);
      }
    };

    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md flex-col px-4 pb-10 pt-6">
        {/* Restaurant header */}
        <div className="mb-8 text-center">
          {restaurant.images && restaurant.images.length > 0 ? (
            <div className="mx-auto mb-4 h-20 w-20 overflow-hidden rounded-full border-2 border-border shadow-sm">
              <img src={restaurant.images[0]} alt={restaurant.name} className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-2xl font-bold text-primary">
              {restaurant.name.charAt(0)}
            </div>
          )}
          <h1 className="font-serif text-2xl font-bold">{restaurant.name}</h1>
          {restaurant.location && (
            <p className="mt-1 text-sm text-muted-foreground">{restaurant.location}</p>
          )}
          <p className="mt-3 text-sm text-muted-foreground">Como podemos ajudar?</p>
        </div>

        {/* Decision cards */}
        <div className="flex flex-col gap-3">
          {/* Reserve table — always shown, primary */}
          <button
            onClick={() => handleDecision("reserve")}
            className="group relative flex items-start gap-4 rounded-2xl border-2 border-primary bg-card p-5 text-left shadow-sm transition-all hover:shadow-md hover:border-primary/80 active:scale-[0.98]"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/20">
              <UtensilsCrossed className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold">Reservar mesa</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">Garanta seu horário em poucos segundos</p>
            </div>
          </button>

          {/* Experiences — only if active */}
          {hasActiveExperiences && (
            <button
              onClick={() => handleDecision("experiences")}
              className="group relative flex items-start gap-4 rounded-2xl border border-border bg-card p-5 text-left shadow-sm transition-all hover:shadow-md hover:border-primary/50 active:scale-[0.98]"
            >
              <div className="absolute -top-2.5 right-3 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
                Exclusivo
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent transition-colors group-hover:bg-accent/20">
                <Star className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold">Experiências exclusivas</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Menus especiais e experiências únicas</p>
              </div>
            </button>
          )}

          {/* Waitlist */}
          <button
            onClick={() => waitlistEnabled && handleDecision("waitlist")}
            disabled={!waitlistEnabled}
            className={`group flex items-start gap-4 rounded-2xl border p-5 text-left shadow-sm transition-all ${
              waitlistEnabled
                ? "border-border bg-card hover:shadow-md hover:border-primary/50 active:scale-[0.98]"
                : "border-border/50 bg-muted/30 opacity-60 cursor-not-allowed"
            }`}
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-muted/80">
              <ListOrdered className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold">Entrar na fila</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {waitlistEnabled ? "Seja avisado quando liberar uma mesa" : "Fila de espera não disponível no momento"}
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }
  // ─── EXPERIENCE BROWSE ─────────────────────────────
  if (step === "experience_browse") {
    const handleExperienceSelect = (exp: import("@/hooks/useExperiences").Experience) => {
      trackEvent({
        eventType: "experience_selected",
        category: "interaction",
        restaurantId: restaurant.id,
        metadata: { experienceId: exp.id, experienceName: exp.name, priceCents: exp.price_cents },
      });
      setSelectedExperience(exp);
      setSelectedExperienceIds([exp.id]);
      setIsExperienceFlow(true);
      // Reset selection fields
      setDate("");
      setTimeSlot("");
      // Auto-set environment if experience specifies exactly one
      if (exp.available_environment_ids?.length === 1) {
        setEnvironmentId(exp.available_environment_ids[0]);
      } else {
        setEnvironmentId("");
      }
      // Set people count to min group size if defined
      if (exp.min_group_size && exp.min_group_size > 1) {
        setPeopleCount(exp.min_group_size.toString());
      }
      setStep("selection");
    };

    return (
      <div className="mx-auto max-w-md px-4 pb-10 pt-6">
        {/* Restaurant mini header */}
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
        </div>

        <ExperienceCatalog
          experiences={allExperiences}
          onSelect={handleExperienceSelect}
          onBack={() => setStep("decision")}
          restaurantName={restaurant.name}
        />
      </div>
    );
  }


  return (
    <div className="mx-auto max-w-md px-4 pb-10 pt-6">
      {/* Restaurant mini header */}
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
        {restaurant.location && (
          <p className="mt-1 text-xs text-muted-foreground">{restaurant.location}</p>
        )}
      </div>

      {/* Step indicator */}
      <div className="mb-6 flex items-center justify-center gap-2">
        <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
          step === "selection" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
        }`}>
          1
        </div>
        <div className="h-px w-8 bg-border" />
        <div className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
          step === "identification" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
        }`}>
          2
        </div>
      </div>

      {/* ─── STEP 1: SELECTION ─────────────────────── */}
      {step === "selection" && (
        <div className="space-y-5">
          {/* Back to decision or experience browse */}
          {!flowParam && (
            <button
              type="button"
              onClick={() => {
                if (isExperienceFlow) {
                  setSelectedExperience(null);
                  setSelectedExperienceIds([]);
                  setIsExperienceFlow(false);
                  setStep("experience_browse");
                } else {
                  setStep("decision");
                }
              }}
              className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" /> Voltar
            </button>
          )}

          {/* Experience selected banner */}
          {isExperienceFlow && selectedExperience && (
            <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              {selectedExperience.image_url ? (
                <img src={selectedExperience.image_url} alt={selectedExperience.name} className="h-14 w-14 rounded-lg object-cover shrink-0" />
              ) : (
                <div className="h-14 w-14 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold">{selectedExperience.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {selectedExperience.duration_minutes}min · {formatGuaranteeCents(selectedExperience.price_cents)}
                  {selectedExperience.pricing_type === "per_person" ? "/pessoa" : "/reserva"}
                </p>
              </div>
            </div>
          )}
          {/* People count */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Quantas pessoas?</Label>
            {(() => {
              const maxByConfig = (restaurant as any).max_people_per_reservation as number | null;
              const maxByCapacity = (() => {
                if (mode === "environments") {
                  const caps = environments.filter(e => (e as any).max_capacity != null).map(e => (e as any).max_capacity as number);
                  return caps.length > 0 ? Math.max(...caps) : 50;
                } else if (mode === "tables") {
                  // Use tables from useAvailability — not available here directly, use max_capacity_per_slot or 50
                  return (restaurant as any).max_capacity_per_slot ?? 50;
                } else {
                  return (restaurant as any).max_capacity_per_slot ?? 50;
                }
              })();
              let maxPeople = maxByConfig ? Math.min(maxByConfig, maxByCapacity) : maxByCapacity;
              // Experience constraints
              if (selectedExperience?.max_group_size) {
                maxPeople = Math.min(maxPeople, selectedExperience.max_group_size);
              }
              const minPeople = selectedExperience?.min_group_size ?? 1;
              const buttonMax = Math.min(10, maxPeople);
              const buttons = Array.from({ length: buttonMax - minPeople + 1 }, (_, i) => minPeople + i);
              const showLargeOption = maxPeople > 10;

              return (
                <>
                  {!showLargeGroupInput ? (
                    <div className="flex flex-wrap gap-2">
                      {buttons.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => handlePeopleChange(n.toString())}
                          className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-medium transition-all ${
                            parseInt(peopleCount) === n && !showLargeGroupInput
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
                          onClick={() => {
                            setShowLargeGroupInput(true);
                            setPeopleCount("11");
                            setTimeSlot("");
                            setEnvironmentId("");
                          }}
                          className={`flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium transition-all ${
                            showLargeGroupInput
                              ? "bg-primary text-primary-foreground shadow-md"
                              : "bg-muted text-foreground hover:bg-muted/80"
                          }`}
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
                          inputMode="numeric"
                          min={1}
                          max={maxPeople}
                          value={peopleCount}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "") {
                              handlePeopleChange("");
                              return;
                            }
                            const n = parseInt(raw, 10);
                            if (Number.isNaN(n)) return;
                            // Allow free typing; only clamp the upper bound to avoid exceeding capacity.
                            const capped = n > maxPeople ? maxPeople : n;
                            handlePeopleChange(capped.toString());
                          }}
                          onBlur={() => {
                            const n = parseInt(peopleCount, 10);
                            if (!peopleCount || Number.isNaN(n) || n < 1) {
                              handlePeopleChange("1");
                            }
                          }}
                          className="w-24"
                        />
                        <span className="text-sm text-muted-foreground">pessoas</span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowLargeGroupInput(false);
                            handlePeopleChange("2");
                          }}
                          className="text-xs text-primary underline"
                        >
                          Voltar
                        </button>
                      </div>
                      <p className="text-xs text-muted-foreground">Máximo de {maxPeople} pessoas para este horário.</p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Date picker */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Quando?</Label>
            <div className="flex justify-center rounded-xl border border-border bg-card p-2">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleDateSelect}
                disabled={calendarDisabledDays}
                locale={ptBR}
                className="!p-0"
              />
            </div>
          </div>

          {/* Environment picker — hide if experience pre-selects environment */}
          {showEnvironmentPicker && date && dateIsOperating && !(selectedExperience?.available_environment_ids?.length === 1) && (
            <div className="space-y-2">
              <Label className="text-sm font-semibold">
                Ambiente {mode === "environments" && restaurant?.environment_required ? <span className="text-destructive">*</span> : ""}
              </Label>
              <Select value={environmentId} onValueChange={(v) => { setEnvironmentId(v); setTimeSlot(""); }}>
                <SelectTrigger><SelectValue placeholder={mode === "environments" ? "Selecione o ambiente" : "Sem preferência"} /></SelectTrigger>
                <SelectContent>
                  {mode === "tables" && <SelectItem value="__any">Sem preferência</SelectItem>}
                  {(selectedExperience?.available_environment_ids?.length
                    ? slotEnvironments.filter((env) => selectedExperience.available_environment_ids.includes(env.id))
                    : slotEnvironments
                  ).map((env) => (
                    <SelectItem key={env.id} value={env.id}>{env.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Time slots */}
          {date && dateIsOperating && (
            <div className="space-y-2">
              <Label className="text-sm font-semibold">Horário</Label>
              {availLoading ? (
                <div className="flex items-center justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : (() => {
                // If experience is at capacity for this date, show no slots
                if (isExperienceFlow && experienceRemainingSpots !== null && experienceRemainingSpots < parseInt(peopleCount)) {
                  return (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Experiência esgotada para esta data ({experienceBookedCount}/{selectedExperience?.max_participants} lugares ocupados)
                    </p>
                  );
                }
                const filteredSlots = selectedExperience?.available_time_slots?.length
                  ? availableSlots.filter((s) => selectedExperience.available_time_slots.includes(s))
                  : availableSlots;
                return filteredSlots.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      {filteredSlots.map((s) => {
                        const remaining = getRemainingCapacity(s, environmentId || null);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setTimeSlot(s)}
                            className={`relative rounded-lg border px-2 py-2.5 text-sm font-medium transition-all ${
                              timeSlot === s
                                ? "border-primary bg-primary text-primary-foreground shadow-md"
                                : "border-border bg-card text-foreground hover:border-primary/50"
                            }`}
                          >
                            {s}
                            {remaining !== null && (
                              <span className={`block text-[10px] font-normal ${
                                timeSlot === s ? "text-primary-foreground/70" : "text-muted-foreground"
                              }`}>
                                {remaining} {remaining === 1 ? "vaga" : "vagas"}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {isExperienceFlow && experienceRemainingSpots !== null && (
                      <p className="text-xs text-muted-foreground text-center">
                        {experienceRemainingSpots} {experienceRemainingSpots === 1 ? "lugar disponível" : "lugares disponíveis"} para esta experiência
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    {isExperienceFlow
                      ? "Sem disponibilidade para essa experiência nesta data"
                      : `Sem horários disponíveis para ${peopleCount} ${parseInt(peopleCount) === 1 ? "pessoa" : "pessoas"}`}
                  </p>
                );
              })()}
            </div>
          )}

          {/* Guarantee info banner (Step 1) */}
          {needsGuarantee && guaranteePolicy && (
            <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Reserva com garantia</p>
                <p className="text-xs text-muted-foreground">
                  Depósito de {formatGuaranteeCents(guaranteeAmount)} para garantir sua mesa.
                  Será devolvido ou abatido no consumo caso você compareça.
                </p>
                <p className="text-xs text-muted-foreground">
                  Cancelamento gratuito com até {guaranteePolicy.free_cancellation_hours}h de antecedência.
                </p>
              </div>
            </div>
          )}

          {date && !dateIsOperating && (
            <p className="text-center text-sm text-destructive">Restaurante fechado neste dia</p>
          )}

          {/* Continue button */}
          <Button
            className="w-full"
            size="lg"
            disabled={!canContinue}
            onClick={goToStep2}
          >
            Continuar
          </Button>
        </div>
      )}

      {/* ─── STEP 2: IDENTIFICATION ───────────────── */}
      {step === "identification" && (
        <div className="space-y-5">
          {/* Back button */}
          <button
            type="button"
            onClick={goBackToStep1}
            className="flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" /> Alterar seleção
          </button>

          {/* Reservation summary */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-4 py-3">
            <div className="flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1 font-medium">
                <CalendarDays className="h-3.5 w-3.5 text-primary" /> {formattedDate}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="flex items-center gap-1 font-medium">
                <Clock className="h-3.5 w-3.5 text-primary" /> {timeSlot}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="flex items-center gap-1 font-medium">
                <Users className="h-3.5 w-3.5 text-primary" /> {peopleCount}
              </span>
            </div>
          </div>

          {/* Experience summary in identification step */}
          {isExperienceFlow && selectedExperience && (
            <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              <div className="text-sm">
                <span className="font-semibold">{selectedExperience.name}</span>
                <span className="text-muted-foreground ml-2">
                  {formatGuaranteeCents(experienceTotalCents || selectedExperience.price_cents * parseInt(peopleCount))}
                </span>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome <span className="text-destructive">*</span></Label>
              <Input
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Seu nome completo"
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>WhatsApp / Telefone <span className="text-destructive">*</span></Label>
              <Input
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="(11) 99999-9999"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>E-mail <span className="text-destructive">*</span></Label>
              <Input
                type="email"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Alergias, cadeira infantil, aniversário..."
                rows={2}
              />
            </div>

            {/* Experience selector — only for normal flow, not experience-first */}
            {!isExperienceFlow && availableExperiences.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-card p-4">
                <ExperienceSelector
                  experiences={availableExperiences}
                  selectedIds={selectedExperienceIds}
                  onToggle={toggleExperience}
                  peopleCount={parseInt(peopleCount)}
                />
                {experienceTotalCents > 0 && (
                  <div className="flex items-center justify-between border-t pt-3 mt-3">
                    <span className="text-sm font-medium">Total experiências</span>
                    <span className="text-sm font-bold text-primary">
                      {formatGuaranteeCents(experienceTotalCents)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {experiencePaysGuarantee && (
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Shield className="h-4 w-4 shrink-0 text-primary" /> O pagamento da experiência garante sua reserva.
              </p>
            )}

            {/* Guarantee CDC section (Step 2) */}
            {needsGuarantee && guaranteePolicy && (
              <div className="space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-start gap-2">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold">Garantia de reserva: {formatGuaranteeCents(guaranteeAmount)}</p>
                    <p className="text-xs text-muted-foreground">{guaranteePolicy.policy_text}</p>
                    <p className="text-xs text-muted-foreground">
                      Cancelamento gratuito com até {guaranteePolicy.free_cancellation_hours}h de antecedência.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="guarantee-accept"
                    checked={guaranteeAccepted}
                    onCheckedChange={(v) => setGuaranteeAccepted(!!v)}
                  />
                  <label htmlFor="guarantee-accept" className="text-xs leading-snug text-foreground cursor-pointer">
                    Li e concordo com a política de garantia de reserva. Autorizo a pré-autorização no valor indicado.
                  </label>
                </div>
              </div>
            )}

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={submitting || (needsGuarantee && !guaranteeAccepted)}
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> {needsGuarantee ? "Processando garantia..." : "Confirmando..."}
                </span>
              ) : needsGuarantee ? (
                <span className="flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Confirmar e garantir mesa
                </span>
              ) : (
                "Confirmar Reserva"
              )}
            </Button>

            {!user && (
              <p className="text-center text-xs text-muted-foreground">
                Sem necessidade de criar conta
              </p>
            )}
          </form>
        </div>
      )}
    </div>
  );
};

export default RestaurantPublic;
