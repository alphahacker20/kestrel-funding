"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { require_admin } from "@/lib/auth";
import { confirm_order_payment, reject_order } from "@/lib/orders";
import { get_settings, set_settings } from "@/lib/settings";
import { parse_rules } from "@/lib/catalog";
import { encrypt_secret, random_code } from "@/lib/crypto";

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}
function num(fd: FormData, key: string, fallback = 0): number {
  const n = Number(str(fd, key));
  return Number.isFinite(n) ? n : fallback;
}
function bool(fd: FormData, key: string): boolean {
  const v = str(fd, key);
  return v === "on" || v === "true" || v === "1";
}
function dollars_to_cents(fd: FormData, key: string): number {
  const n = Number(str(fd, key));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
function slugify(v: string): string {
  return v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

// ── Orders ────────────────────────────────────────────────────────────────
export async function confirm_order_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "orderId");
  if (id) await confirm_order_payment(id, admin.id);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
}

export async function reject_order_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "orderId");
  const note = str(fd, "note");
  if (id) await reject_order(id, admin.id, note);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
}

export async function create_refund_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const orderId = str(fd, "orderId");
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return;
  const settings = await get_settings();
  const amount_usd = dollars_to_cents(fd, "amountUsd") || order.total;
  await prisma.cryptoRefund.create({
    data: {
      orderId: order.id,
      userId: order.userId,
      amountUsd: amount_usd,
      amountUsdt: amount_usd,
      walletAddress: str(fd, "walletAddress") || settings.refund_wallet_address,
      txHash: str(fd, "txHash") || null,
      status: "pending",
      notes: str(fd, "notes") || null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "refund.created", entity: "Order", entityId: order.id, metadata: JSON.stringify({ amount_usd }) },
  });
  revalidatePath("/admin/crypto-refunds");
  revalidatePath(`/admin/orders/${order.id}`);
}

export async function update_refund_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "refundId");
  const status = str(fd, "status");
  if (!id || !["pending", "sent", "rejected"].includes(status)) return;
  await prisma.cryptoRefund.update({
    where: { id },
    data: {
      status,
      txHash: str(fd, "txHash") || null,
      notes: str(fd, "notes") || null,
      processedById: admin.id,
      processedAt: new Date(),
    },
  });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: `refund.${status}`, entity: "CryptoRefund", entityId: id } });
  revalidatePath("/admin/crypto-refunds");
}

// ── Programs & sizes ──────────────────────────────────────────────────────
export async function update_program_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "programId");
  const rules_raw = str(fd, "rulesJson");
  let rules_value: string | null = null;
  try {
    const parsed = JSON.parse(rules_raw);
    rules_value = JSON.stringify(parsed);
  } catch {
    rules_value = null;
  }
  const program = await prisma.program.findUnique({ where: { id } });
  if (!program) return;
  await prisma.program.update({
    where: { id },
    data: {
      name: str(fd, "name") || program.name,
      alias: str(fd, "alias") || null,
      description: str(fd, "description") || program.description,
      isActive: bool(fd, "isActive"),
      sortOrder: Math.round(num(fd, "sortOrder", program.sortOrder)),
      ...(rules_value ? { rulesJson: rules_value } : {}),
    },
  });

  // Add-on eligibility checkboxes: inputs named "addonIds" with addon id values
  const selected = fd.getAll("addonIds").map(String);
  const current = await prisma.programAddon.findMany({ where: { programId: id } });
  const current_ids = new Set(current.map((c) => c.addonId));
  const selected_set = new Set(selected);
  const to_remove = current.filter((c) => !selected_set.has(c.addonId));
  const to_add = selected.filter((sid) => !current_ids.has(sid));
  for (const r of to_remove) await prisma.programAddon.delete({ where: { id: r.id } });
  for (const a of to_add) {
    const addon = await prisma.addon.findUnique({ where: { id: a } });
    if (addon) await prisma.programAddon.create({ data: { programId: id, addonId: a } });
  }
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "program.updated", entity: "Program", entityId: id } });
  revalidatePath(`/admin/programs/${id}`);
  revalidatePath("/admin/programs");
}

export async function add_size_action(fd: FormData): Promise<void> {
  await require_admin();
  const programId = str(fd, "programId");
  const size = Math.round(num(fd, "size", 0));
  if (!programId || size <= 0) return;
  const currency = str(fd, "currency") || "USD";
  const label = str(fd, "label") || (currency === "ZAR" ? `R${size.toLocaleString("en-US")}` : `$${(size / 1000).toFixed(size % 1000 === 0 ? 0 : 1)}k`);
  const activation = dollars_to_cents(fd, "activationPrice");
  await prisma.accountSize.create({
    data: {
      programId,
      label,
      size,
      currency,
      price: dollars_to_cents(fd, "price"),
      activationPrice: activation > 0 ? activation : null,
      isActive: true,
      sortOrder: Math.round(num(fd, "sortOrder", 99)),
    },
  });
  revalidatePath(`/admin/programs/${programId}`);
  revalidatePath("/admin/sizes");
}

