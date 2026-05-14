import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const log = (step: string, details?: unknown) =>
  console.log(`[MANAGE-GUARANTEE] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Auth check - must be restaurant owner or superadmin
  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
  );

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      throw new Error("Unauthorized");
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseClient.auth.getUser(token);
    if (claimsError || !claimsData.user) throw new Error("Unauthorized");

    const userId = claimsData.user.id;

    const { action, reservation_id, reason } = await req.json();
    log("Request", { action, reservation_id, userId });

    if (!action || !reservation_id) throw new Error("Missing action or reservation_id");
    if (!["capture", "void", "release"].includes(action)) throw new Error("Invalid action");

    // Get the guarantee transaction
    const { data: tx, error: txError } = await supabaseAdmin
      .from("guarantee_transactions")
      .select("*")
      .eq("reservation_id", reservation_id)
      .eq("status", "hold")
      .maybeSingle();

    if (txError || !tx) {
      log("No active hold found", { reservation_id });
      return new Response(
        JSON.stringify({
          success: false,
          error: "NO_ACTIVE_HOLD",
          message: "No active hold found for this reservation",
          skipped: true,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
      );
    }

    // Verify user is admin of this restaurant
    const { data: isAdmin } = await supabaseAdmin.rpc("is_admin_of_restaurant", {
      _restaurant_id: tx.restaurant_id,
    });

    // Also check superadmin
    const { data: isSuperadmin } = await supabaseAdmin.rpc("has_role", {
      _user_id: userId,
      _role: "superadmin",
    });

    if (!isAdmin && !isSuperadmin) {
      throw new Error("Not authorized for this restaurant");
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const paymentIntentId = tx.stripe_payment_intent_id;
    if (!paymentIntentId) throw new Error("No payment intent found");

    const now = new Date().toISOString();
    let updateData: Record<string, unknown> = {};

    if (action === "capture") {
      // Capture the hold — charge the customer (no-show or late cancellation)
      await stripe.paymentIntents.capture(paymentIntentId);
      updateData = {
        status: "captured",
        captured_at: now,
        capture_reason: reason || "no_show",
      };
      log("Captured", { paymentIntentId, reason });
    } else if (action === "void") {
      // Cancel/void the payment intent — cancellation within allowed window
      await stripe.paymentIntents.cancel(paymentIntentId);
      updateData = {
        status: "voided",
        voided_at: now,
        release_reason: reason || "cancelled_in_time",
      };
      log("Voided", { paymentIntentId, reason });
    } else if (action === "release") {
      // Release — customer showed up, cancel the hold
      await stripe.paymentIntents.cancel(paymentIntentId);
      updateData = {
        status: "released",
        released_at: now,
        release_reason: reason || "checked_in",
      };
      log("Released", { paymentIntentId, reason });
    }

    // Update transaction status
    const { error: updateError } = await supabaseAdmin
      .from("guarantee_transactions")
      .update(updateData)
      .eq("id", tx.id);

    if (updateError) {
      log("Warning: failed to update transaction", { error: updateError.message });
    }

    return new Response(JSON.stringify({ success: true, action, reservation_id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("ERROR", { message: msg });
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: error instanceof Error && msg === "Unauthorized" ? 401 : 500,
    });
  }
});
