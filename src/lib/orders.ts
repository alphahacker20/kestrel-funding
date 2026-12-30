import { z } from "zod";
import { prisma } from "./db";
import { get_settings, setting_number } from "./settings";
import { calculateQuote, clampQuantity, toUsdCents, type QuotePromo } from "./pricing";
import { lookup_promo, count_promo_uses_by_email, check_promo, type PromoAddonInfo } from "./promo";
import { random_code, random_order_code, encrypt_secret } from "./crypto";
import { parse_rules } from "./catalog";
import { send_welcome_email, send_order_rejected_email, send_magic_link_email } from "./mailer";
import { create_magic_token, site_url } from "./auth";
import type { ProgramRules } from "./rules/types";

export const PLATFORMS = ["MT5", "Match-Trader", "cTrader"] as const;
export const ACCOUNT_TYPES = ["commission_free", "raw"] as const;
export type Platform = (typeof PLATFORMS)[number];
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const account_type_label = (t: string): string =>
  t === "raw" ? "RAW Spreads" : "Commission Free";

export const order_selection_schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  programId: z.string().min(1),
  sizeId: z.string().min(1),
  platform: z.enum(PLATFORMS),
  accountType: z.enum(ACCOUNT_TYPES),
  addonIds: z.array(z.string()).max(10).default([]),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  promoCode: z.string().trim().max(32).optional().default(""),
  utm: z.record(z.string(), z.string()).optional(),
});

export type OrderSelection = z.infer<typeof order_selection_schema>;

export interface PricePreview {
  ok: true;
  baseChargeCents: number;
  addonChargeCents: number;
  quantity: number;
  quote: ReturnType<typeof calculateQuote>;
  promo: QuotePromo | null;
  promoMessage: string | null;
}

export type OrderResult =
  | { ok: true; orderId: string; code: string; email: string }
  | { ok: false; error: string };

/** Server-side price calculation for a validated selection. Never trusts client totals. */
export async function price_selection(
  selection: OrderSelection,
  opts: { skipPromo?: boolean } = {},
): Promise<{ ok: true; preview: PricePreview; programName: string } | { ok: false; error: string }> {
  const settings = await get_settings();
  const zarPerUsd = setting_number(settings, "zar_per_usd", 18.5);

  const program = await prisma.program.findUnique({ where: { id: selection.programId } });
  if (!program || !program.isActive) return { ok: false, error: "That program is not available." };
  const rules = parse_rules(program.rulesJson);
  if (!rules) return { ok: false, error: "Program configuration error." };

  const size = await prisma.accountSize.findUnique({ where: { id: selection.sizeId } });
  if (!size || size.programId !== program.id || !size.isActive) {
    return { ok: false, error: "That account size is not available for this program." };
  }
  if (size.currency === "ZAR" && selection.platform !== "MT5") {
    return { ok: false, error: "ZAR accounts are available on MetaTrader 5 only." };
  }
  if (!rules.platforms.includes(selection.platform)) {
    return { ok: false, error: `${selection.platform} is not available for ${program.name}.` };
  }

  // Add-ons must be active and attached to this program
  const eligible = await prisma.programAddon.findMany({
    where: { programId: program.id, addonId: { in: selection.addonIds } },
    include: { addon: true },
  });
  const uniqueAddonIds = [...new Set(selection.addonIds)];
  if (eligible.length !== uniqueAddonIds.length || eligible.some((e) => !e.addon.isActive)) {
    return { ok: false, error: "One of the selected add-ons is not available for this program." };
  }
  const addonChargeCents = eligible.reduce((sum, e) => sum + e.addon.price, 0);

  const baseChargeCents = toUsdCents(size.price, size.currency, zarPerUsd);
  const quantity = clampQuantity(selection.quantity);

  const baseQuote = calculateQuote({ baseChargeCents, addonChargeCents, quantity });

  let quotePromo: QuotePromo | null = null;
  let promoMessage: string | null = null;
  if (!opts.skipPromo && selection.promoCode) {
    const addonsMap: Record<string, PromoAddonInfo> = {};
    for (const e of eligible) addonsMap[e.addon.id] = { name: e.addon.name, priceCents: e.addon.price };
    // For free_addon codes we need all eligible addons of the program, not only selected ones
    const allEligible = await prisma.programAddon.findMany({
      where: { programId: program.id },
      include: { addon: true },
    });
    for (const e of allEligible) addonsMap[e.addon.id] = { name: e.addon.name, priceCents: e.addon.price };
    const usedByEmail = selection.email ? await count_promo_uses_by_email(selection.promoCode, selection.email) : 0;
    const check = await lookup_promo(selection.promoCode, {
      programId: program.id,
      programName: program.name,
      afterQuantityCents: baseQuote.afterQuantity,
      quantity,
      addonIds: uniqueAddonIds,
      addons: addonsMap,
      usedByEmail,
    });
    if (!check.ok) return { ok: false, error: check.error };
    quotePromo = check.quotePromo;
    promoMessage = check.message;
  }

  const quote = calculateQuote({ baseChargeCents, addonChargeCents, quantity, promo: quotePromo });
  return {
    ok: true,
    programName: program.name,
    preview: { ok: true, baseChargeCents, addonChargeCents, quantity, quote, promo: quotePromo, promoMessage },
  };
}

