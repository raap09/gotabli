import { admin, canManageRestaurant, corsHeaders, json, stripe } from "../_shared/stripeConnect.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { action, restaurant_id } = await req.json();
    if (!restaurant_id || !["onboard", "status"].includes(action)) return json({ error: "invalid_request" }, 400);
    if (!(await canManageRestaurant(req, restaurant_id))) return json({ error: "forbidden" }, 403);

    const db = admin();
    const s = stripe();
    const { data: existing } = await db.from("restaurant_payment_accounts").select("*").eq("restaurant_id", restaurant_id).maybeSingle();

    if (action === "status") {
      if (!existing) return json({ connected: false });
      const acct = await s.accounts.retrieve(existing.stripe_account_id);
      await db.from("restaurant_payment_accounts").update({
        charges_enabled: acct.charges_enabled, details_submitted: acct.details_submitted,
      }).eq("restaurant_id", restaurant_id);
      return json({ connected: true, charges_enabled: acct.charges_enabled, details_submitted: acct.details_submitted });
    }

    let accountId = existing?.stripe_account_id;
    if (!accountId) {
      const { data: r } = await db.from("restaurants").select("name").eq("id", restaurant_id).single();
      const acct = await s.accounts.create({
        type: "express",
        country: "BR",
        business_profile: { name: r?.name },
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        metadata: { restaurant_id },
      });
      accountId = acct.id;
      await db.from("restaurant_payment_accounts").insert({ restaurant_id, stripe_account_id: accountId });
    }
    const origin = req.headers.get("origin") || "https://gotabli.com";
    const link = await s.accountLinks.create({
      account: accountId,
      refresh_url: `${origin}/admin/experiences?connect=refresh`,
      return_url: `${origin}/admin/experiences?connect=done`,
      type: "account_onboarding",
    });
    return json({ url: link.url });
  } catch (e) {
    console.error("[STRIPE-CONNECT]", e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
