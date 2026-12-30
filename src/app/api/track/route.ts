import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

const ALLOWED = new Set([
  "view_pricing",
  "select_program",
  "apply_promo",
  "begin_checkout",
  "order_created",
  "tx_submitted",
  "payment_confirmed",
  "dashboard_view",
  "payout_request",
  "live_feed_view",
]);

export async function POST(req: NextRequest) {
  try {
    const raw = await req.text();
    const body = JSON.parse(raw) as { event?: unknown; props?: unknown; path?: unknown };
    if (typeof body.event !== "string" || !ALLOWED.has(body.event)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    await prisma.auditLog.create({
      data: {
        action: `event:${body.event}`,
        entity: "analytics",
        entityId: typeof body.path === "string" ? body.path.slice(0, 120) : null,
        metadata: JSON.stringify(body.props ?? {}).slice(0, 2000),
      },
    });
  } catch {
    /* analytics is best-effort — never surface errors */
  }
  return NextResponse.json({ ok: true });
}
