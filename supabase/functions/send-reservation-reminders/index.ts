import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { Resend } from "npm:resend@2.0.0";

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

  try {
    const now = new Date();

    // Find pending reminders whose scheduled_at has passed
    const { data: pendingReminders, error: fetchErr } = await supabase
      .from("scheduled_reminders")
      .select("*, reservations(*, restaurants(name, location, phone))")
      .eq("status", "pending")
      .lte("scheduled_at", now.toISOString())
      .order("scheduled_at");

    if (fetchErr) throw fetchErr;

    console.log(`Found ${pendingReminders?.length ?? 0} pending reminders to process`);

    let sent = 0;
    let skipped = 0;

    for (const reminder of pendingReminders ?? []) {
      const reservation = reminder.reservations;
      if (!reservation) {
        await supabase.from("scheduled_reminders").update({ status: "skipped" }).eq("id", reminder.id);
        skipped++;
        continue;
      }

      // Skip if reservation is no longer active
      if (!["confirmed", "pending"].includes(reservation.status)) {
        await supabase.from("scheduled_reminders").update({ status: "cancelled" }).eq("id", reminder.id);
        skipped++;
        continue;
      }

      // Get channel config for this reminder type
      const { data: channelConfig } = await supabase
        .from("notification_channels")
        .select("*")
        .eq("restaurant_id", reminder.restaurant_id)
        .eq("event_type", reminder.reminder_type)
        .maybeSingle();

      const emailEnabled = channelConfig?.email_enabled ?? false;
      const whatsappEnabled = channelConfig?.whatsapp_enabled ?? false;
      const isInteractive = (channelConfig as any)?.mode === "interativo";

      if (!emailEnabled && !whatsappEnabled) {
        await supabase.from("scheduled_reminders").update({ status: "skipped" }).eq("id", reminder.id);
        skipped++;
        continue;
      }

      // Resolve recipient email
      let recipientEmail: string | null = reservation.guest_email || null;
      if (!recipientEmail && reservation.user_id) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", reservation.user_id)
          .maybeSingle();
        recipientEmail = profile?.email ?? null;
      }

      const recipientPhone: string | null = reservation.guest_phone || null;
      const restaurant = reservation.restaurants;
      const restaurantName = restaurant?.name ?? "Restaurante";
      const dateFormatted = new Date(reservation.date + "T00:00:00").toLocaleDateString("pt-BR", {
        day: "2-digit", month: "long", year: "numeric",
      });

      // Fetch guarantee info for this reservation
      const { data: guaranteePolicy } = await supabase
        .from("guarantee_policies")
        .select("*")
        .eq("restaurant_id", reminder.restaurant_id)
        .eq("is_enabled", true)
        .maybeSingle();

      const { data: guaranteeTx } = await supabase
        .from("guarantee_transactions")
        .select("amount_cents, status, currency")
        .eq("reservation_id", reservation.id)
        .eq("status", "hold")
        .maybeSingle();

      let guaranteeHtml = "";
      if (guaranteeTx && guaranteePolicy) {
        const amountFormatted = `R$ ${(guaranteeTx.amount_cents / 100).toFixed(2).replace(".", ",")}`;
        const cancelHours = guaranteePolicy.free_cancellation_hours || 24;
        const valueLabel = guaranteePolicy.value_type === "fixed_per_person" ? "por pessoa" : "por mesa";
        guaranteeHtml = `
          <div style="margin:16px 0;padding:16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
            <p style="margin:0 0 8px;font-weight:600;color:#1e40af;">🛡️ Garantia de Reserva</p>
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="padding:4px 8px;color:#666;font-size:14px;">Valor retido</td><td style="padding:4px 8px;font-weight:600;font-size:14px;">${amountFormatted} ${valueLabel}</td></tr>
              <tr><td style="padding:4px 8px;color:#666;font-size:14px;">Cancelamento gratuito</td><td style="padding:4px 8px;font-weight:600;font-size:14px;">Até ${cancelHours}h antes</td></tr>
            </table>
            <p style="margin:10px 0 0;font-size:13px;color:#4b5563;">
              Em caso de não comparecimento, o valor será cobrado.
            </p>
          </div>
        `;
      }

      // Build confirmation URLs for interactive mode
      const confirmUrl = isInteractive
        ? `${SUPABASE_URL}/functions/v1/handle-reminder-response?token=${reminder.confirmation_token}&action=confirm`
        : null;
      const cancelUrl = isInteractive
        ? `${SUPABASE_URL}/functions/v1/handle-reminder-response?token=${reminder.confirmation_token}&action=cancel`
        : null;

      let anySent = false;

      // Send email
      if (emailEnabled && recipientEmail) {
        try {
          const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
          if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
          const resend = new Resend(RESEND_API_KEY);

          const { subject, html } = isInteractive
            ? buildInteractiveEmail(reservation, restaurantName, dateFormatted, confirmUrl!, cancelUrl!, guaranteeHtml)
            : buildInformativeEmail(reservation, restaurantName, dateFormatted, restaurant, guaranteeHtml);

          await resend.emails.send({
            from: "GoTabli <noreply@contato.gotabli.com>",
            to: [recipientEmail],
            subject,
            html,
          });

          await supabase.from("communication_logs").insert({
            reservation_id: reservation.id,
            restaurant_id: reminder.restaurant_id,
            event_type: isInteractive ? "reminder_interactive" : reminder.reminder_type,
            channel: "email",
            recipient: recipientEmail,
            status: "sent",
          });
          anySent = true;
        } catch (emailErr) {
          console.error(`Email reminder failed for ${reservation.id}:`, emailErr);
          await supabase.from("communication_logs").insert({
            reservation_id: reservation.id,
            restaurant_id: reminder.restaurant_id,
            event_type: isInteractive ? "reminder_interactive" : reminder.reminder_type,
            channel: "email",
            recipient: recipientEmail,
            status: "failed",
            error_message: emailErr instanceof Error ? emailErr.message : "Unknown error",
          });
        }
      }

      // Send WhatsApp
      if (whatsappEnabled && recipientPhone) {
        try {
          const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
          const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
          const TWILIO_WHATSAPP_NUMBER = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
          if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
            throw new Error("Twilio credentials not configured");
          }

          const toNumber = recipientPhone.startsWith("+") ? recipientPhone : `+55${recipientPhone.replace(/\D/g, "")}`;
          const fromNumber = TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:") ? TWILIO_WHATSAPP_NUMBER : `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;

          const contentVariables = JSON.stringify({
            "1": reservation.guest_name,
            "2": restaurantName,
            "3": dateFormatted,
            "4": reservation.time_slot,
            "5": String(reservation.people_count),
          });

          // Use the same template for now; interactive WhatsApp requires Meta-approved interactive template
          const body = new URLSearchParams({
            From: fromNumber,
            To: `whatsapp:${toNumber}`,
            ContentSid: "HX283fdc98867fb48225353ebb48df961f",
            ContentVariables: contentVariables,
          });

          const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
          const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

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

          await supabase.from("communication_logs").insert({
            reservation_id: reservation.id,
            restaurant_id: reminder.restaurant_id,
            event_type: isInteractive ? "reminder_interactive" : reminder.reminder_type,
            channel: "whatsapp",
            recipient: toNumber,
            status: "sent",
          });
          anySent = true;
        } catch (waErr) {
          console.error(`WhatsApp reminder failed for ${reservation.id}:`, waErr);
          await supabase.from("communication_logs").insert({
            reservation_id: reservation.id,
            restaurant_id: reminder.restaurant_id,
            event_type: isInteractive ? "reminder_interactive" : reminder.reminder_type,
            channel: "whatsapp",
            recipient: recipientPhone,
            status: "failed",
            error_message: waErr instanceof Error ? waErr.message : "Unknown error",
          });
        }
      }

      // Mark reminder as sent
      await supabase.from("scheduled_reminders").update({
        status: anySent ? "sent" : "skipped",
        sent_at: anySent ? new Date().toISOString() : null,
      }).eq("id", reminder.id);

      if (anySent) sent++;
      else skipped++;
    }

    console.log(`Processed: ${sent} sent, ${skipped} skipped`);

    return new Response(JSON.stringify({ success: true, sent, skipped, total: pendingReminders?.length ?? 0 }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error in reminders:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// ---- Email builders ----

function buildInformativeEmail(reservation: any, restaurantName: string, dateFormatted: string, restaurant: any, guaranteeHtml: string = "") {
  return {
    subject: `🔔 Lembrete: reserva - ${restaurantName}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#2563eb;">Lembrete de Reserva</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Lembramos que você tem uma reserva próxima:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">🏠 Restaurante</td><td style="padding:8px;font-weight:600;">${restaurantName}</td></tr>
          <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
          ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Local</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
        </table>
        ${guaranteeHtml}
        <p style="color:#666;font-size:14px;">Nos vemos em breve! 😊</p>
      </div>
    `,
  };
}

function buildInteractiveEmail(reservation: any, restaurantName: string, dateFormatted: string, confirmUrl: string, cancelUrl: string, guaranteeHtml: string = "") {
  return {
    subject: `📋 Confirme sua reserva - ${restaurantName}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#2563eb;">Confirme sua Presença</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Você tem uma reserva próxima. Por favor, confirme sua presença:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">🏠 Restaurante</td><td style="padding:8px;font-weight:600;">${restaurantName}</td></tr>
          <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
        </table>
        ${guaranteeHtml}
        <div style="text-align:center;margin:24px 0;">
          <a href="${confirmUrl}" style="display:inline-block;background:#16a34a;color:white;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;margin:0 8px;">✅ Confirmar Presença</a>
          <a href="${cancelUrl}" style="display:inline-block;background:#dc2626;color:white;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;margin:0 8px;">❌ Cancelar Reserva</a>
        </div>
        <p style="color:#94a3b8;font-size:12px;text-align:center;">Se não responder, sua reserva será mantida normalmente.</p>
      </div>
    `,
  };
}