export async function update_size_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "sizeId");
  if (!id) return;
  const activation = dollars_to_cents(fd, "activationPrice");
  await prisma.accountSize.update({
    where: { id },
    data: {
      label: str(fd, "label"),
      price: dollars_to_cents(fd, "price"),
      activationPrice: activation > 0 ? activation : null,
      isActive: bool(fd, "isActive"),
      sortOrder: Math.round(num(fd, "sortOrder", 0)),
    },
  });
  revalidatePath("/admin/sizes");
  revalidatePath("/admin/programs");
}

export async function delete_size_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "sizeId");
  if (!id) return;
  const used = await prisma.order.count({ where: { accountSizeId: id } });
  if (used > 0) {
    await prisma.accountSize.update({ where: { id }, data: { isActive: false } });
  } else {
    await prisma.accountSize.delete({ where: { id } });
  }
  revalidatePath("/admin/sizes");
}

// ── Add-ons ───────────────────────────────────────────────────────────────
export async function save_addon_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "addonId");
  const data = {
    name: str(fd, "name"),
    description: str(fd, "description"),
    price: dollars_to_cents(fd, "price"),
    isActive: bool(fd, "isActive"),
    sortOrder: Math.round(num(fd, "sortOrder", 0)),
  };
  if (!data.name) return;
  if (id) await prisma.addon.update({ where: { id }, data });
  else await prisma.addon.create({ data });
  revalidatePath("/admin/addons");
}

export async function delete_addon_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "addonId");
  if (!id) return;
  await prisma.addon.update({ where: { id }, data: { isActive: false } });
  revalidatePath("/admin/addons");
}

// ── Promotions ────────────────────────────────────────────────────────────
export async function save_promotion_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "promoId");
  const code = str(fd, "code").toUpperCase().replace(/\s+/g, "");
  if (!code) return;
  const type = str(fd, "type");
  const value = type === "percent" ? Math.round(num(fd, "value", 0)) : type === "fixed" ? dollars_to_cents(fd, "value") : 0;
  const slugs_applies = str(fd, "appliesToSlugs")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const slugs_excluded = str(fd, "excludedSlugs")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const programs = await prisma.program.findMany({ select: { id: true, slug: true } });
  const id_by_slug = new Map(programs.map((p) => [p.slug, p.id]));
  const applies = slugs_applies.map((s) => id_by_slug.get(s)).filter((v): v is string => Boolean(v));
  const excluded = slugs_excluded.map((s) => id_by_slug.get(s)).filter((v): v is string => Boolean(v));
  const max_uses_raw = str(fd, "maxUses");
  const starts = str(fd, "startsAt");
  const ends = str(fd, "endsAt");
  const data = {
    code,
    type,
    value,
    addonId: str(fd, "addonId") || null,
    appliesToProgramIds: applies.length > 0 ? JSON.stringify(applies) : null,
    excludedProgramIds: excluded.length > 0 ? JSON.stringify(excluded) : null,
    minSpend: dollars_to_cents(fd, "minSpend"),
    maxUses: max_uses_raw ? Math.round(Number(max_uses_raw)) : null,
    perUserLimit: Math.max(1, Math.round(num(fd, "perUserLimit", 1))),
    startsAt: starts ? new Date(starts) : null,
    endsAt: ends ? new Date(ends) : null,
    active: bool(fd, "active"),
    label: str(fd, "label") || null,
    sortOrder: Math.round(num(fd, "sortOrder", 0)),
  };
  if (id) await prisma.promotion.update({ where: { id }, data });
  else await prisma.promotion.create({ data });
  revalidatePath("/admin/promotions");
}

export async function toggle_promotion_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "promoId");
  const p = await prisma.promotion.findUnique({ where: { id } });
  if (!p) return;
  await prisma.promotion.update({ where: { id }, data: { active: !p.active } });
  revalidatePath("/admin/promotions");
}

export async function delete_promotion_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "promoId");
  if (!id) return;
  await prisma.promotion.delete({ where: { id } });
  revalidatePath("/admin/promotions");
}

