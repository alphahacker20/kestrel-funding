import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { get_current_user } from "@/lib/auth";
import { evaluate_trading_account } from "@/lib/trading";

const schema = z.object({
  amountCents: z.coerce.number().int().min(100).max(100_000_000_00),
  walletAddress: z.string().trim().min(20).max(64),
});

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await get_current_user();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });

  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account || account.userId !== user.id) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }
  if (account.status !== "active") {
    return NextResponse.json({ ok: false, error: `Payouts are not available while the account is ${account.status}.` }, { status: 400 });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid amount and USDT TRC20 wallet address." }, { status: 400 });
  }
  const { amountCents, walletAddress } = parsed.data;
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(walletAddress)) {
    return NextResponse.json({ ok: false, error: "That does not look like a TRON (TRC20) address — it starts with T and is 34 characters." }, { status: 400 });
  }

  const ev = evaluate_trading_account(account);
  if (!ev) return NextResponse.json({ ok: false, error: "Account rules are unavailable." }, { status: 400 });
  const { evaluation, rules } = ev;

  // Evaluation accounts must pass first — hand over to the pass flow if target is met.
  if (account.phase !== "funded") {
    if (evaluation.passed) {
      await prisma.tradingAccount.update({
        where: { id: account.id },
        data: { status: "passed", phase: rules.family === "two_phase" && account.phase === "phase1" ? "phase2" : "funded" },
      });
      await prisma.accountEvent.create({
        data: {
          accountId: account.id,
          type: "pass",
          message:
            rules.family === "two_phase" && account.phase === "phase1"
              ? "Phase 1 target reached — account moved to Phase 2."
              : "Evaluation target reached — account passed and moved to funded.",
        },
      });
      return NextResponse.json({ ok: true, passed: true, message: "Target reached — your account has been advanced. Check your dashboard for the next phase." });
    }
    return NextResponse.json({ ok: false, error: `Payouts unlock on funded accounts. ${evaluation.payoutReason}` }, { status: 400 });
  }

  if (!evaluation.payoutEligible) {
    return NextResponse.json({ ok: false, error: evaluation.payoutReason || "This account is not payout eligible yet." }, { status: 400 });
  }
  if (evaluation.minPayoutCents != null && amountCents < evaluation.minPayoutCents) {
    return NextResponse.json(
      { ok: false, error: `The minimum payout on this account is $${(evaluation.minPayoutCents / 100).toLocaleString("en-US")}.` },
      { status: 400 },
    );
  }
  const profit = Math.max(0, account.currentBalance - account.startingBalance);
  const split_pct = rules.profitSplitTiers?.[0]?.splitPct ?? rules.profitSplitPct;
  const max_payout = Math.floor((profit * split_pct) / 100);
  if (max_payout <= 0) {
    return NextResponse.json({ ok: false, error: "There is no profit available to withdraw yet." }, { status: 400 });
  }
  if (amountCents > max_payout) {
    return NextResponse.json(
      { ok: false, error: `The maximum you can request is $${(max_payout / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} (${split_pct}% of your profit).` },
      { status: 400 },
    );
  }

  const payout = await prisma.payout.create({
    data: {
      accountId: account.id,
      userId: user.id,
      amount: amountCents,
      walletAddress,
      status: "requested",
    },
  });
  await prisma.accountEvent.create({
    data: {
      accountId: account.id,
      type: "payout",
      message: `Payout request ${payout.id.slice(-6).toUpperCase()} submitted for $${(amountCents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} — awaiting approval.`,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "payout.requested", entity: "Payout", entityId: payout.id, metadata: JSON.stringify({ accountId: account.id, amountCents }) },
  });
  return NextResponse.json({ ok: true, payoutId: payout.id });
}
