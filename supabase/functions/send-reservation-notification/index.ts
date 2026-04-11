import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type EventType = "confirmation" | "cancellation" | "reminder" | "modification" | "pending";

interface NotificationRequest {
  type: EventType;
  reservationId?: string;
  lookup?: {
    restaurantId: string;
    date: string;
    timeSlot: string;
    guestEmail: string;
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { type, reservationId, lookup } = (await req.json()) as NotificationRequest;
    if (!type) throw new Error("Missing type");
    if (!reservationId && !lookup) throw new Error("Missing reservationId or lookup");

    let reservation: any;
    let resolvedId: string;

    if (reservationId) {
      const { data, error: rError } = await supabase
        .from("reservations")
        .select("*, restaurants(name, location, phone, confirmation_message, cancellation_message)")
        .eq("id", reservationId)
        .single();
      if (rError || !data) throw new Error("Reservation not found");
      reservation = data;
      resolvedId = reservationId;
    } else {
      const { data, error: rError } = await supabase
        .from("reservations")
        .select("*, restaurants(name, location, phone, confirmation_message, cancellation_message)")
        .eq("restaurant_id", lookup!.restaurantId)
        .eq("date", lookup!.date)
        .eq("time_slot", lookup!.timeSlot)
        .eq("guest_email", lookup!.guestEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();
      if (rError || !data) throw new Error("Reservation not found via lookup");
      reservation = data;
      resolvedId = data.id;
    }

    // Resolve environment name
    let environmentName: string | null = null;
    if (reservation.preferred_environment_id) {
      const { data: env } = await supabase
        .from("environments")
        .select("name")
        .eq("id", reservation.preferred_environment_id)
        .single();
      environmentName = env?.name ?? null;
    }

    // For pending type, use "confirmation" channel config (no separate channel for pending)
    const channelEventType = type === "pending" ? "confirmation" : type;

    // Get channel config for this restaurant + event type
    const { data: channelConfig } = await supabase
      .from("notification_channels")
      .select("*")
      .eq("restaurant_id", reservation.restaurant_id)
      .eq("event_type", channelEventType)
      .maybeSingle();

    const emailEnabled = channelConfig?.email_enabled ?? true;
    const whatsappEnabled = channelConfig?.whatsapp_enabled ?? false;

    // For pending: never send WhatsApp (no approved contentSid for pending)
    const shouldSendWhatsapp = whatsappEnabled && type !== "pending";

    if (!emailEnabled && !shouldSendWhatsapp) {
      console.log(`Both channels disabled for ${type} on restaurant ${reservation.restaurant_id}`);
      return new Response(JSON.stringify({ success: true, skipped: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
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

    const results: { channel: string; status: string; error?: string }[] = [];

    // ---- EMAIL ----
    if (emailEnabled && recipientEmail) {
      try {
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
        const resend = new Resend(RESEND_API_KEY);

        const { subject, html } = buildEmailContent(type, reservation, restaurant, restaurantName, dateFormatted, environmentName);

        await resend.emails.send({
          from: "GoTabli <noreply@contato.gotabli.com>",
          to: [recipientEmail],
          subject,
          html,
        });

        results.push({ channel: "email", status: "sent" });
        await logCommunication(supabase, resolvedId, reservation.restaurant_id, type, "email", recipientEmail, "sent");
      } catch (emailErr: unknown) {
        const msg = emailErr instanceof Error ? emailErr.message : "Unknown error";
        console.error(`Email send failed:`, msg);
        results.push({ channel: "email", status: "failed", error: msg });
        await logCommunication(supabase, resolvedId, reservation.restaurant_id, type, "email", recipientEmail, "failed", msg);
      }
    } else if (emailEnabled && !recipientEmail) {
      console.log("Email enabled but no email available for reservation", resolvedId);
    }

    // ---- WHATSAPP ----
    if (shouldSendWhatsapp && recipientPhone) {
      try {
        const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const TWILIO_WHATSAPP_NUMBER = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
          throw new Error("Twilio credentials not configured");
        }

        const toNumber = recipientPhone.startsWith("+") ? recipientPhone : `+55${recipientPhone.replace(/\D/g, "")}`;

        const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
        const auth = btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

        const fromNumber = TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:") ? TWILIO_WHATSAPP_NUMBER : `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;
        console.log(`Twilio From: ${fromNumber}, To: whatsapp:${toNumber}`);

        // Use Twilio Content API with Meta-approved template SIDs
        const contentSidMap: Record<string, string> = {
          confirmation: "HX2a47b651ed81de7bfed6f09d2b70d4ad",
          cancellation: "HX3cf5af329af4813775f9ac33c15fed43",
          reminder: "HX6d21966e3ddbe0500af2403299de4758",
          modification: "HX2a47b651ed81de7bfed6f09d2b70d4ad",
        };

        const contentVariables = JSON.stringify({
          "1": reservation.guest_name,
          "2": restaurantName,
          "3": dateFormatted,
          "4": reservation.time_slot,
          "5": String(reservation.people_count),
        });

        const body = new URLSearchParams({
          From: fromNumber,
          To: `whatsapp:${toNumber}`,
          ContentSid: contentSidMap[type],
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
        await logCommunication(supabase, resolvedId, reservation.restaurant_id, type, "whatsapp", toNumber, "sent");
      } catch (waErr: unknown) {
        const msg = waErr instanceof Error ? waErr.message : "Unknown error";
        console.error(`WhatsApp send failed:`, msg);
        results.push({ channel: "whatsapp", status: "failed", error: msg });
        await logCommunication(supabase, resolvedId, reservation.restaurant_id, type, "whatsapp", recipientPhone, "failed", msg);
      }
    } else if (shouldSendWhatsapp && !recipientPhone) {
      console.log("WhatsApp enabled but no phone available for reservation", resolvedId);
    } else if (type === "pending") {
      console.log("WhatsApp skipped for pending reservation (no approved contentSid)", resolvedId);
    }

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error sending notification:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// ---- Helpers ----

async function logCommunication(
  supabase: ReturnType<typeof createClient>,
  reservationId: string,
  restaurantId: string,
  eventType: string,
  channel: string,
  recipient: string,
  status: string,
  errorMessage?: string,
) {
  await supabase.from("communication_logs").insert({
    reservation_id: reservationId,
    restaurant_id: restaurantId,
    event_type: eventType,
    channel,
    recipient,
    status,
    error_message: errorMessage || null,
  });
}

function buildEnvironmentRow(environmentName: string | null): string {
  if (!environmentName) return "";
  return `<tr><td style="padding:8px;color:#666;">📍 Local</td><td style="padding:8px;font-weight:600;">${environmentName}</td></tr>`;
}

function buildEmailContent(
  type: EventType,
  reservation: any,
  restaurant: any,
  restaurantName: string,
  dateFormatted: string,
  environmentName: string | null,
) {
  let subject = "";
  let html = "";

  const envRow = buildEnvironmentRow(environmentName);

  if (type === "confirmation") {
    subject = `✅ Reserva confirmada - ${restaurantName}`;
    const customMsg = restaurant?.confirmation_message
      ? `<p style="margin:16px 0;padding:12px;background:#f0fdf4;border-radius:8px;">${restaurant.confirmation_message}</p>`
      : "";
    html = `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#16a34a;">Reserva Confirmada!</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Sua reserva no <strong>${restaurantName}</strong> foi confirmada:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
          ${envRow}
          ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Endereço</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
        </table>
        ${customMsg}
        <p style="color:#666;font-size:14px;">Até lá! 🎉</p>
      </div>
    `;
  } else if (type === "pending") {
    subject = `📩 Reserva recebida — aguardando confirmação - ${restaurantName}`;
    html = `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#d97706;">Reserva Recebida</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Recebemos sua solicitação de reserva no <strong>${restaurantName}</strong>. O restaurante irá confirmar em breve.</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
          ${envRow}
          ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Endereço</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
        </table>
        <p style="color:#666;font-size:14px;">Você receberá uma notificação quando o restaurante confirmar sua reserva. 📋</p>
      </div>
    `;
  } else if (type === "cancellation") {
    subject = `❌ Reserva cancelada - ${restaurantName}`;
    const customMsg = restaurant?.cancellation_message
      ? `<p style="margin:16px 0;padding:12px;background:#fef2f2;border-radius:8px;">${restaurant.cancellation_message}</p>`
      : "";
    html = `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#dc2626;">Reserva Cancelada</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>.</p>
        <p>Sua reserva no <strong>${restaurantName}</strong> para <strong>${dateFormatted}</strong> às <strong>${reservation.time_slot}</strong> foi cancelada.</p>
        ${customMsg}
        <p style="color:#666;font-size:14px;">Esperamos vê-lo em breve!</p>
      </div>
    `;
  } else if (type === "reminder") {
    subject = `🔔 Lembrete: reserva amanhã - ${restaurantName}`;
    html = `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#2563eb;">Lembrete de Reserva</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Lembramos que você tem uma reserva <strong>amanhã</strong>:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">🏠 Restaurante</td><td style="padding:8px;font-weight:600;">${restaurantName}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
          ${envRow}
          ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Endereço</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
        </table>
        <p style="color:#666;font-size:14px;">Nos vemos amanhã! 😊</p>
      </div>
    `;
  } else if (type === "modification") {
    subject = `📝 Reserva alterada - ${restaurantName}`;
    html = `
      <div style="font-family:sans-serif;max-width:500px;margin:auto;">
        <h2 style="color:#2563eb;">Reserva Alterada</h2>
        <p>Olá, <strong>${reservation.guest_name}</strong>!</p>
        <p>Sua reserva no <strong>${restaurantName}</strong> foi alterada. Confira os dados atualizados:</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;">
          <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
          <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
          <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
          ${envRow}
          ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Endereço</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
        </table>
        <p style="color:#666;font-size:14px;">Em caso de dúvidas, entre em contato com o restaurante.</p>
      </div>
    `;
  }

  return { subject, html };
}
