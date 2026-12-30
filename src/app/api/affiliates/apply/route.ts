import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { get_current_user } from "@/lib/auth";
import { random_code } from "@/lib/crypto";
import { get_settings, setting_number } from "@/lib/settings";

const schema = z.object({
  channel: z.string().trim().min(2).max(200),
  audience: z.string().trim().min(1).max(120),
});

async function unique_affiliate_code(name_hint: string): Promise<string> {
  const base = name_hint.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8) || "KESTREL";
  for (let i = 0; i < 10; i++) {
    const code = `${base}${random_code(3, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789")}`;
    const exists = await prisma.affiliate.findUnique({ where: { code } });
    if (!exists) return code;
  }
  return `KF${random_code(6, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789")}`;
}

export async function POST(req: NextRequest) {
  const user = await get_current_user();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first to apply." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Tell us where you promote and your approximate audience size." }, { status: 400 });
  }

  const existing = await prisma.affiliate.findUnique({ where: { userId: user.id } });
  if (existing) {
    return NextResponse.json({ ok: false, error: "You already have an affiliate account.", code: existing.code });
  }

  const settings = await get_settings();
  const code = await unique_affiliate_code(user.name ?? user.email.split("@")[0]);
  const affiliate = await prisma.affiliate.create({
    data: {
      userId: user.id,
      code,
      tier: 1,
      commissionRate: setting_number(settings, "affiliate_first_rate_bps", 2000),
      lifetimeRate: setting_number(settings, "affiliate_lifetime_rate_bps", 1000),
      approved: false,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "affiliate.applied",
      entity: "Affiliate",
      entityId: affiliate.id,
      metadata: JSON.stringify(parsed.data),
    },
  });
  return NextResponse.json({ ok: true, code: affiliate.code });
}
