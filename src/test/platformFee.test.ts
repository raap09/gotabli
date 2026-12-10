import { describe, it, expect } from "vitest";
import { computeExperienceFee, feePerTicketCents } from "@/lib/platformFee";
import { computeExperienceFee as serverComputeExperienceFee, feePerTicketCents as serverFeePerTicketCents } from "../../supabase/functions/_shared/platformFee";

describe.each([
  { name: "app", feePerTicketCents, computeExperienceFee },
  { name: "servidor", feePerTicketCents: serverFeePerTicketCents, computeExperienceFee: serverComputeExperienceFee },
])("taxa GoTabli 10% por ingresso, mín R$5, sem teto ($name)", ({ feePerTicketCents, computeExperienceFee }) => {
  it("10% do ingresso", () => expect(feePerTicketCents(18000)).toBe(1800));
  it("mínimo R$5", () => expect(feePerTicketCents(3000)).toBe(500));
  it("sem teto", () => expect(feePerTicketCents(60000)).toBe(6000));
  it("restaurante absorve", () =>
    expect(computeExperienceFee(10000, 2, "restaurant")).toEqual({ feeCents: 2000, guestTotalCents: 20000, restaurantGrossCents: 18000 }));
  it("cliente paga", () =>
    expect(computeExperienceFee(10000, 2, "guest")).toEqual({ feeCents: 2000, guestTotalCents: 22000, restaurantGrossCents: 20000 }));
});
