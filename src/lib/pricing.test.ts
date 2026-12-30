import { describe, expect, it } from "vitest";
import { calculateQuote, quantityDiscountPct, toUsdCents } from "./pricing";

describe("quantity ladder", () => {
  it("starts at 35% for the first copy and caps at 50%", () => {
    expect(quantityDiscountPct(1)).toBe(35);
    expect(quantityDiscountPct(5)).toBe(44);
    expect(quantityDiscountPct(10)).toBe(50);
    expect(quantityDiscountPct(99)).toBe(50);
  });
});

describe("calculateQuote", () => {
  it("applies the quantity discount, add-ons and PlusPoints", () => {
    const q = calculateQuote({ baseChargeCents: 23900, addonChargeCents: 8900, quantity: 2 });
    expect(q.baseSubtotal).toBe(47800);
    expect(q.quantityDiscount).toBe(Math.round(47800 * 0.38));
    expect(q.afterQuantity).toBe(47800 - Math.round(47800 * 0.38));
    expect(q.addonTotal).toBe(17800);
    expect(q.total).toBe(q.afterQuantity + 17800);
    expect(q.plusPoints).toBe(Math.round(q.total * 0.1));
  });

  it("applies percent promos to the post-quantity base, not add-ons", () => {
    const q = calculateQuote({
      baseChargeCents: 10000,
      addonChargeCents: 5000,
      quantity: 1,
      promo: { type: "percent", value: 30 },
    });
    expect(q.afterQuantity).toBe(6500);
    expect(q.promoDiscount).toBe(Math.round(6500 * 0.3));
    expect(q.total).toBe(6500 - Math.round(6500 * 0.3) + 5000);
  });

  it("never discounts below zero with a fixed promo", () => {
    const q = calculateQuote({
      baseChargeCents: 1000,
      addonChargeCents: 0,
      quantity: 1,
      promo: { type: "fixed", value: 999999 },
    });
    expect(q.total).toBe(0);
  });

  it("free_addon promo covers the add-on for every copy", () => {
    const q = calculateQuote({
      baseChargeCents: 10000,
      addonChargeCents: 8900,
      quantity: 3,
      promo: { type: "free_addon", value: 0, addonDiscountCents: 8900 },
    });
    expect(q.promoDiscount).toBe(26700);
    expect(q.total).toBe(q.afterQuantity);
  });

  it("quantity is clamped to 1..10", () => {
    expect(calculateQuote({ baseChargeCents: 1000, addonChargeCents: 0, quantity: 0 }).baseSubtotal).toBe(1000);
    expect(calculateQuote({ baseChargeCents: 1000, addonChargeCents: 0, quantity: 50 }).baseSubtotal).toBe(10000);
  });
});

describe("currency conversion", () => {
  it("converts ZAR cents to USD cents at the configured rate", () => {
    expect(toUsdCents(185000, "ZAR", 18.5)).toBe(10000);
    expect(toUsdCents(10000, "USD", 18.5)).toBe(10000);
  });
});
