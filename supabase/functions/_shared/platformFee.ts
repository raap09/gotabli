// GoTabli fee per ticket: 10% of the ticket price (card processing included), min R$5, no cap.
export const PLATFORM_FEE_RATE = 0.10;
export const PLATFORM_FEE_MIN_CENTS = 500;
export type FeePayer = "restaurant" | "guest";
export function feePerTicketCents(priceCents: number) {
  return Math.max(PLATFORM_FEE_MIN_CENTS, Math.round(priceCents * PLATFORM_FEE_RATE));
}
export function computeExperienceFee(priceCents: number, qty: number, payer: FeePayer) {
  const feeCents = feePerTicketCents(priceCents) * qty;
  const ticketsCents = priceCents * qty;
  const guestTotalCents = payer === "guest" ? ticketsCents + feeCents : ticketsCents;
  const restaurantGrossCents = ticketsCents - (payer === "restaurant" ? feeCents : 0);
  return { feeCents, guestTotalCents, restaurantGrossCents };
}
