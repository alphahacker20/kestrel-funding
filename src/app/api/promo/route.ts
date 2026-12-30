import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { price_selection, PLATFORMS, ACCOUNT_TYPES } from "@/lib/orders";

const schema = z.object({
  code: z.string().trim().min(1).max(32),
  programId: z.string().min(1),
  sizeId: z.string().min(1),
  platform: z.enum(PLATFORMS),
  accountType: z.enum(ACCOUNT_TYPES),
  addonIds: z.array(z.string()).max(10).default([]),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  email: z.string().trim().email().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid promo request." }, { status: 400 });
  }
  const s = parsed.data;
  const result = await price_selection({
    email: s.email ?? "promo-preview@kestrel.local",
    programId: s.programId,
    sizeId: s.sizeId,
    platform: s.platform,
    accountType: s.accountType,
    addonIds: s.addonIds,
    quantity: s.quantity,
    promoCode: s.code,
  });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  }
  const promo = result.preview.promo;
  if (!promo) {
    return NextResponse.json({ ok: false, error: "That promo code could not be applied." }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    promo: {
      code: s.code.trim().toUpperCase(),
      quotePromo: promo,
      message: result.preview.promoMessage,
      discountCents: result.preview.quote.promoDiscount,
    },
  });
}