// ── Users ─────────────────────────────────────────────────────────────────
export async function set_user_role_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const userId = str(fd, "userId");
  const role = str(fd, "role");
  if (!["trader", "admin"].includes(role) || userId === admin.id) return;
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "user.role_changed", entity: "User", entityId: userId, metadata: JSON.stringify({ role }) } });
  revalidatePath("/admin/users");
}

// ── Trading accounts ──────────────────────────────────────────────────────
export async function update_account_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "accountId");
  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account) return;
  const balance = dollars_to_cents(fd, "currentBalance");
  const equity = dollars_to_cents(fd, "equity");
  const highest = dollars_to_cents(fd, "highestBalance");
  const status = str(fd, "status") || account.status;
  const phase = str(fd, "phase") || account.phase;
  const tradingDays = Math.max(0, Math.round(num(fd, "tradingDays", account.tradingDays)));
  await prisma.tradingAccount.update({
    where: { id },
    data: {
      currentBalance: balance,
      equity,
      highestBalance: highest,
      closedPnl: balance - account.startingBalance,
      status,
      phase,
      tradingDays,
      breachReason: status === "breached" ? str(fd, "breachReason") || account.breachReason : null,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "account.updated", entity: "TradingAccount", entityId: id, metadata: JSON.stringify({ balance, equity, highest, status, phase, tradingDays }) },
  });
  revalidatePath(`/admin/accounts/${id}`);
  revalidatePath("/admin/accounts");
}

export async function add_equity_event_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "accountId");
  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account) return;
  const equity = dollars_to_cents(fd, "equity");
  const balance = dollars_to_cents(fd, "balance") || equity;
  if (equity <= 0) return;
  await prisma.tradingAccount.update({
    where: { id },
    data: {
      equity,
      currentBalance: balance,
      highestBalance: Math.max(account.highestBalance, equity),
      closedPnl: balance - account.startingBalance,
      tradingDays: account.tradingDays + 1,
      firstTradeAt: account.firstTradeAt ?? new Date(),
    },
  });
  await prisma.accountEvent.create({
    data: {
      accountId: id,
      type: "equity",
      message: `Equity snapshot $${(equity / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} (manual desk entry)`,
      metadata: JSON.stringify({ day: account.tradingDays + 1, equity, balance, pnl: balance - account.startingBalance }),
    },
  });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "account.equity_entry", entity: "TradingAccount", entityId: id, metadata: JSON.stringify({ equity, balance }) } });
  revalidatePath(`/admin/accounts/${id}`);
}

export async function account_status_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "accountId");
  const action = str(fd, "action");
  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account) return;
  const rules = parse_rules(account.rulesSnapshot);

  if (action === "breach") {
    const reason = str(fd, "reason") || "Manual breach override by risk desk.";
    await prisma.tradingAccount.update({ where: { id }, data: { status: "breached", breachReason: reason } });
    await prisma.accountEvent.create({ data: { accountId: id, type: "breach", message: `Account breached: ${reason}` } });
  } else if (action === "pass") {
    const next_phase = rules?.family === "two_phase" && account.phase === "phase1" ? "phase2" : "funded";
    await prisma.tradingAccount.update({ where: { id }, data: { status: "passed", phase: next_phase } });
    await prisma.accountEvent.create({ data: { accountId: id, type: "pass", message: `Evaluation marked passed by desk — moved to ${next_phase}.` } });
  } else if (action === "activate") {
    await prisma.tradingAccount.update({ where: { id }, data: { status: "active", breachReason: null } });
    await prisma.accountEvent.create({ data: { accountId: id, type: "note", message: "Account reactivated by desk." } });
  } else if (action === "reset") {
    const phase = rules?.family === "instant" || rules?.family === "pnpl" ? "funded" : "phase1";
    await prisma.tradingAccount.update({
      where: { id },
      data: {
        status: "active",
        phase: rules?.family === "pnpl" ? "challenge" : phase,
        currentBalance: account.startingBalance,
        equity: account.startingBalance,
        highestBalance: account.startingBalance,
        closedPnl: 0,
        tradingDays: 0,
        bestDayProfit: 0,
        breachReason: null,
        firstTradeAt: null,
        lastPayoutAt: null,
      },
    });
    await prisma.accountEvent.create({ data: { accountId: id, type: "note", message: "Account reset to starting balance by desk." } });
  }
  await prisma.auditLog.create({ data: { actorId: admin.id, action: `account.${action}`, entity: "TradingAccount", entityId: id } });
  revalidatePath(`/admin/accounts/${id}`);
  revalidatePath("/admin/accounts");
}

