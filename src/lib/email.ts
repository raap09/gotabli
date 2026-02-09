import { supabase } from "@/integrations/supabase/client";

type EmailType = "confirmation" | "cancellation" | "reminder";

export const sendReservationEmail = async (type: EmailType, reservationId: string) => {
  try {
    const { error } = await supabase.functions.invoke("send-reservation-email", {
      body: { type, reservationId },
    });
    if (error) {
      console.error(`Failed to send ${type} email:`, error);
    }
  } catch (err) {
    // Non-blocking: email failures should not affect the reservation flow
    console.error(`Email send error (${type}):`, err);
  }
};
