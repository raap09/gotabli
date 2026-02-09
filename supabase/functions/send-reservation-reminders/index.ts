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
    // Get tomorrow's date
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    // Find confirmed reservations for tomorrow with user_id
    const { data: reservations, error } = await supabase
      .from("reservations")
      .select("*, restaurants(name, location, phone)")
      .eq("date", tomorrowStr)
      .in("status", ["confirmed", "pending"])
      .not("user_id", "is", null);

    if (error) throw error;

    console.log(`Found ${reservations?.length ?? 0} reservations for ${tomorrowStr}`);

    let sent = 0;
    for (const reservation of reservations ?? []) {
      // Get email
      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", reservation.user_id!)
        .maybeSingle();

      if (!profile?.email) continue;

      const restaurant = reservation.restaurants;
      const restaurantName = restaurant?.name ?? "Restaurante";

      try {
        await resend.emails.send({
          from: "MesaFácil <onboarding@resend.dev>",
          to: [profile.email],
          subject: `🔔 Lembrete: reserva amanhã - ${restaurantName}`,
          html: `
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
          `,
        });
        sent++;
      } catch (emailErr) {
        console.error(`Failed to send reminder to ${profile.email}:`, emailErr);
      }
    }

    console.log(`Sent ${sent} reminder emails for ${tomorrowStr}`);

    return new Response(JSON.stringify({ success: true, sent, total: reservations?.length ?? 0 }), {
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