async function unique_order_code(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = random_order_code();
    const exists = await prisma.order.findUnique({ where: { code } });
    if (!exists) return code;
  }
  return `ORD-${random_code(8)}`;
}

/** Creates an unpaid order and (for guests) a magic link. Server-validated end to end. */
export async function create_order(raw_input: unknown): Promise<OrderResult> {
  const parsed = order_selection_schema.safeParse(raw_input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first ? `${first.path.join(".")}: ${first.message}` : "Invalid order request." };
  }
  const selection = parsed.data;

  const priced = await price_selection(selection);
  if (!priced.ok) return { ok: false, error: priced.error };
  const { preview } = priced;

  const settings = await get_settings();
  const expiryMinutes = setting_number(settings, "order_expiry_minutes", 30);
  const walletAddress = settings.usdt_trc20_wallet;

  const program = await prisma.program.findUniqueOrThrow({ where: { id: selection.programId } });

  let user = await prisma.user.findUnique({ where: { email: selection.email } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        email: selection.email,
        name: selection.email.split("@")[0],
        emailVerified: false,
      },
    });
  }

  const code = await unique_order_code();
  const now = new Date();
  const order = await prisma.order.create({
    data: {
      code,
      userId: user.id,
      email: selection.email,
      programId: program.id,
      accountSizeId: selection.sizeId,
      platform: selection.platform,
      accountType: selection.accountType,
      quantity: preview.quantity,
      addonIds: JSON.stringify([...new Set(selection.addonIds)]),
      promoCode: preview.promo ? selection.promoCode.trim().toUpperCase() : null,
      subtotal: preview.quote.baseSubtotal,
      quantityDiscount: preview.quote.quantityDiscount,
      promoDiscount: preview.quote.promoDiscount,
      addonTotal: preview.quote.addonTotal,
      plusPoints: preview.quote.plusPoints,
      total: preview.quote.total,
      currency: "USD",
      status: "awaiting_payment",
      paymentProvider: "usdt_trc20",
      walletAddress,
      amountDueUsdt: preview.quote.total,
      expiresAt: new Date(now.getTime() + expiryMinutes * 60_000),
      utmJson: selection.utm ? JSON.stringify(selection.utm) : null,
    },
  });

  if (preview.promo) {
    await prisma.promotion.update({
      where: { code: selection.promoCode.trim().toUpperCase() },
      data: { usedCount: { increment: 1 } },
    });
  }

  await prisma.auditLog.create({
    data: { action: "order.created", entity: "Order", entityId: order.id, metadata: JSON.stringify({ code, total: order.total }) },
  });

  // Guest checkout: send a magic link so the buyer can reach the dashboard later
  const token = await create_magic_token(selection.email, "login");
  await send_magic_link_email(selection.email, settings.brand_name, site_url(`/auth/verify?token=${token}`));

  return { ok: true, orderId: order.id, code: order.code, email: selection.email };
}

