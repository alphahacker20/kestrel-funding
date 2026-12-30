import { NextRequest, NextResponse } from "next/server";
import { renew_order } from "@/lib/orders";

export async function POST(_req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const result = await renew_order(code);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, code: result.code });
}
