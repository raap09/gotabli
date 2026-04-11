import { supabase } from "@/integrations/supabase/client";

type EmailType = "confirmation" | "cancellation" | "reminder" | "pending";

interface LookupData {
  restaurantId: string;
  date: string;
  timeSlot: string;
  guestEmail: string;
}

export const sendReservationEmail = async (type: EmailType, reservationId: string) => {
  try {
    const { error } = await supabase.functions.invoke("send-reservation-notification", {
      body: { type, reservationId },
    });
    if (error) {
      console.error(`Failed to send ${type} notification:`, error);
    }
  } catch (err) {
    console.error(`Notification send error (${type}):`, err);
  }
};

export const sendReservationEmailByLookup = async (type: EmailType, lookup: LookupData) => {
  try {
    const { error } = await supabase.functions.invoke("send-reservation-notification", {
      body: { type, lookup },
    });
    if (error) {
      console.error(`Failed to send ${type} notification (lookup):`, error);
    }
  } catch (err) {
    console.error(`Notification send error (${type}, lookup):`, err);
  }
};

export const notifyAdminNewReservation = async (reservationId: string) => {
  try {
    const { error } = await supabase.functions.invoke("notify-admin-new-reservation", {
      body: { reservationId, eventType: "new_reservation_admin" },
    });
    if (error) {
      console.error("Failed to send admin notification:", error);
    }
  } catch (err) {
    console.error("Admin notification error:", err);
  }
};

export const notifyAdminCancellation = async (reservationId: string) => {
  try {
    const { error } = await supabase.functions.invoke("notify-admin-new-reservation", {
      body: { reservationId, eventType: "cancellation_admin" },
    });
    if (error) {
      console.error("Failed to send admin cancellation notification:", error);
    }
  } catch (err) {
    console.error("Admin cancellation notification error:", err);
  }
};
