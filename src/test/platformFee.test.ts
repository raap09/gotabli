import { describe, it, expect } from "vitest";
import { computeExperienceFee, feePerTicketCents } from "@/lib/platformFee";
describe("taxa GoTabli 6% por ingresso, mín R$5, teto R$25", () => {
  it("6% do ingresso", () => expect(feePerTicketCents(18000)).toBe(1080));
  it("mínimo R$5", () => expect(feePerTicketCents(5000)).toBe(500));
  it("teto R$25", () => expect(feePerTicketCents(60000)).toBe(2500));
  it("restaurante absorve", () =>
    expect(computeExperienceFee(18000, 2, "restaurant")).toEqual({ feeCents: 2160, guestTotalCents: 36000, restaurantGrossCents: 33840 }));
  it("cliente paga", () =>
    expect(computeExperienceFee(18000, 3, "guest")).toEqual({ feeCents: 3240, guestTotalCents: 57240, restaurantGrossCents: 54000 }));
});
