import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const escapeHtml = (s: unknown): string =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  try {
    const url = new URL(req.url);
    const token = url.searchParams.get("token");
    const action = url.searchParams.get("action"); // "confirm" or "cancel"

    if (!token || !action || !["confirm", "cancel"].includes(action)) {
      return renderHtmlPage("Erro", "Link inválido ou expirado.", "error");
    }

    // Find the reminder by token
    const { data: reminder, error: fetchErr } = await supabase
      .from("scheduled_reminders")
      .select("*, reservations(id, status, guest_name, date, time_slot, restaurant_id, restaurants(name))")
      .eq("confirmation_token", token)
      .maybeSingle();

    if (fetchErr || !reminder) {
      return renderHtmlPage("Erro", "Link inválido ou expirado.", "error");
    }

    // Check if already responded
    if (reminder.response) {
      const msg = reminder.response === "confirmed"
        ? "Sua presença já foi confirmada! ✅"
        : "Esta reserva já foi cancelada.";
      return renderHtmlPage("Já processado", msg, "info");
    }

    const reservation = reminder.reservations;
    if (!reservation) {
      return renderHtmlPage("Erro", "Reserva não encontrada.", "error");
    }

    // Check reservation is still active
    if (!["confirmed", "pending"].includes(reservation.status)) {
      return renderHtmlPage("Reserva inativa", "Esta reserva já foi cancelada ou encerrada.", "info");
    }

    const now = new Date().toISOString();
    const responseValue = action === "confirm" ? "confirmed" : "cancelled";

    // Update the reminder with the response
    await supabase
      .from("scheduled_reminders")
      .update({
        response: responseValue,
        responded_at: now,
        response_channel: "email",
      })
      .eq("id", reminder.id);

    // Update reservation status
    // Find restaurant owner for admin notification
    const { data: restaurantData } = await supabase
      .from("restaurants")
      .select("owner_user_id, name")
      .eq("id", reservation.restaurant_id)
      .maybeSingle();

    const ownerId = restaurantData?.owner_user_id;
    const restaurantName = restaurantData?.name ?? reservation.restaurants?.name ?? "Restaurante";
    const safeRestaurantName = escapeHtml(restaurantName);
    const safeGuestName = escapeHtml(reservation.guest_name);
    const safeDate = escapeHtml(reservation.date);
    const safeTime = escapeHtml(reservation.time_slot);

    if (action === "confirm") {
      // Set to confirmed (idempotent if already confirmed)
      await supabase
        .from("reservations")
        .update({ status: "confirmed" })
        .eq("id", reservation.id)
        .in("status", ["pending", "confirmed"]);

      // Log communication
      await supabase.from("communication_logs").insert({
        reservation_id: reservation.id,
        restaurant_id: reservation.restaurant_id,
        event_type: "reminder_confirmation",
        channel: "email",
        recipient: "client",
        status: "sent",
      });

      // Notify admin
      if (ownerId) {
        await supabase.from("notifications").insert({
          user_id: ownerId,
          type: "new_reservation",
          title: "Presença confirmada pelo cliente",
          message: `${reservation.guest_name} confirmou presença para ${reservation.date} às ${reservation.time_slot}. #${reservation.id}`,
        });
      }

      return renderHtmlPage(
        "Presença Confirmada! ✅",
        `Obrigado, ${safeGuestName}! Sua reserva no <strong>${safeRestaurantName}</strong> para <strong>${safeDate}</strong> às <strong>${safeTime}</strong> está confirmada. Nos vemos lá! 🎉`,
        "success"
      );
    } else {
      // Cancel reservation
      await supabase
        .from("reservations")
        .update({ status: "cancelled" })
        .eq("id", reservation.id)
        .in("status", ["pending", "confirmed"]);

      // Log communication
      await supabase.from("communication_logs").insert({
        reservation_id: reservation.id,
        restaurant_id: reservation.restaurant_id,
        event_type: "reminder_cancellation",
        channel: "email",
        recipient: "client",
        status: "sent",
      });

      // Notify admin
      if (ownerId) {
        await supabase.from("notifications").insert({
          user_id: ownerId,
          type: "new_reservation",
          title: "Reserva cancelada pelo cliente",
          message: `${reservation.guest_name} cancelou a reserva de ${reservation.date} às ${reservation.time_slot} via lembrete. #${reservation.id}`,
        });
      }

      return renderHtmlPage(
        "Reserva Cancelada",
        `Sua reserva no <strong>${safeRestaurantName}</strong> para <strong>${safeDate}</strong> às <strong>${safeTime}</strong> foi cancelada. Esperamos vê-lo em breve!`,
        "cancelled"
      );
    }
  } catch (error: unknown) {
    console.error("Error handling reminder response:", error);
    return renderHtmlPage("Erro", "Ocorreu um erro ao processar sua resposta. Tente novamente.", "error");
  }
});

function renderHtmlPage(title: string, message: string, type: "success" | "cancelled" | "error" | "info") {
  const colors = {
    success: { bg: "#f0fdf4", border: "#16a34a", icon: "✅", heading: "#16a34a" },
    cancelled: { bg: "#fef2f2", border: "#dc2626", icon: "❌", heading: "#dc2626" },
    error: { bg: "#fef2f2", border: "#dc2626", icon: "⚠️", heading: "#dc2626" },
    info: { bg: "#eff6ff", border: "#2563eb", icon: "ℹ️", heading: "#2563eb" },
  };
  const c = colors[type];

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - GoTabli</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; }
    .card { background: white; border-radius: 16px; box-shadow: 0 4px 24px rgba(0,0,0,0.08); max-width: 440px; width: 100%; padding: 40px; text-align: center; border-top: 4px solid ${c.border}; }
    .icon { font-size: 48px; margin-bottom: 16px; }
    h1 { color: ${c.heading}; font-size: 22px; margin-bottom: 12px; }
    p { color: #64748b; font-size: 15px; line-height: 1.6; }
    p strong { color: #334155; }
    .footer { margin-top: 24px; font-size: 12px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${c.icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    <p class="footer">GoTabli - Sistema de Reservas</p>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