export async function regenerate_password_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "accountId");
  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account) return;
  const plain = `${random_code(3)}!${random_code(2)}a${random_code(4)}`;
  await prisma.tradingAccount.update({ where: { id }, data: { passwordEncrypted: encrypt_secret(plain) } });
  await prisma.accountEvent.create({ data: { accountId: id, type: "note", message: "Trading password was rotated by the desk." } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "account.password_rotated", entity: "TradingAccount", entityId: id } });
  revalidatePath(`/admin/accounts/${id}`);
}

// ── Payouts ───────────────────────────────────────────────────────────────
export async function update_payout_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "payoutId");
  const status = str(fd, "status");
  if (!id || !["requested", "approved", "rejected", "paid"].includes(status)) return;
  const payout = await prisma.payout.findUnique({ where: { id }, include: { account: true } });
  if (!payout) return;
  const tx_hash = str(fd, "txHash") || payout.txHash;
  await prisma.payout.update({
    where: { id },
    data: {
      status,
      txHash: tx_hash,
      notes: str(fd, "notes") || payout.notes,
      processedAt: status === "requested" ? null : new Date(),
    },
  });
  if (status === "paid" && payout.status !== "paid") {
    await prisma.tradingAccount.update({
      where: { id: payout.accountId },
      data: {
        lastPayoutAt: new Date(),
        currentBalance: Math.max(0, payout.account.currentBalance - payout.amount),
        equity: Math.max(0, payout.account.equity - payout.amount),
      },
    });
    await prisma.accountEvent.create({
      data: {
        accountId: payout.accountId,
        type: "payout",
        message: `Payout of $${(payout.amount / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} marked paid (USDT TRC20).`,
      },
    });
  } else if (status === "rejected" && payout.status !== "rejected") {
    await prisma.accountEvent.create({
      data: { accountId: payout.accountId, type: "note", message: `Payout request of $${(payout.amount / 100).toLocaleString("en-US")} rejected — see support message.` },
    });
  }
  await prisma.auditLog.create({ data: { actorId: admin.id, action: `payout.${status}`, entity: "Payout", entityId: id } });
  revalidatePath("/admin/payouts");
}

// ── Affiliates ────────────────────────────────────────────────────────────
export async function update_affiliate_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "affiliateId");
  const affiliate = await prisma.affiliate.findUnique({ where: { id } });
  if (!affiliate) return;
  await prisma.affiliate.update({
    where: { id },
    data: {
      approved: bool(fd, "approved"),
      tier: Math.max(1, Math.round(num(fd, "tier", affiliate.tier))),
      commissionRate: Math.max(0, Math.round(num(fd, "commissionRatePct", affiliate.commissionRate / 100) * 100)),
      lifetimeRate: Math.max(0, Math.round(num(fd, "lifetimeRatePct", affiliate.lifetimeRate / 100) * 100)),
    },
  });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "affiliate.updated", entity: "Affiliate", entityId: id } });
  revalidatePath("/admin/affiliates");
}

export async function update_affiliate_payout_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "payoutId");
  const status = str(fd, "status");
  if (!id || !["requested", "paid", "rejected"].includes(status)) return;
  const payout = await prisma.affiliatePayout.findUnique({ where: { id } });
  if (!payout) return;
  await prisma.$transaction(async (tx) => {
    await tx.affiliatePayout.update({
      where: { id },
      data: {
        status,
        txHash: str(fd, "txHash") || payout.txHash,
        notes: str(fd, "notes") || payout.notes,
        processedAt: new Date(),
      },
    });
    if (status === "rejected" && payout.status !== "rejected") {
      // Release exactly the commissions this payout claimed (including partial claims) back to available.
      await tx.commission.updateMany({
        where: { payoutId: payout.id },
        data: { claimedCents: 0, payoutId: null, status: "available" },
      });
    }
    await tx.auditLog.create({ data: { actorId: admin.id, action: `affiliate_payout.${status}`, entity: "AffiliatePayout", entityId: id } });
  });
  revalidatePath("/admin/affiliates/payouts");
  revalidatePath("/admin/affiliates");
  revalidatePath("/affiliates/dashboard");
}

// ── Live feed ─────────────────────────────────────────────────────────────
export async function add_seed_action(fd: FormData): Promise<void> {
  await require_admin();
  const programId = str(fd, "programId");
  if (!programId) return;
  const initials = str(fd, "firstName");
  const last = str(fd, "lastInitial").toUpperCase().slice(0, 1) || "A";
  const amount = dollars_to_cents(fd, "payoutAmountUsd");
  if (!initials || !str(fd, "country")) return;
  await prisma.liveFeedSeed.create({
    data: {
      firstName: initials,
      lastInitial: last,
      country: str(fd, "country"),
      countryCode: str(fd, "countryCode").toUpperCase().slice(0, 2),
      programId,
      accountSizeId: str(fd, "accountSizeId") || null,
      eventType: str(fd, "eventType") || "purchase",
      payoutAmountUsd: amount > 0 ? amount : null,
      isActive: true,
      weight: Math.max(1, Math.round(num(fd, "weight", 1))),
    },
  });
  revalidatePath("/admin/live-feed");
}

