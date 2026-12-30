import { prisma } from "./db";
import type { Promotion } from "@prisma/client";
import type { QuotePromo } from "./pricing";

export interface PromoAddonInfo {
  name: string;
  priceCents: number;
}

export interface PromoContext {
  programId: string;
  programName: string;
  /** base subtotal after the quantity discount, USD cents */
  afterQuantityCents: number;
  quantity: number;
  addonIds: string[];
  addons: Record<string, PromoAddonInfo>;
  /** how many live orders this email already has with this code */
  usedByEmail?: number;
  now?: Date;
}

export type PromoCheck =
  | {
      ok: true;
      promotion: Promotion;
      quotePromo: QuotePromo;
      /** total USD cents taken off this order */
      discountCents: number;
      message: string;
    }
  | { ok: false; error: string };

function json_array(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Pure promotion rules — no database access. */
export function check_promo(promotion: Promotion | null, ctx: PromoContext): PromoCheck {
  if (!promotion) return { ok: false, error: "That promo code does not exist." };
  const now = ctx.now ?? new Date();
  const code = promotion.code.toUpperCase();

  if (!promotion.active) return { ok: false, error: "This promo code is not active." };
  if (promotion.startsAt && promotion.startsAt.getTime() > now.getTime()) {
    return { ok: false, error: "This promo code has not started yet." };
  }
  if (promotion.endsAt && promotion.endsAt.getTime() < now.getTime()) {
    return { ok: false, error: "This promo code has expired." };
  }

  const applies = json_array(promotion.appliesToProgramIds);
  const excluded = json_array(promotion.excludedProgramIds);
  if (applies.length > 0 && !applies.includes(ctx.programId)) {
    return { ok: false, error: `${code} is not valid for ${ctx.programName}.` };
  }
  if (excluded.includes(ctx.programId)) {
    return { ok: false, error: `${code} is not valid for ${ctx.programName}.` };
  }
  if (ctx.afterQuantityCents < promotion.minSpend) {
    const min = (promotion.minSpend / 100).toFixed(2);
    return { ok: false, error: `${code} needs a minimum spend of $${min} after quantity discount.` };
  }
  if (promotion.maxUses != null && promotion.usedCount >= promotion.maxUses) {
    return { ok: false, error: `${code} has reached its usage limit.` };
  }
  if ((ctx.usedByEmail ?? 0) >= promotion.perUserLimit) {
    return { ok: false, error: `You have already used ${code}.` };
  }

  if (promotion.type === "percent") {
    const pct = Math.min(100, Math.max(0, promotion.value));
    const discountCents = Math.round((ctx.afterQuantityCents * pct) / 100);
    return {
      ok: true,
      promotion,
      quotePromo: { type: "percent", value: pct },
      discountCents,
      message: `${code} applied — ${pct}% off the eligible base price.`,
    };
  }

  if (promotion.type === "fixed") {
    const discountCents = Math.min(promotion.value, ctx.afterQuantityCents);
    return {
      ok: true,
      promotion,
      quotePromo: { type: "fixed", value: promotion.value },
      discountCents,
      message: `${code} applied — $${(discountCents / 100).toFixed(2)} off.`,
    };
  }

  if (promotion.type === "free_addon") {
    const addonId = promotion.addonId ?? "";
    const addon = ctx.addons[addonId];
    if (!addon) return { ok: false, error: `${code} is not configured correctly.` };
    if (!ctx.addonIds.includes(addonId)) {
      return { ok: false, error: `Add the “${addon.name}” add-on to use ${code}.` };
    }
    const discountCents = Math.min(addon.priceCents * ctx.quantity, addon.priceCents * ctx.quantity);
    return {
      ok: true,
      promotion,
      quotePromo: { type: "free_addon", value: 0, addonDiscountCents: addon.priceCents },
      discountCents,
      message: `${code} applied — the “${addon.name}” add-on is free.`,
    };
  }

  return { ok: false, error: "This promo code is not supported." };
}

/** DB-backed lookup: fetch by code, count the email's live uses, evaluate. */
export async function lookup_promo(raw_code: string, ctx: PromoContext): Promise<PromoCheck> {
  const code = raw_code.trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a promo code first." };
  const promotion = await prisma.promotion.findUnique({ where: { code } });
  return check_promo(promotion, ctx);
}

export async function count_promo_uses_by_email(code: string, email: string): Promise<number> {
  return prisma.order.count({
    where: {
      promoCode: code.trim().toUpperCase(),
      email: email.toLowerCase().trim(),
      status: { in: ["awaiting_payment", "payment_submitted", "paid"] },
    },
  });
}
