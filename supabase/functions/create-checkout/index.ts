import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Price IDs are now passed from the frontend (sourced from the products table)
// Fallback defaults kept for backwards compatibility
let FALLBACK_CORE_PRICE_ID = "price_1T1XR3Gr089CMKwl1qngt7Fv";

const logStep = (step: string, details?: unknown) => {
  console.log(`[CREATE-CHECKOUT] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated");
    logStep("User authenticated", { email: user.email });

    const { price_id, mode = "subscription", restaurant_id, trial_days } = await req.json();
    const selectedPriceId = price_id || FALLBACK_CORE_PRICE_ID;
    logStep("Checkout request", { price_id: selectedPriceId, mode, restaurant_id, trial_days });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    // Find or reference existing Stripe customer
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId: string | undefined;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    const origin = req.headers.get("origin") || "https://gotabli.lovable.app";

    const sessionParams: Stripe.Checkout.SessionCreateParams = {
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      line_items: [{ price: selectedPriceId, quantity: 1 }],
      mode: mode as "subscription" | "payment",
      success_url: `${origin}/admin/subscription?checkout=success`,
      cancel_url: `${origin}/admin/subscription?checkout=cancel`,
      metadata: {
        user_id: user.id,
        restaurant_id: restaurant_id || "",
      },
    };

    // For subscriptions, allow trial if trial_days is specified or if it's the default core plan
    const effectiveTrialDays = trial_days ?? (selectedPriceId === FALLBACK_CORE_PRICE_ID ? 7 : 0);
    if (mode === "subscription" && effectiveTrialDays > 0) {
      sessionParams.subscription_data = {
        trial_period_days: effectiveTrialDays,
        metadata: { restaurant_id: restaurant_id || "", user_id: user.id },
      };
    }

    const session = await stripe.checkout.sessions.create(sessionParams);
    logStep("Checkout session created", { sessionId: session.id });

    // Save stripe_customer_id to subscriptions table
    if (restaurant_id && customerId) {
      const { error: updateError } = await supabaseAdmin
        .from("subscriptions")
        .update({ stripe_customer_id: customerId })
        .eq("restaurant_id", restaurant_id);
      if (updateError) {
        logStep("Warning: failed to save stripe_customer_id", { error: updateError.message });
      } else {
        logStep("Saved stripe_customer_id", { customerId, restaurantId: restaurant_id });
      }
    }

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
