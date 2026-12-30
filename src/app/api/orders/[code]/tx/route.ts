import { NextRequest, NextResponse } from "next/server";
import { submit_order_tx } from "@/lib/orders";

export async function POST(req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const body = (await req.json().catch(() => null)) as { txHash?: unknown } | null;
  if (!body || typeof body.txHash !== "string") {
    return NextResponse.json({ ok: false, error: "Paste your TRON transaction hash." }, { status: 400 });
  }
  const result = await submit_order_tx(code, body.txHash);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