/** Submit a TRON transaction hash for an awaiting order. */
export async function submit_order_tx(code: string, tx_hash: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const hash = tx_hash.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(hash)) {
    return { ok: false, error: "A TRON transaction hash is 64 hexadecimal characters." };
  }
  const order = await prisma.order.findUnique({ where: { code } });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "awaiting_payment") return { ok: false, error: "This order is not awaiting payment." };
  if (order.expiresAt.getTime() < Date.now()) return { ok: false, error: "This payment window has expired. Create a fresh order." };

  const duplicate = await prisma.order.findFirst({ where: { txHash: { equals: hash }, id: { not: order.id } } });
  if (duplicate) return { ok: false, error: "That transaction hash has already been submitted for another order." };

  await prisma.order.update({ where: { id: order.id }, data: { status: "payment_submitted", txHash: hash } });
  await prisma.auditLog.create({
    data: { action: "order.tx_submitted", entity: "Order", entityId: order.id, metadata: JSON.stringify({ code, txHash: hash }) },
  });
  return { ok: true };
}

/** Clone an expired/unpaid order into a fresh one with a new code and window. */
export async function renew_order(code: string): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
  const order = await prisma.order.findUnique({ where: { code } });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status !== "awaiting_payment") return { ok: false, error: "Only unpaid orders can be renewed." };

  const settings = await get_settings();
  const expiryMinutes = setting_number(settings, "order_expiry_minutes", 30);
  const newCode = await unique_order_code();
  const now = new Date();

  await prisma.order.update({
    where: { id: order.id },
    data: { status: "expired", adminNote: order.adminNote ?? "Payment window expired — replaced by a new order." },
  });
  const fresh = await prisma.order.create({
    data: {
      code: newCode,
      userId: order.userId,
      email: order.email,
      programId: order.programId,
      accountSizeId: order.accountSizeId,
      platform: order.platform,
      accountType: order.accountType,
      quantity: order.quantity,
      addonIds: order.addonIds,
      promoCode: order.promoCode,
      subtotal: order.subtotal,
      quantityDiscount: order.quantityDiscount,
      promoDiscount: order.promoDiscount,
      addonTotal: order.addonTotal,
      plusPoints: order.plusPoints,
      total: order.total,
      currency: order.currency,
      status: "awaiting_payment",
      paymentProvider: "usdt_trc20",
      walletAddress: settings.usdt_trc20_wallet,
      amountDueUsdt: order.total,
      expiresAt: new Date(now.getTime() + expiryMinutes * 60_000),
      utmJson: order.utmJson,
    },
  });
  await prisma.auditLog.create({
    data: { action: "order.renewed", entity: "Order", entityId: fresh.id, metadata: JSON.stringify({ from: code, to: newCode }) },
  });
  return { ok: true, code: fresh.code };
}

function server_for_platform(platform: string): string {
  if (platform === "cTrader") return "Kestrel-Sim-cTrader-01";
  if (platform === "Match-Trader") return "Kestrel-Sim-Match-01";
  return "Kestrel-Sim-MT5-01";
}

function phase_for_rules(rules: ProgramRules): string {
  if (rules.family === "instant") return "funded";
  if (rules.family === "pnpl") return "challenge";
  if (rules.family === "two_phase") return "phase1";
  return "phase1";
}