export async function toggle_seed_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "seedId");
  const seed = await prisma.liveFeedSeed.findUnique({ where: { id } });
  if (!seed) return;
  await prisma.liveFeedSeed.update({ where: { id }, data: { isActive: !seed.isActive } });
  revalidatePath("/admin/live-feed");
}

export async function delete_seed_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "seedId");
  if (!id) return;
  await prisma.liveFeedSeed.delete({ where: { id } });
  revalidatePath("/admin/live-feed");
}

export async function update_feed_settings_action(fd: FormData): Promise<void> {
  await require_admin();
  const enabled = bool(fd, "enabled");
  const min = Math.max(2, Math.round(num(fd, "rotationMinSeconds", 3)));
  const max = Math.max(min + 1, Math.round(num(fd, "rotationMaxSeconds", 8)));
  const visible = Math.max(1, Math.round(num(fd, "maxVisibleEntries", 1)));
  await prisma.liveFeedSetting.upsert({
    where: { id: 1 },
    create: { id: 1, enabled, rotationMinSeconds: min, rotationMaxSeconds: max, maxVisibleEntries: visible },
    update: { enabled, rotationMinSeconds: min, rotationMaxSeconds: max, maxVisibleEntries: visible },
  });
  revalidatePath("/admin/live-feed");
  revalidatePath("/");
}

// ── Content & legal ───────────────────────────────────────────────────────
export async function save_content_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "contentId");
  const title = str(fd, "title");
  if (!title) return;
  const slug = slugify(str(fd, "slug") || title);
  const data = {
    slug,
    title,
    body: String(fd.get("body") ?? ""),
    type: str(fd, "type") || "legal",
    published: bool(fd, "published"),
    sortOrder: Math.round(num(fd, "sortOrder", 0)),
  };
  try {
    if (id) await prisma.contentPage.update({ where: { id }, data });
    else await prisma.contentPage.create({ data });
    await prisma.auditLog.create({ data: { actorId: admin.id, action: id ? "content.updated" : "content.created", entity: "ContentPage", entityId: id || slug } });
  } catch {
    /* slug collision — leave unchanged */
  }
  revalidatePath("/admin/content");
  revalidatePath("/admin/legal");
  revalidatePath(`/${slug}`);
}

export async function delete_content_action(fd: FormData): Promise<void> {
  await require_admin();
  const id = str(fd, "contentId");
  if (!id) return;
  await prisma.contentPage.delete({ where: { id } });
  revalidatePath("/admin/content");
  revalidatePath("/admin/legal");
}

// ── FAQ ───────────────────────────────────────────────────────────────────
export async function save_faq_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "faqId");
  const question = str(fd, "question");
  const answer = str(fd, "answer");
  if (!question || !answer) return;
  const data = {
    category: str(fd, "category") || "general",
    question,
    answer,
    sortOrder: Math.round(num(fd, "sortOrder", 0)),
    published: bool(fd, "published"),
  };
  if (id) await prisma.faqItem.update({ where: { id }, data });
  else await prisma.faqItem.create({ data });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: id ? "faq.updated" : "faq.created", entity: "FaqItem", entityId: id || question.slice(0, 40) } });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
}

export async function delete_faq_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const id = str(fd, "faqId");
  if (!id) return;
  await prisma.faqItem.delete({ where: { id } });
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "faq.deleted", entity: "FaqItem", entityId: id } });
  revalidatePath("/admin/faq");
  revalidatePath("/faq");
  revalidatePath("/");
}

// ── Settings ──────────────────────────────────────────────────────────────
export async function save_settings_action(fd: FormData): Promise<void> {
  const admin = await require_admin();
  const entries: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    if (key.startsWith("s_")) entries[key.slice(2)] = String(value);
  }
  // unchecked checkboxes: hidden input with value "0" precedes them; the checkbox "1" later overrides
  if (Object.keys(entries).length === 0) return;
  await set_settings(entries);
  await prisma.auditLog.create({ data: { actorId: admin.id, action: "settings.updated", entity: "SiteSetting", metadata: JSON.stringify(Object.keys(entries)) } });
  revalidatePath("/", "layout");
}
