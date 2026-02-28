import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface EmailRequest {
  type: "confirmation" | "cancellation" | "reminder";
  reservationId: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
  if (!RESEND_API_KEY) {
    return new Response(JSON.stringify({ error: "RESEND_API_KEY not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const resend = new Resend(RESEND_API_KEY);

  try {
    const { type, reservationId } = (await req.json()) as EmailRequest;

    if (!type || !reservationId) {
      throw new Error("Missing type or reservationId");
    }

    // Fetch reservation with restaurant info
    const { data: reservation, error: rError } = await supabase
      .from("reservations")
      .select("*, restaurants(name, location, phone, confirmation_message, cancellation_message)")
      .eq("id", reservationId)
      .single();

    if (rError || !reservation) {
      throw new Error("Reservation not found");
    }

    // Fetch guarantee policy for this restaurant (if any)
    const { data: guaranteePolicy } = await supabase
      .from("guarantee_policies")
      .select("*")
      .eq("restaurant_id", reservation.restaurant_id)
      .eq("is_enabled", true)
      .maybeSingle();

    // Fetch guarantee transaction for this reservation (if any)
    const { data: guaranteeTx } = await supabase
      .from("guarantee_transactions")
      .select("amount_cents, status, currency")
      .eq("reservation_id", reservationId)
      .eq("status", "hold")
      .maybeSingle();

    // Use guest_email directly from the reservation, fallback to profile email
    let recipientEmail: string | null = reservation.guest_email || null;

    if (!recipientEmail && reservation.user_id) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", reservation.user_id)
        .maybeSingle();
      recipientEmail = profile?.email ?? null;
    }

    if (!recipientEmail) {
      console.log("No email found for reservation", reservationId);
      return new Response(JSON.stringify({ success: false, reason: "no_email" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const restaurant = reservation.restaurants;
    const restaurantName = restaurant?.name ?? "Restaurante";
    const dateFormatted = new Date(reservation.date + "T00:00:00").toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    // Build guarantee info HTML block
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
            O valor será <strong>devolvido ou abatido no consumo</strong> caso você compareça. 
            Em caso de não comparecimento ou cancelamento fora do prazo, o valor será cobrado.
          </p>
        </div>
      `;
    }

    let subject = "";
    let html = "";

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
            ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Local</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
          </table>
          ${guaranteeHtml}
          ${customMsg}
          <p style="color:#666;font-size:14px;">Até lá! 🎉</p>
        </div>
      `;
    } else if (type === "cancellation") {
      subject = `❌ Reserva cancelada - ${restaurantName}`;
      const customMsg = restaurant?.cancellation_message
        ? `<p style="margin:16px 0;padding:12px;background:#fef2f2;border-radius:8px;">${restaurant.cancellation_message}</p>`
        : "";

      // Build cancellation guarantee block
      let cancelGuaranteeHtml = "";
      if (guaranteeTx && guaranteePolicy) {
        const amountFormatted = `R$ ${(guaranteeTx.amount_cents / 100).toFixed(2).replace(".", ",")}`;
        const cancelHours = guaranteePolicy.free_cancellation_hours || 24;
        // Check if cancellation is within free window
        const reservationDatetime = new Date(`${reservation.date}T${reservation.time_slot}:00`);
        const hoursUntil = (reservationDatetime.getTime() - Date.now()) / (1000 * 60 * 60);
        const isFree = hoursUntil >= cancelHours;
        cancelGuaranteeHtml = `
          <div style="margin:16px 0;padding:16px;background:${isFree ? "#f0fdf4" : "#fef2f2"};border:1px solid ${isFree ? "#bbf7d0" : "#fecaca"};border-radius:8px;">
            <p style="margin:0 0 8px;font-weight:600;color:${isFree ? "#166534" : "#991b1b"};">
              ${isFree ? "✅ Cancelamento dentro do prazo gratuito" : "⚠️ Cancelamento fora do prazo gratuito"}
            </p>
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="padding:4px 8px;color:#666;font-size:14px;">Valor da garantia</td><td style="padding:4px 8px;font-weight:600;font-size:14px;">${amountFormatted}</td></tr>
              <tr><td style="padding:4px 8px;color:#666;font-size:14px;">Status</td><td style="padding:4px 8px;font-weight:600;font-size:14px;">${isFree ? "Valor será devolvido" : "Valor será cobrado"}</td></tr>
            </table>
          </div>
        `;
      }

      html = `
        <div style="font-family:sans-serif;max-width:500px;margin:auto;">
          <h2 style="color:#dc2626;">Reserva Cancelada</h2>
          <p>Olá, <strong>${reservation.guest_name}</strong>.</p>
          <p>Sua reserva no <strong>${restaurantName}</strong> para <strong>${dateFormatted}</strong> às <strong>${reservation.time_slot}</strong> foi cancelada.</p>
          ${cancelGuaranteeHtml}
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
            ${restaurant?.location ? `<tr><td style="padding:8px;color:#666;">📍 Local</td><td style="padding:8px;">${restaurant.location}</td></tr>` : ""}
          </table>
          <p style="color:#666;font-size:14px;">Nos vemos amanhã! 😊</p>
        </div>
      `;
    }

    const emailResponse = await resend.emails.send({
      from: "GoTabli <noreply@contato.gotabli.com>",
      to: [recipientEmail],
      subject,
      html,
    });

    console.log(`Email ${type} sent for reservation ${reservationId}:`, emailResponse);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error sending email:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
