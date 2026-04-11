import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type AdminEventType = "new_reservation_admin" | "cancellation_admin";

interface RequestBody {
  reservationId?: string;
  eventType?: AdminEventType;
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
    const body = (await req.json()) as RequestBody;
    const eventType: AdminEventType = body.eventType || "new_reservation_admin";
    const reservationId = body.reservationId;
    const lookup = body.lookup;
    if (!reservationId && !lookup) throw new Error("Missing reservationId or lookup");

    let reservation: any;
    let resolvedId: string;

    if (reservationId) {
      const { data, error: rError } = await supabase
        .from("reservations")
        .select("*, restaurants(name, location, phone, owner_user_id)")
        .eq("id", reservationId)
        .single();
      if (rError || !data) throw new Error("Reservation not found");
      reservation = data;
      resolvedId = reservationId;
    } else {
      const { data, error: rError } = await supabase
        .from("reservations")
        .select("*, restaurants(name, location, phone, owner_user_id)")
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

    const restaurant = reservation.restaurants;
    const ownerId = restaurant?.owner_user_id;
    if (!ownerId) {
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "no_owner" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check channel config
    const { data: channelConfig } = await supabase
      .from("notification_channels")
      .select("*")
      .eq("restaurant_id", reservation.restaurant_id)
      .eq("event_type", eventType)
      .maybeSingle();

    const emailEnabled = channelConfig?.email_enabled ?? false;
    const whatsappEnabled = channelConfig?.whatsapp_enabled ?? false;

    if (!emailEnabled && !whatsappEnabled) {
      console.log(`Admin notifications disabled for ${eventType} on restaurant ${reservation.restaurant_id}`);
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "disabled" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get owner's profile
    const { data: ownerProfile } = await supabase
      .from("profiles")
      .select("email, name, phone")
      .eq("id", ownerId)
      .maybeSingle();

    const ownerEmail = ownerProfile?.email;
    // Priority: owner's personal phone → fallback to restaurant phone
    const ownerPhone = ownerProfile?.phone || restaurant?.phone;

    const restaurantName = restaurant?.name ?? "Restaurante";
    const dateFormatted = new Date(reservation.date + "T00:00:00").toLocaleDateString("pt-BR", {
      day: "2-digit", month: "long", year: "numeric",
    });

    const results: { channel: string; status: string; error?: string }[] = [];

    // ---- EMAIL ----
    if (emailEnabled && ownerEmail) {
      try {
        const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
        if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
        const resend = new Resend(RESEND_API_KEY);

        const isNewReservation = eventType === "new_reservation_admin";
        const subject = isNewReservation
          ? `📅 Nova reserva - ${restaurantName}`
          : `❌ Reserva cancelada - ${restaurantName}`;

        const html = isNewReservation
          ? buildNewReservationEmail(reservation, restaurant, ownerProfile, restaurantName, dateFormatted)
          : buildCancellationAdminEmail(reservation, ownerProfile, restaurantName, dateFormatted);

        await resend.emails.send({
          from: "GoTabli <noreply@contato.gotabli.com>",
          to: [ownerEmail],
          subject,
          html,
        });
        results.push({ channel: "email", status: "sent" });

        await supabase.from("communication_logs").insert({
          reservation_id: resolvedId,
          restaurant_id: reservation.restaurant_id,
          event_type: eventType,
          channel: "email",
          recipient: ownerEmail,
          status: "sent",
        });
      } catch (emailErr: unknown) {
        const msg = emailErr instanceof Error ? emailErr.message : "Unknown error";
        console.error(`Admin email failed:`, msg);
        results.push({ channel: "email", status: "failed", error: msg });
        await supabase.from("communication_logs").insert({
          reservation_id: resolvedId,
          restaurant_id: reservation.restaurant_id,
          event_type: eventType,
          channel: "email",
          recipient: ownerEmail,
          status: "failed",
          error_message: msg,
        });
      }
    }

    // ---- WHATSAPP ----
    if (whatsappEnabled && ownerPhone) {
      try {
        const TWILIO_ACCOUNT_SID = Deno.env.get("TWILIO_ACCOUNT_SID");
        const TWILIO_AUTH_TOKEN = Deno.env.get("TWILIO_AUTH_TOKEN");
        const TWILIO_WHATSAPP_NUMBER = Deno.env.get("TWILIO_WHATSAPP_NUMBER");
        if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_NUMBER) {
          throw new Error("Twilio credentials not configured");
        }

        const toNumber = ownerPhone.startsWith("+") ? ownerPhone : `+55${ownerPhone.replace(/\D/g, "")}`;
        const fromNumber = TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:") ? TWILIO_WHATSAPP_NUMBER : `whatsapp:${TWILIO_WHATSAPP_NUMBER}`;

        // Use the appropriate template based on event type
        // For admin notifications we use the same templates as customer-facing
        // since they contain reservation details. The admin context is clear from delivery.
        const contentSid = eventType === "new_reservation_admin"
          ? "HX2a47b651ed81de7bfed6f09d2b70d4ad" // confirmation template
          : "HX3cf5af329af4813775f9ac33c15fed43"; // cancellation template

        const contentVariables = JSON.stringify({
          "1": reservation.guest_name,
          "2": restaurantName,
          "3": dateFormatted,
          "4": reservation.time_slot,
          "5": String(reservation.people_count),
        });

        const twilioBody = new URLSearchParams({
          From: fromNumber,
          To: `whatsapp:${toNumber}`,
          ContentSid: contentSid,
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
          body: twilioBody.toString(),
        });

        if (!twilioRes.ok) {
          const errBody = await twilioRes.text();
          throw new Error(`Twilio error [${twilioRes.status}]: ${errBody}`);
        }

        results.push({ channel: "whatsapp", status: "sent" });
        await supabase.from("communication_logs").insert({
          reservation_id: resolvedId,
          restaurant_id: reservation.restaurant_id,
          event_type: eventType,
          channel: "whatsapp",
          recipient: toNumber,
          status: "sent",
        });
      } catch (waErr: unknown) {
        const msg = waErr instanceof Error ? waErr.message : "Unknown error";
        console.error(`Admin WhatsApp failed:`, msg);
        results.push({ channel: "whatsapp", status: "failed", error: msg });
        await supabase.from("communication_logs").insert({
          reservation_id: resolvedId,
          restaurant_id: reservation.restaurant_id,
          event_type: eventType,
          channel: "whatsapp",
          recipient: ownerPhone,
          status: "failed",
          error_message: msg,
        });
      }
    } else if (whatsappEnabled && !ownerPhone) {
      console.log("WhatsApp enabled for admin but owner has no phone configured");
    }

    console.log(`Admin notification (${eventType}) results:`, results);

    return new Response(JSON.stringify({ success: true, results }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error sending admin notification:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// ---- Email builders ----

function buildNewReservationEmail(reservation: any, restaurant: any, ownerProfile: any, restaurantName: string, dateFormatted: string): string {
  return `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;">
      <h2 style="color:#2563eb;">Nova Reserva Recebida</h2>
      <p>Olá, <strong>${ownerProfile?.name ?? "Admin"}</strong>!</p>
      <p>Uma nova reserva foi feita no <strong>${restaurantName}</strong>:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <tr><td style="padding:8px;color:#666;">👤 Cliente</td><td style="padding:8px;font-weight:600;">${reservation.guest_name}</td></tr>
        <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
        <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
        <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
        ${reservation.guest_phone ? `<tr><td style="padding:8px;color:#666;">📱 Telefone</td><td style="padding:8px;">${reservation.guest_phone}</td></tr>` : ""}
        ${reservation.guest_email ? `<tr><td style="padding:8px;color:#666;">📧 Email</td><td style="padding:8px;">${reservation.guest_email}</td></tr>` : ""}
        ${reservation.notes ? `<tr><td style="padding:8px;color:#666;">📝 Obs</td><td style="padding:8px;">${reservation.notes}</td></tr>` : ""}
      </table>
      <p><strong>Status:</strong> ${reservation.status === "confirmed" ? "✅ Confirmada automaticamente" : "⏳ Pendente de confirmação"}</p>
      <p style="color:#666;font-size:14px;margin-top:16px;">Acesse o painel admin do GoTabli para gerenciar esta reserva.</p>
    </div>
  `;
}

function buildCancellationAdminEmail(reservation: any, ownerProfile: any, restaurantName: string, dateFormatted: string): string {
  return `
    <div style="font-family:sans-serif;max-width:500px;margin:auto;">
      <h2 style="color:#dc2626;">Reserva Cancelada</h2>
      <p>Olá, <strong>${ownerProfile?.name ?? "Admin"}</strong>.</p>
      <p>Uma reserva no <strong>${restaurantName}</strong> foi cancelada:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <tr><td style="padding:8px;color:#666;">👤 Cliente</td><td style="padding:8px;font-weight:600;">${reservation.guest_name}</td></tr>
        <tr><td style="padding:8px;color:#666;">📅 Data</td><td style="padding:8px;font-weight:600;">${dateFormatted}</td></tr>
        <tr><td style="padding:8px;color:#666;">🕐 Horário</td><td style="padding:8px;font-weight:600;">${reservation.time_slot}</td></tr>
        <tr><td style="padding:8px;color:#666;">👥 Pessoas</td><td style="padding:8px;font-weight:600;">${reservation.people_count}</td></tr>
      </table>
      <p style="color:#666;font-size:14px;">Acesse o painel admin do GoTabli para mais detalhes.</p>
    </div>
  `;
}
