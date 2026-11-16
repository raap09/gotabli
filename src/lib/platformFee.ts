export const PLATFORM_FEE_PER_TICKET_CENTS = 1000;
export type FeePayer = "restaurant" | "guest";
export function computeExperienceFee(priceCents: number, qty: number, payer: FeePayer) {
  const feeCents = PLATFORM_FEE_PER_TICKET_CENTS * qty;
  const ticketsCents = priceCents * qty;
  const guestTotalCents = payer === "guest" ? ticketsCents + feeCents : ticketsCents;
  const restaurantGrossCents = ticketsCents - (payer === "restaurant" ? feeCents : 0);
  return { feeCents, guestTotalCents, restaurantGrossCents };
}
