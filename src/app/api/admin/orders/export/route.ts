import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { require_admin_api } from "@/lib/auth";

function csv_cell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: NextRequest) {
  const admin = await require_admin_api();
  if (!admin) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });

  const status = req.nextUrl.searchParams.get("status") ?? "";
  const orders = await prisma.order.findMany({
    where: status ? { status } : undefined,
    orderBy: { createdAt: "desc" },
    include: { program: { select: { name: true } }, accountSize: { select: { label: true, currency: true } } },
    take: 5000,
  });

  const header = [
    "code",
    "created_at_utc",
    "email",
    "program",
    "account_size",
    "currency",
    "quantity",
    "platform",
    "account_type",
    "promo_code",
    "subtotal_usd",
    "quantity_discount_usd",
    "promo_discount_usd",
    "addons_usd",
    "total_usd",
    "plus_points_usd",
    "status",
    "tx_hash",
    "paid_at_utc",
    "expires_at_utc",
    "wallet",
  ];
  const lines = [header.join(",")];
  for (const o of orders) {
    lines.push(
      [
        o.code,
        o.createdAt.toISOString(),
        o.email,
        o.program.name,
        o.accountSize?.label ?? "",
        o.accountSize?.currency ?? "USD",
        o.quantity,
        o.platform,
        o.accountType,
        o.promoCode ?? "",
        (o.subtotal / 100).toFixed(2),
        (o.quantityDiscount / 100).toFixed(2),
        (o.promoDiscount / 100).toFixed(2),
        (o.addonTotal / 100).toFixed(2),
        (o.total / 100).toFixed(2),
        (o.plusPoints / 100).toFixed(2),
        o.status,
        o.txHash ?? "",
        o.paidAt?.toISOString() ?? "",
        o.expiresAt.toISOString(),
        o.walletAddress,
      ]
        .map(csv_cell)
        .join(","),
    );
  }
  return new NextResponse(lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="kestrel-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
