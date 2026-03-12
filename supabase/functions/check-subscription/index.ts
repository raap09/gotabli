import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Core product ID kept as fallback; frontend should use the products table
const CORE_PRODUCT_ID = "prod_TzWUt9QqsY6Wsj";

const logStep = (step: string, details?: unknown) => {
  console.log(`[CHECK-SUBSCRIPTION] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  try {
    logStep("Function started");

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("No authorization header");

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    if (userError) throw new Error(`Auth error: ${userError.message}`);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");
    logStep("User authenticated", { email: user.email });

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });

    if (customers.data.length === 0) {
      logStep("No Stripe customer found");
      return new Response(JSON.stringify({ subscribed: false, subscriptions: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const customerId = customers.data[0].id;
    logStep("Stripe customer found", { customerId });

    // Get all active/trialing subscriptions
    const [activeSubs, trialingSubs] = await Promise.all([
      stripe.subscriptions.list({ customer: customerId, status: "active", limit: 100 }),
      stripe.subscriptions.list({ customer: customerId, status: "trialing", limit: 100 }),
    ]);

    const allSubs = [...activeSubs.data, ...trialingSubs.data];

    const safeDate = (epoch: number | null | undefined): string | null => {
      if (!epoch || typeof epoch !== "number") return null;
      try {
        return new Date(epoch * 1000).toISOString();
      } catch {
        return null;
      }
    };

    const subscriptions = allSubs.map((sub) => {
      const item = sub.items.data[0];
      return {
        id: sub.id,
        status: sub.status,
        product_id: item?.price?.product as string,
        price_id: item?.price?.id,
        current_period_end: safeDate(sub.current_period_end) ?? new Date().toISOString(),
        trial_end: safeDate(sub.trial_end),
      };
    });

    const hasCore = subscriptions.some((s) => s.product_id === CORE_PRODUCT_ID);

    logStep("Subscriptions found", { count: subscriptions.length, hasCore });

    return new Response(
      JSON.stringify({
        subscribed: hasCore,
        customer_id: customerId,
        subscriptions,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    logStep("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
