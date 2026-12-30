import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { get_current_user } from "@/lib/auth";
import { get_settings, setting_number } from "@/lib/settings";

const schema = z.object({
  amountCents: z.coerce.number().int().min(100),
  walletAddress: z.string().trim().min(20).max(64),
});

export async function POST(req: NextRequest) {
  const user = await get_current_user();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const affiliate = await prisma.affiliate.findUnique({ where: { userId: user.id } });
  if (!affiliate) return NextResponse.json({ ok: false, error: "You do not have an affiliate account." }, { status: 404 });
  if (!affiliate.approved) return NextResponse.json({ ok: false, error: "Your affiliate account is still pending approval." }, { status: 403 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Enter a valid amount and USDT TRC20 wallet." }, { status: 400 });
  const { amountCents, walletAddress } = parsed.data;
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(walletAddress)) {
    return NextResponse.json({ ok: false, error: "That does not look like a TRON (TRC20) address — it starts with T and is 34 characters." }, { status: 400 });
  }

  const settings = await get_settings();
  const min_withdrawal = setting_number(settings, "affiliate_min_withdrawal_cents", 10000);
  if (amountCents < min_withdrawal) {
    return NextResponse.json(
      { ok: false, error: `The minimum affiliate withdrawal is $${(min_withdrawal / 100).toFixed(0)}.` },
      { status: 400 },
    );
  }

  const now = new Date();
  const available = await prisma.commission.findMany({
    where: { affiliateId: affiliate.id, status: { in: ["pending", "available"] }, availableAt: { lte: now } },
    orderBy: { availableAt: "asc" },
  });
  const total_available = available.reduce((s, c) => s + Math.max(0, c.amount - c.claimedCents), 0);
  if (amountCents > total_available) {
    return NextResponse.json(
      { ok: false, error: `You can withdraw up to $${(total_available / 100).toFixed(2)} right now.` },
      { status: 400 },
    );
  }

  // Claim commissions FIFO inside a transaction. A commission can be claimed partially
  // (`claimedCents`); it flips to "paid" only once fully claimed. Each claim is linked to
  // its payout so a rejection restores exactly what that payout consumed.
  const payout = await prisma.$transaction(async (tx) => {
    const created = await tx.affiliatePayout.create({
      data: { affiliateId: affiliate.id, amount: amountCents, walletAddress, status: "requested" },
    });

    let remaining = amountCents;
    for (const c of available) {
      if (remaining <= 0) break;
      const open = c.amount - c.claimedCents;
      if (open <= 0) continue;
      const take = Math.min(open, remaining);
      remaining -= take;
      const claimed = c.claimedCents + take;
      await tx.commission.update({
        where: { id: c.id },
        data: {
          claimedCents: claimed,
          status: claimed >= c.amount ? "paid" : c.status,
          payoutId: created.id,
        },
      });
    }

    await tx.affiliate.update({ where: { id: affiliate.id }, data: { walletAddress } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "affiliate.payout_requested",
        entity: "AffiliatePayout",
        entityId: created.id,
        metadata: JSON.stringify({ amountCents, walletAddress }),
      },
    });
    return created;
  });

  return NextResponse.json({ ok: true, payoutId: payout.id, requestId: payout.id });
}
