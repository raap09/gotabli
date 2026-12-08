import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { sendExperienceTicketEmail } from "../_shared/experienceTicketEmail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const logStep = (step: string, details?: any) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : "";
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
  const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeKey || !webhookSecret) {
    logStep("ERROR", { message: "Missing STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET" });
    return new Response(JSON.stringify({ error: "Server misconfigured" }), { status: 500, headers: corsHeaders });
  }

  const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    logStep("ERROR", { message: "No stripe-signature header" });
    return new Response(JSON.stringify({ error: "No signature" }), { status: 400, headers: corsHeaders });
  }

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
  } catch (err) {
    logStep("ERROR verifying signature", { message: err.message });
    return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 400, headers: corsHeaders });
  }

  logStep("Event received", { type: event.type, id: event.id });

  try {
    switch (event.type) {
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        logStep("Processing invoice.paid", { invoiceId: invoice.id, customerId: invoice.customer });

        const restaurantId = await getRestaurantIdFromCustomer(supabase, stripe, invoice.customer as string);
        if (!restaurantId) {
          logStep("No restaurant found for customer", { customerId: invoice.customer });
          break;
        }

        // Build breakdown
        const lineItems = invoice.lines?.data?.map((li: any) => ({
          description: li.description || li.price?.product || "Item",
          amount_cents: li.amount,
        })) || [];

        await supabase.from("billing_history").insert({
          restaurant_id: restaurantId,
          amount_cents: invoice.amount_paid || 0,
          description: invoice.billing_reason === "subscription_create"
            ? "Primeira cobrança da assinatura"
            : invoice.billing_reason === "subscription_cycle"
              ? "Renovação da assinatura"
              : `Cobrança: ${invoice.billing_reason || "pagamento"}`,
          status: "paid",
          breakdown: lineItems,
          period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : null,
          period_end: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : null,
        });

        logStep("Billing history inserted", { restaurantId });

        // Also update subscription with stripe_customer_id and status
        await supabase
          .from("subscriptions")
          .update({
            status: "active",
            stripe_customer_id: invoice.customer as string,
            current_period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : undefined,
            current_period_end: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : undefined,
          })
          .eq("restaurant_id", restaurantId);

        logStep("Subscription updated to active", { restaurantId });
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        logStep("Processing invoice.payment_failed", { invoiceId: invoice.id });

        const restaurantId = await getRestaurantIdFromCustomer(supabase, stripe, invoice.customer as string);
        if (!restaurantId) break;

        await supabase.from("billing_history").insert({
          restaurant_id: restaurantId,
          amount_cents: invoice.amount_due || 0,
          description: "Falha no pagamento",
          status: "failed",
          breakdown: {},
          period_start: invoice.period_start ? new Date(invoice.period_start * 1000).toISOString() : null,
          period_end: invoice.period_end ? new Date(invoice.period_end * 1000).toISOString() : null,
        });

        logStep("Failed payment recorded", { restaurantId });
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Processing subscription.updated", { subId: subscription.id, status: subscription.status });

        const restaurantId = await getRestaurantIdFromCustomer(supabase, stripe, subscription.customer as string);
        if (!restaurantId) break;

        const statusMap: Record<string, string> = {
          active: "active",
          trialing: "trial",
          canceled: "cancelled",
          past_due: "expired",
          unpaid: "expired",
          incomplete: "trial",
          incomplete_expired: "expired",
        };

        const mappedStatus = statusMap[subscription.status] || "expired";

        await supabase
          .from("subscriptions")
          .update({
            status: mappedStatus,
            stripe_subscription_id: subscription.id,
            current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
            current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
            cancelled_at: subscription.canceled_at ? new Date(subscription.canceled_at * 1000).toISOString() : null,
          })
          .eq("restaurant_id", restaurantId);

        logStep("Subscription status synced", { restaurantId, status: mappedStatus });
        break;
      }

      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        logStep("Processing checkout.session.completed", { sessionId: session.id, metadata: session.metadata });

        if (session.metadata?.type === "experience_prepaid" && session.payment_status === "paid") {
          const { error: updateErr } = await supabase
            .from("experience_bookings")
            .update({
              status: "paid",
              paid_at: new Date().toISOString(),
              stripe_payment_intent_id: session.payment_intent as string || null,
            })
            .eq("stripe_checkout_session_id", session.id)
            .in("status", ["pending", "expired"]);

          if (updateErr) {
            logStep("ERROR updating experience bookings", { error: updateErr.message });
          } else {
            logStep("Experience bookings marked as paid", { sessionId: session.id });
            try { await sendExperienceTicketEmail(supabase, session.id); } catch (e) { logStep("ERROR ticket email", { error: String(e) }); }
          }
        }
        break;
      }

      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.type === "experience_prepaid") {
          const { error: e } = await supabase
            .from("experience_bookings")
            .update({
              status: "paid",
              paid_at: new Date().toISOString(),
              stripe_payment_intent_id: (session.payment_intent as string) || null,
            })
            .eq("stripe_checkout_session_id", session.id)
            .in("status", ["pending", "expired"]);
          if (e) logStep("ERROR async payment succeeded update", { error: e.message });
          else {
            logStep("Experience bookings marked as paid (async)", { sessionId: session.id });
            try { await sendExperienceTicketEmail(supabase, session.id); } catch (err) { logStep("ERROR ticket email", { error: String(err) }); }
          }
        }
        break;
      }

      case "checkout.session.async_payment_failed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.type === "experience_prepaid") {
          const { error: e } = await supabase
            .from("experience_bookings")
            .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
            .eq("stripe_checkout_session_id", session.id)
            .eq("status", "pending");
          if (e) logStep("ERROR async payment failed update", { error: e.message });
          else logStep("Experience bookings cancelled (async failure)", { sessionId: session.id });
        }
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (session.metadata?.type === "experience_prepaid") {
          const { error: expErr } = await supabase
            .from("experience_bookings")
            .update({ status: "expired" })
            .eq("stripe_checkout_session_id", session.id)
            .eq("status", "pending");
          if (expErr) logStep("ERROR expiring experience bookings", { error: expErr.message });
          else logStep("Experience bookings expired", { sessionId: session.id });
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        logStep("Processing subscription.deleted", { subId: subscription.id });

        const restaurantId = await getRestaurantIdFromCustomer(supabase, stripe, subscription.customer as string);
        if (!restaurantId) break;

        await supabase
          .from("subscriptions")
          .update({
            status: "cancelled",
            cancelled_at: new Date().toISOString(),
          })
          .eq("restaurant_id", restaurantId);

        logStep("Subscription cancelled", { restaurantId });
        break;
      }

      default:
        logStep("Unhandled event type", { type: event.type });
    }
  } catch (err) {
    logStep("ERROR processing event", { message: err.message, type: event.type });
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
});

async function getRestaurantIdFromCustomer(
  supabase: any,
  stripe: Stripe,
  customerId: string
): Promise<string | null> {
  try {
    // Get customer email from Stripe
    const customer = await stripe.customers.retrieve(customerId);
    if (customer.deleted || !customer.email) {
      logStep("Customer deleted or no email", { customerId });
      return null;
    }

    // Find restaurant via subscription's stripe_customer_id
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("restaurant_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();

    if (sub?.restaurant_id) return sub.restaurant_id;

    // Fallback: find user by email, then restaurant by owner
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", customer.email)
      .maybeSingle();

    if (!profile?.id) return null;

    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("id")
      .eq("owner_user_id", profile.id)
      .maybeSingle();

    return restaurant?.id || null;
  } catch (err) {
    logStep("ERROR in getRestaurantIdFromCustomer", { message: err.message });
    return null;
  }
}
