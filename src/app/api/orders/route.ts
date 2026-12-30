import { NextRequest, NextResponse } from "next/server";
import { create_order } from "@/lib/orders";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid request body." }, { status: 400 });
  try {
    const result = await create_order(body);
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true, code: result.code });
  } catch (err) {
    console.error("[orders] create failed", err);
    return NextResponse.json({ ok: false, error: "Could not create the order. Try again." }, { status: 500 });
  }
}
