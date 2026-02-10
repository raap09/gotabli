import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "npm:resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface RequestBody {
  reservationId: string;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { reservationId } = (await req.json()) as RequestBody;
    if (!reservationId) throw new Error("Missing reservationId");

    // Fetch reservation with restaurant info
    const { data: reservation, error: rError } = await supabase
      .from("reservations")
      .select("*, restaurants(name, location, phone, owner_user_id)")
      .eq("id", reservationId)
      .single();
    if (rError || !reservation) throw new Error("Reservation not found");

    const restaurant = reservation.restaurants;
    const ownerId = restaurant?.owner_user_id;
    if (!ownerId) {
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "no_owner" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if admin email notification is enabled for this restaurant
    const { data: channelConfig } = await supabase
      .from("notification_channels")
      .select("*")
      .eq("restaurant_id", reservation.restaurant_id)
      .eq("event_type", "new_reservation_admin")
      .maybeSingle();

    const emailEnabled = channelConfig?.email_enabled ?? false; // Default OFF
    if (!emailEnabled) {
      console.log(`Admin email notification disabled for restaurant ${reservation.restaurant_id}`);
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "disabled" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get owner's email
    const { data: ownerProfile } = await supabase
      .from("profiles")
      .select("email, name")
      .eq("id", ownerId)
      .maybeSingle();

    const ownerEmail = ownerProfile?.email;
    if (!ownerEmail) {
      console.log("Owner has no email configured");
      return new Response(JSON.stringify({ success: true, skipped: true, reason: "no_email" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");
    const resend = new Resend(RESEND_API_KEY);

    const restaurantName = restaurant?.name ?? "Restaurante";
    const dateFormatted = new Date(reservation.date + "T00:00:00").toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    const subject = `📅 Nova reserva - ${restaurantName}`;
    const html = `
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
        <p style="margin-top:16px;">
          <strong>Status:</strong> ${reservation.status === "confirmed" ? "✅ Confirmada automaticamente" : "⏳ Pendente de confirmação"}
        </p>
        <p style="color:#666;font-size:14px;margin-top:16px;">Acesse o painel admin do GoTabli para gerenciar esta reserva.</p>
      </div>
    `;

    await resend.emails.send({
      from: "GoTabli <noreply@contato.gotabli.com>",
      to: [ownerEmail],
      subject,
      html,
    });

    // Log communication
    await supabase.from("communication_logs").insert({
      reservation_id: reservationId,
      restaurant_id: reservation.restaurant_id,
      event_type: "new_reservation_admin",
      channel: "email",
      recipient: ownerEmail,
      status: "sent",
    });

    console.log(`Admin notification email sent to ${ownerEmail}`);

    return new Response(JSON.stringify({ success: true, sent: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Error sending admin notification:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
