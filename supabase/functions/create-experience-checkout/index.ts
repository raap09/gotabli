import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { computeExperienceFee, feePerTicketCents } from "../_shared/platformFee.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const log = (step: string, details?: unknown) =>
  console.log(`[EXP-CHECKOUT] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  try {
    const {
      experience_ids,
      reservation_id,
      restaurant_id,
      people_count: bodyPeopleCount,
      guest_name,
      guest_email,
    } = await req.json();

    if (!experience_ids?.length || !restaurant_id || !guest_email) {
      throw new Error("Missing required fields");
    }

    let people_count: number = Number(bodyPeopleCount) || 1;
    let reservationDate: string | null = null;
    if (reservation_id) {
      const { data: reservation } = await supabaseAdmin
        .from("reservations")
        .select("people_count, date, restaurant_id")
        .eq("id", reservation_id)
        .maybeSingle();
      if (!reservation || reservation.restaurant_id !== restaurant_id) {
        return new Response(JSON.stringify({ error: "Reserva não encontrada." }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400,
        });
      }
      people_count = reservation.people_count;
      reservationDate = reservation.date;
    }

    log("Request", { experience_ids, reservation_id, people_count, guest_email });

    // Fetch experiences
    const { data: experiences, error: expErr } = await supabaseAdmin
      .from("experiences")
      .select("*")
      .in("id", experience_ids)
      .eq("restaurant_id", restaurant_id)
      .eq("is_active", true);

    if (expErr || !experiences?.length) {
      throw new Error("Experiences not found");
    }

    if (reservationDate) {
      for (const exp of experiences as any[]) {
        if (!exp.max_participants) continue;
        const { data: booked } = await supabaseAdmin.rpc("get_experience_booked_count", {
          _experience_id: exp.id, _date: reservationDate,
        });
        if ((Number(booked) || 0) + people_count > exp.max_participants) {
          return new Response(JSON.stringify({ error: "Experiência esgotada para esta data." }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 409,
          });
        }
      }
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const { data: payAcct } = await supabaseAdmin
      .from("restaurant_payment_accounts")
      .select("stripe_account_id, charges_enabled")
      .eq("restaurant_id", restaurant_id)
      .maybeSingle();
    if (!payAcct?.charges_enabled) {
      return new Response(JSON.stringify({ error: "Este restaurante ainda não está aceitando pagamentos online." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400,
      });
    }

    // Build line items
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = experiences.map((exp: any) => {
      const qty = exp.pricing_type === "per_person" ? (people_count || 1) : 1;
      return {
        price_data: {
          currency: "brl",
          product_data: {
            name: exp.name,
            description: exp.description || undefined,
          },
          unit_amount: exp.price_cents,
        },
        quantity: qty,
      };
    });

    for (const exp of experiences as any[]) {
      if (exp.platform_fee_payer === "guest") {
        const qty = exp.pricing_type === "per_person" ? (people_count || 1) : 1;
        lineItems.push({
          price_data: {
            currency: "brl",
            product_data: { name: `Taxa de serviço GoTabli – ${exp.name}` },
            unit_amount: feePerTicketCents(exp.price_cents),
          },
          quantity: qty,
        });
      }
    }

    const origin = req.headers.get("origin") || "https://gotabli.lovable.app";

    const totalFeeCents = (experiences as any[]).reduce((sum, exp) => {
      const qty = exp.pricing_type === "per_person" ? (people_count || 1) : 1;
      return sum + feePerTicketCents(exp.price_cents) * qty;
    }, 0);

    // Destination charge: GoTabli pays card processing out of its fee, restaurant receives the rest.
    const session = await stripe.checkout.sessions.create({
      customer_email: guest_email,
      payment_intent_data: {
        application_fee_amount: totalFeeCents,
        transfer_data: { destination: payAcct.stripe_account_id },
      },
      line_items: lineItems,
      mode: "payment",
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${origin}/r/experience-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/r/experience-cancel`,
      metadata: {
        reservation_id: reservation_id || "",
        restaurant_id,
        experience_ids: experience_ids.join(","),
        type: "experience_prepaid",
      },
    });

    log("Session created", { sessionId: session.id });

    // Create booking records
    for (const exp of experiences as any[]) {
      const qty = exp.pricing_type === "per_person" ? (people_count || 1) : 1;
      const { feeCents, guestTotalCents } = computeExperienceFee(exp.price_cents, qty, exp.platform_fee_payer === "guest" ? "guest" : "restaurant");
      const totalCents = guestTotalCents;

      await supabaseAdmin.from("experience_bookings").insert({
        experience_id: exp.id,
        reservation_id: reservation_id || null,
        restaurant_id,
        people_count: people_count || 1,
        total_amount_cents: totalCents,
        platform_fee_cents: feeCents,
        stripe_account_id: payAcct.stripe_account_id,
        charge_type: "destination",
        status: "pending",
        stripe_checkout_session_id: session.id,
        guest_name: guest_name || "N/A",
        guest_email,
      });
    }

    return new Response(JSON.stringify({ url: session.url, session_id: session.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
