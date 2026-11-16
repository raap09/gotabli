import { describe, it, expect } from "vitest";
import { computeExperienceFee } from "@/lib/platformFee";
describe("taxa GoTabli R$10 por ingresso", () => {
  it("restaurante absorve: cliente paga só o ingresso", () => {
    expect(computeExperienceFee(18000, 1, "restaurant")).toEqual({ feeCents: 1000, guestTotalCents: 18000, restaurantGrossCents: 17000 });
  });
  it("cliente paga: soma R$10 por pessoa", () => {
    expect(computeExperienceFee(18000, 3, "guest")).toEqual({ feeCents: 3000, guestTotalCents: 57000, restaurantGrossCents: 54000 });
  });
});
