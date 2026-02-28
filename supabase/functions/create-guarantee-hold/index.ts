import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const log = (step: string, details?: unknown) =>
  console.log(`[GUARANTEE-HOLD] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);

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
      reservation_id,
      restaurant_id,
      amount_cents,
      guest_email,
      guest_name,
      people_count,
      policy_version,
      policy_text,
      ip_address,
      user_agent,
      guest_phone,
      user_id,
    } = await req.json();

    if (!reservation_id || !restaurant_id || !amount_cents || !guest_email) {
      throw new Error("Missing required fields");
    }

    log("Request received", { reservation_id, amount_cents, guest_email });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Find or create Stripe customer
    const customers = await stripe.customers.list({ email: guest_email, limit: 1 });
    let customerId: string;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        email: guest_email,
        name: guest_name || undefined,
      });
      customerId = customer.id;
    }
    log("Customer", { customerId });

    // Create Checkout Session with capture_method: manual (pre-authorization / hold)
    const origin = req.headers.get("origin") || "https://gotabli.lovable.app";

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "brl",
            product_data: {
              name: "Garantia de Reserva",
              description: `Pré-autorização de ${(amount_cents / 100).toFixed(2).replace(".", ",")} para garantir sua mesa. Será liberada ou abatida no consumo.`,
            },
            unit_amount: amount_cents,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      payment_intent_data: {
        capture_method: "manual",
        metadata: {
          reservation_id,
          restaurant_id,
          type: "guarantee_hold",
        },
      },
      success_url: `${origin}/r/guarantee-success?reservation_id=${reservation_id}`,
      cancel_url: `${origin}/r/guarantee-cancel?reservation_id=${reservation_id}`,
      metadata: {
        reservation_id,
        restaurant_id,
        type: "guarantee_hold",
      },
    });

    log("Checkout session created", { sessionId: session.id });

    // Record the guarantee transaction (pending hold)
    const { error: txError } = await supabaseAdmin
      .from("guarantee_transactions")
      .insert({
        reservation_id,
        restaurant_id,
        amount_cents,
        status: "hold",
        hold_at: new Date().toISOString(),
        stripe_payment_intent_id: session.payment_intent as string,
      });

    if (txError) {
      log("Warning: failed to record transaction", { error: txError.message });
    }

    // Record CDC consent
    const { error: consentError } = await supabaseAdmin
      .from("guarantee_consent_logs")
      .insert({
        reservation_id,
        restaurant_id,
        policy_version: policy_version || 1,
        policy_text_snapshot: policy_text || "",
        ip_address: ip_address || null,
        user_agent: user_agent || null,
        guest_name: guest_name || "N/A",
        guest_email: guest_email || null,
        guest_phone: guest_phone || null,
        user_id: user_id || null,
      });

    if (consentError) {
      log("Warning: failed to record consent", { error: consentError.message });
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
