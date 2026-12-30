export const QUANTITY_DISCOUNT_LADDER = [35, 38, 40, 42, 44, 45, 46, 47, 48, 50] as const;
export const MAX_QUANTITY = 10;
export const PLUS_POINTS_PCT = 10;

export type PromoType = "percent" | "fixed" | "free_addon";

export interface QuotePromo {
  type: PromoType;
  /** percent number for "percent", USD cents for "fixed", 0 for free_addon */
  value: number;
  /** USD cents removed from the add-on total when type is free_addon */
  addonDiscountCents?: number;
}

export interface QuoteInput {
  /** per-account base price in USD cents (already converted from ZAR if needed) */
  baseChargeCents: number;
  /** per-account add-ons total in USD cents */
  addonChargeCents: number;
  quantity: number;
  promo?: QuotePromo | null;
}

export interface Quote {
  baseSubtotal: number;
  quantityDiscount: number;
  afterQuantity: number;
  promoDiscount: number;
  addonTotal: number;
  total: number;
  plusPoints: number;
}

export function clampQuantity(q: number): number {
  if (!Number.isFinite(q)) return 1;
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(q)));
}

/** Quantity ladder: 1st copy −35%, rising to −50% at 10 copies. */
export function quantityDiscountPct(quantity: number): number {
  const q = clampQuantity(quantity);
  return QUANTITY_DISCOUNT_LADDER[q - 1];
}

export function calculateQuote(input: QuoteInput): Quote {
  const quantity = clampQuantity(input.quantity);
  const baseCharge = Math.max(0, Math.round(input.baseChargeCents));
  const addonCharge = Math.max(0, Math.round(input.addonChargeCents));

  const baseSubtotal = baseCharge * quantity;
  const quantityDiscount = Math.round((baseSubtotal * quantityDiscountPct(quantity)) / 100);
  const afterQuantity = baseSubtotal - quantityDiscount;
  const addonTotal = addonCharge * quantity;

  let promoDiscount = 0;
  const promo = input.promo;
  if (promo) {
    if (promo.type === "percent") {
      const pct = Math.min(100, Math.max(0, promo.value));
      promoDiscount = Math.round((afterQuantity * pct) / 100);
    } else if (promo.type === "fixed") {
      promoDiscount = Math.min(afterQuantity + addonTotal, Math.max(0, Math.round(promo.value)));
    } else if (promo.type === "free_addon") {
      const disc = Math.max(0, Math.round(promo.addonDiscountCents ?? 0));
      promoDiscount = Math.min(addonTotal, disc * quantity);
    }
  }

  const total = Math.max(0, afterQuantity - promoDiscount + addonTotal);
  const plusPoints = Math.round((total * PLUS_POINTS_PCT) / 100);

  return {
    baseSubtotal,
    quantityDiscount,
    afterQuantity,
    promoDiscount,
    addonTotal,
    total,
    plusPoints,
  };
}

/** Convert an account-currency price in cents into USD cents for USDT charging. */
export function toUsdCents(priceCents: number, currency: string, zarPerUsd: number): number {
  if (currency === "USD") return priceCents;
  if (currency === "ZAR") {
    const rate = zarPerUsd > 0 ? zarPerUsd : 1;
    return Math.round(priceCents / rate);
  }
  return priceCents;
}