/** Admin confirms the on-chain payment → order paid, account provisioned, PlusPoints and affiliate commission credited. */
export async function confirm_order_payment(orderId: string, actorId: string | null): Promise<{ ok: true; accountId: string } | { ok: false; error: string }> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { program: true, accountSize: true, user: true },
  });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "paid") return { ok: false, error: "Order is already paid." };
  if (order.status === "rejected") return { ok: false, error: "Rejected orders cannot be confirmed." };
  if (!order.txHash) return { ok: false, error: "No transaction hash has been submitted for this order." };
  if (!order.accountSize) return { ok: false, error: "Order has no account size." };

  const settings = await get_settings();
  const rules = parse_rules(order.program.rulesJson);
  const size = order.accountSize;
  const now = new Date();
  const startingBalance = size.size * 100; // cents in the account currency

  await prisma.order.update({ where: { id: order.id }, data: { status: "paid", paidAt: now } });

  const login = `KF${random_code(6, "0123456789")}`;
  const password = `Kst!${random_code(7, "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789")}`;
  const account = await prisma.tradingAccount.create({
    data: {
      userId: order.userId,
      orderId: order.id,
      programId: order.programId,
      accountSizeLabel: size.label,
      accountSize: startingBalance,
      currency: size.currency,
      platform: order.platform,
      accountType: order.accountType,
      login,
      passwordEncrypted: encrypt_secret(password),
      server: server_for_platform(order.platform),
      phase: rules ? phase_for_rules(rules) : "funded",
      status: "provisioning",
      startingBalance,
      currentBalance: startingBalance,
      equity: startingBalance,
      highestBalance: startingBalance,
      rulesSnapshot: order.program.rulesJson,
    },
  });
  await prisma.tradingAccount.update({ where: { id: account.id }, data: { status: "active" } });
  await prisma.accountEvent.create({
    data: {
      accountId: account.id,
      type: "created",
      message: `Account provisioned and activated — ${order.program.name} ${size.label} on ${order.platform}.`,
    },
  });

  if (order.plusPoints > 0) {
    await prisma.plusPointLedger.create({
      data: { userId: order.userId, orderId: order.id, points: order.plusPoints, reason: `10% PlusPoints on order ${order.code}` },
    });
  }

  // Affiliate commission (first paid order = first-purchase rate, later orders = lifetime rate)
  const referral = await prisma.referral.findUnique({ where: { referredUserId: order.userId }, include: { affiliate: true } });
  if (referral && referral.affiliate.approved) {
    const prior = await prisma.commission.count({ where: { referralId: referral.id, kind: "first_purchase" } });
    const isFirst = prior === 0;
    const rateBps = isFirst ? referral.affiliate.commissionRate : referral.affiliate.lifetimeRate;
    const amount = Math.round((order.total * rateBps) / 10000);
    if (amount > 0) {
      await prisma.commission.create({
        data: {
          affiliateId: referral.affiliateId,
          referralId: referral.id,
          orderId: order.id,
          amount,
          kind: isFirst ? "first_purchase" : "lifetime",
          status: "pending",
          availableAt: new Date(now.getTime() + 7 * 86_400_000),
        },
      });
    }
    const bonus = setting_number(settings, "affiliate_pluspoints_bonus", 500);
    if (isFirst && bonus > 0) {
      await prisma.plusPointLedger.create({
        data: { userId: referral.affiliate.userId, points: bonus, reason: `Referral bonus — ${order.user.email} made a first purchase` },
      });
    }
  }

  await send_welcome_email(
    order.email,
    settings.brand_name,
    { login, password, platform: order.platform, server: server_for_platform(order.platform), program: order.program.name, size: `${size.label} (${size.currency})` },
    site_url("/dashboard"),
  );

  await prisma.auditLog.create({
    data: { actorId, action: "order.payment_confirmed", entity: "Order", entityId: order.id, metadata: JSON.stringify({ code: order.code, accountId: account.id }) },
  });

  return { ok: true, accountId: account.id };
}

export async function reject_order(orderId: string, actorId: string | null, note: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "Order not found." };
  if (order.status === "paid") return { ok: false, error: "Paid orders cannot be rejected." };
  const settings = await get_settings();
  await prisma.order.update({ where: { id: order.id }, data: { status: "rejected", adminNote: note || "Payment could not be verified." } });
  await prisma.auditLog.create({
    data: { actorId, action: "order.rejected", entity: "Order", entityId: order.id, metadata: JSON.stringify({ code: order.code, note }) },
  });
  await send_order_rejected_email(order.email, settings.brand_name, order.code, note);
  return { ok: true };
}
