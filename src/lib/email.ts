import { supabase } from "@/integrations/supabase/client";

type EmailType = "confirmation" | "cancellation" | "reminder";

export const sendReservationEmail = async (type: EmailType, reservationId: string) => {
  try {
    // Use the new multi-channel notification function
    const { error } = await supabase.functions.invoke("send-reservation-notification", {
      body: { type, reservationId },
    });
    if (error) {
      console.error(`Failed to send ${type} notification:`, error);
    }
  } catch (err) {
    // Non-blocking: notification failures should not affect the reservation flow
    console.error(`Notification send error (${type}):`, err);
  }
};

export const notifyAdminNewReservation = async (reservationId: string) => {
  try {
    const { error } = await supabase.functions.invoke("notify-admin-new-reservation", {
      body: { reservationId },
    });
    if (error) {
      console.error("Failed to send admin notification:", error);
    }
  } catch (err) {
    console.error("Admin notification error:", err);
  }
};
