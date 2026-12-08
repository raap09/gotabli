import { sendExperienceTicketEmail } from "../_shared/experienceTicketEmail.ts";
import { admin, corsHeaders, json, stripe } from "../_shared/stripeConnect.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { session_id } = await req.json();
    if (typeof session_id !== "string" || !session_id.startsWith("cs_")) return json({ error: "invalid_request" }, 400);
    const db = admin();
    const { data: booking } = await db.from("experience_bookings").select("stripe_account_id, charge_type, status")
      .eq("stripe_checkout_session_id", session_id).limit(1).maybeSingle();
    if (!booking) return json({ paid: false }, 404);
    const sendTicket = async () => { try { await sendExperienceTicketEmail(db, session_id); } catch (e) { console.error("[VERIFY-EXP] ticket", e); } };
    if (booking.status === "paid") { await sendTicket(); return json({ paid: true }); }
    const opts = booking.stripe_account_id && booking.charge_type !== "destination" ? { stripeAccount: booking.stripe_account_id } : undefined;
    const session = await stripe().checkout.sessions.retrieve(session_id, opts);
    if (session.payment_status !== "paid") return json({ paid: false });
    await db.from("experience_bookings").update({
      status: "paid", paid_at: new Date().toISOString(), stripe_payment_intent_id: (session.payment_intent as string) || null,
    }).eq("stripe_checkout_session_id", session_id).eq("status", "pending");
    await sendTicket();
    return json({ paid: true });
  } catch (e) {
    console.error("[VERIFY-EXP]", e);
    return json({ error: "verification_failed" }, 500);
  }
});
