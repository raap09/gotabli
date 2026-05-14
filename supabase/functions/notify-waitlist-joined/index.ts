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
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const results: { channel: string; status: string; error?: string }[] = [];

  try {
    const { entryId } = await req.json();
    if (!entryId) throw new Error("Missing entryId");

    const { data: entry, error: entryErr } = await supabase
      .from("waitlist_entries")
      .select("id, guest_name, guest_phone, guest_email, public_token, restaurant_id, restaurants(name, slug)")
      .eq("id", entryId)
      .single();

    if (entryErr || !entry) throw new Error("Waitlist entry not found");

    const restaurantName = (entry as any).restaurants?.name ?? "Restaurante";
    const restaurantSlug = (entry as any).restaurants?.slug ?? "";
    const guestName = entry.guest_name;
    const guestEmail = (entry.guest_email ?? "").trim();
    const guestPhone = (entry.guest_phone ?? "").trim();
    const publicToken = (entry as any).public_token;

    const siteUrl = Deno.env.get("PUBLIC_SITE_URL") ?? "https://gotabli.com";
    const statusUrl = `${siteUrl}/r/${restaurantSlug}/fila/status?token=${publicToken}`;

    const logComm = async (
      channel: "email" | "whatsapp",
      recipient: string,
      status: "sent" | "failed" | "skipped",
      errMsg?: string
    ) => {
      try {
        await supabase.from("communication_logs").insert({
          restaurant_id: entry.restaurant_id,
          waitlist_entry_id: entry.id,
          event_type: "waitlist_joined",
          channel,
          recipient: recipient || "—",
          status,
          error_message: errMsg ?? null,
        });
      } catch (logErr) {
        console.error("communication_logs insert failed:", logErr);
      }
    };

    // ---- EMAIL ----
    if (!guestEmail) {
      results.push({ channel: "email", status: "skipped", error: "no_email" });
      await logComm("email", "", "skipped", "no_email");
    } else {
      try {
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
        const resend = new Resend(RESEND_API_KEY);

        const subject = `Você está na fila do ${restaurantName}`;
        const html = `
          <div style="font-family:sans-serif;max-width:520px;margin:auto;color:#111;">
            <h2 style="color:#D84315;margin-bottom:8px;">Você está na fila!</h2>
            <p>Olá, <strong>${guestName}</strong>!</p>
            <p>Você entrou na fila do <strong>${restaurantName}</strong>. Acompanhe sua posição em tempo real pelo link abaixo:</p>
            <p style="margin:24px 0;">
              <a href="${statusUrl}" style="display:inline-block;background:#D84315;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">
                Acompanhar minha posição
              </a>
            </p>
            <p style="color:#666;font-size:13px;word-break:break-all;">Ou copie este link: <br/>${statusUrl}</p>
          </div>
        `;

        await resend.emails.send({
          from: "GoTabli <noreply@contato.gotabli.com>",
          to: [guestEmail],
          subject,
          html,
        });

        results.push({ channel: "email", status: "sent" });
        await logComm("email", guestEmail, "sent");
      } catch (emailErr: unknown) {
        const msg = emailErr instanceof Error ? emailErr.message : "Unknown error";
        console.error("Email send failed:", msg);
        results.push({ channel: "email", status: "failed", error: msg });
        await logComm("email", guestEmail, "failed", msg);
      }
    }

    // ---- WHATSAPP ----
    if (!guestPhone) {
      results.push({ channel: "whatsapp", status: "skipped", error: "no_phone" });
      await logComm("whatsapp", "", "skipped", "no_phone");
    } else {
      try {
        const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const TWILIO_WHATSAPP_NUMBER = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
          throw new Error("Twilio credentials not configured");
        }

        const contentSid = Deno.env.get("WAITLIST_JOINED_CONTENT_SID");
        const usedFreeText = !contentSid;

        const toNumber = guestPhone.startsWith("+") ? guestPhone : `+55${guestPhone.replace(/\D/g, "")}`;
        const fromNumber = TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:")
          ? TWILIO_WHATSAPP_NUMBER
          : `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;

        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

        const params: Record<string, string> = {
          From: fromNumber,
          To: `whatsapp:${toNumber}`,
        };

        if (contentSid) {
          params.ContentSid = contentSid;
          params.ContentVariables = JSON.stringify({
            "1": guestName,
            "2": restaurantName,
            "3": statusUrl,
          });
        } else {
          params.Body = `Olá, ${guestName}! Você entrou na fila do ${restaurantName}. Acompanhe sua posição em tempo real: ${statusUrl}`;
        }

        const twilioRes = await fetch(twilioUrl, {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams(params).toString(),
        });

        if (!twilioRes.ok) {
          const errBody = await twilioRes.text();
          throw new Error(`Twilio error [${twilioRes.status}]: ${errBody}`);
        }

        results.push({ channel: "whatsapp", status: "sent" });
        await logComm(
          "whatsapp",
          guestPhone,
          "sent",
          usedFreeText ? "template_sid_not_configured_used_free_text" : undefined
        );
      } catch (waErr: unknown) {
        const msg = waErr instanceof Error ? waErr.message : "Unknown error";
        console.error("WhatsApp send failed:", msg);
        results.push({ channel: "whatsapp", status: "failed", error: msg });
        await logComm("whatsapp", guestPhone, "failed", msg);
      }
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error notifying waitlist join:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    // Always return 200 — never block flow on notification failure
    return new Response(JSON.stringify({ success: false, error: errorMessage, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});