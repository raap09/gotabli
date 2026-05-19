import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // Require authenticated restaurant admin
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const token = authHeader.slice(7);
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { entryId } = await req.json();
    if (!entryId) throw new Error("Missing entryId");

    // Fetch waitlist entry
    const { data: entry, error: entryErr } = await supabase
      .from("waitlist_entries")
      .select("*, tables(table_number, capacity, environment_id, environments(name))")
      .eq("id", entryId)
      .single();

    if (entryErr || !entry) throw new Error("Waitlist entry not found");

    // Authorize: caller must be admin/superadmin of the entry's restaurant
    const { data: isAdmin, error: adminErr } = await userClient.rpc(
      "is_admin_of_restaurant",
      { _restaurant_id: entry.restaurant_id },
    );
    if (adminErr || !isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch restaurant
    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("name, location, phone")
      .eq("id", entry.restaurant_id)
      .single();

    const restaurantName = restaurant?.name ?? "Restaurante";
    const guestName = entry.guest_name;
    const guestEmail = entry.guest_email;
    const guestPhone = entry.guest_phone;
    const tableName = entry.tables?.table_number ?? null;

    const results: { channel: string; status: string; error?: string }[] = [];

    // Helper: persist each channel attempt to communication_logs
    const logComm = async (
      channel: "email" | "whatsapp" | "sms" | "in_app",
      recipient: string,
      ok: boolean,
      errMsg?: string
    ) => {
      try {
        await supabase.from("communication_logs").insert({
          restaurant_id: entry.restaurant_id,
          waitlist_entry_id: entry.id,
          event_type: "waitlist_called",
          channel,
          recipient: recipient || "—",
          status: ok ? "sent" : "failed",
          error_message: ok ? null : (errMsg ?? null),
        });
      } catch (logErr) {
        console.error("communication_logs insert failed:", logErr);
      }
    };

    // ---- EMAIL ----
    if (guestEmail) {
      try {
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
        const resend = new Resend(RESEND_API_KEY);

        const subject = `📢 ${guestName}, sua mesa está pronta! - ${restaurantName}`;
        const html = `
          <div style="font-family:sans-serif;max-width:500px;margin:auto;">
            <h2 style="color:#f59e0b;">🎉 Sua mesa está pronta!</h2>
            <p>Olá, <strong>${guestName}</strong>!</p>
            <p>Temos ótimas notícias — sua mesa no <strong>${restaurantName}</strong> está pronta!</p>
            ${tableName ? `<p>🪑 Mesa: <strong>${tableName}</strong></p>` : ""}
            <div style="margin:20px 0;padding:16px;background:#fffbeb;border-radius:8px;border-left:4px solid #f59e0b;">
              <p style="margin:0;font-weight:600;">⏳ Por favor, dirija-se à recepção agora.</p>
              <p style="margin:8px 0 0;color:#666;font-size:14px;">Caso não compareça em breve, sua mesa poderá ser liberada para outro grupo.</p>
            </div>
            ${restaurant?.location ? `<p style="color:#666;font-size:14px;">📍 ${restaurant.location}</p>` : ""}
            <p style="color:#666;font-size:14px;">Bom apetite! 🍽️</p>
          </div>
        `;

        await resend.emails.send({
          from: "GoTabli <noreply@contato.gotabli.com>",
          to: [guestEmail],
          subject,
          html,
        });

        results.push({ channel: "email", status: "sent" });
        await logComm("email", guestEmail, true);
      } catch (emailErr: unknown) {
        const msg = emailErr instanceof Error ? emailErr.message : "Unknown error";
        console.error("Email send failed:", msg);
        results.push({ channel: "email", status: "failed", error: msg });
        await logComm("email", guestEmail, false, msg);
      }
    }

    // ---- WHATSAPP ----
    if (guestPhone) {
      try {
        const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const TWILIO_WHATSAPP_NUMBER = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
          throw new Error("Twilio credentials not configured");
        }

        const toNumber = guestPhone.startsWith("+") ? guestPhone : `+55${guestPhone.replace(/\D/g, "")}`;
        const fromNumber = TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:") ? TWILIO_WHATSAPP_NUMBER : `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;

        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

        // Use Content API with approved template
        const contentSid = "HX240fb33bb89cbc64afd235a3baa25817";

        const contentVariables = JSON.stringify({
          "1": guestName,
          "2": restaurantName,
          "3": tableName ?? "—",
        });

        const body = new URLSearchParams({
          From: fromNumber,
          To: `whatsapp:${toNumber}`,
          ContentSid: contentSid,
          ContentVariables: contentVariables,
        });

        const twilioRes = await fetch(twilioUrl, {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        });

        if (!twilioRes.ok) {
          const errBody = await twilioRes.text();
          throw new Error(`Twilio error [${twilioRes.status}]: ${errBody}`);
        }

        results.push({ channel: "whatsapp", status: "sent" });
        await logComm("whatsapp", guestPhone, true);
      } catch (waErr: unknown) {
        const msg = waErr instanceof Error ? waErr.message : "Unknown error";
        console.error("WhatsApp send failed:", msg);
        results.push({ channel: "whatsapp", status: "failed", error: msg });
        await logComm("whatsapp", guestPhone, false, msg);
      }
    }

    // ---- SMS ----
    if (guestPhone) {
      try {
        const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const TWILIO_SMS_NUMBER = Deno.env.get("TWILIO_SMS_NUMBER");
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_SMS_NUMBER) {
          throw new Error("Twilio SMS credentials not configured");
        }

        const toNumber = guestPhone.startsWith("+") ? guestPhone : `+55${guestPhone.replace(/\D/g, "")}`;

        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

        const smsBody = `${guestName}, sua mesa no ${restaurantName} esta pronta! Dirija-se a recepcao.${tableName ? ` Mesa: ${tableName}.` : ""}`;

        const body = new URLSearchParams({
          From: TWILIO_SMS_NUMBER,
          To: toNumber,
          Body: smsBody,
        });

        const twilioRes = await fetch(twilioUrl, {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
        });

        if (!twilioRes.ok) {
          const errBody = await twilioRes.text();
          throw new Error(`Twilio SMS error [${twilioRes.status}]: ${errBody}`);
        }

        results.push({ channel: "sms", status: "sent" });
        await logComm("sms", guestPhone, true);
      } catch (smsErr: unknown) {
        const msg = smsErr instanceof Error ? smsErr.message : "Unknown error";
        console.error("SMS send failed:", msg);
        results.push({ channel: "sms", status: "failed", error: msg });
        await logComm("sms", guestPhone, false, msg);
      }
    }

    // ---- IN-APP NOTIFICATION (if user_id exists) ----
    if (entry.user_id) {
      await supabase.from("notifications").insert({
        user_id: entry.user_id,
        type: "info",
        title: "Sua mesa está pronta!",
        message: `${guestName}, sua mesa no ${restaurantName} está pronta.${tableName ? ` Mesa: ${tableName}.` : ""} Dirija-se à recepção.`,
      });
      results.push({ channel: "in_app", status: "sent" });
      await logComm("in_app", entry.user_id, true);
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error notifying waitlist:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
