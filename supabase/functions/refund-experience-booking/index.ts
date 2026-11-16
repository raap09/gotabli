import { admin, canManageRestaurant, corsHeaders, json, stripe } from "../_shared/stripeConnect.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { booking_id } = await req.json();
    if (typeof booking_id !== "string") return json({ error: "invalid_request" }, 400);
    const db = admin();
    const { data: b } = await db.from("experience_bookings").select("*").eq("id", booking_id).maybeSingle();
    if (!b) return json({ error: "not_found" }, 404);
    if (!(await canManageRestaurant(req, b.restaurant_id))) return json({ error: "forbidden" }, 403);
    if (b.status !== "paid" || !b.stripe_payment_intent_id) return json({ error: "Somente compras pagas podem ser reembolsadas." }, 400);

    // Full refund; the GoTabli fee is returned too.
    if (b.charge_type === "destination") {
      await stripe().refunds.create({
        payment_intent: b.stripe_payment_intent_id, amount: b.total_amount_cents,
        reverse_transfer: true, refund_application_fee: true,
      });
    } else {
      const opts = b.stripe_account_id ? { stripeAccount: b.stripe_account_id } : undefined;
      await stripe().refunds.create(
        { payment_intent: b.stripe_payment_intent_id, amount: b.total_amount_cents, ...(b.stripe_account_id ? { refund_application_fee: true } : {}) },
        opts,
      );
    }
    await db.from("experience_bookings").update({
      status: "refunded", refunded_at: new Date().toISOString(), refunded_amount_cents: b.total_amount_cents,
    }).eq("id", booking_id);
    return json({ success: true });
  } catch (e) {
    console.error("[REFUND-EXP]", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
