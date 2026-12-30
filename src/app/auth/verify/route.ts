import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { create_trader_session, site_url } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  // Absolute redirects are anchored to NEXT_PUBLIC_SITE_URL, never to the proxy's internal host.
  const fail = (reason: string) => NextResponse.redirect(site_url(`/login?error=${reason}`));

  if (!token) return fail("missing");
  const record = await prisma.magicToken.findUnique({ where: { token } });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) return fail("expired");

  const user = await prisma.user.findUnique({ where: { email: record.email } });
  if (!user) return fail("expired");

  await prisma.magicToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  if (!user.emailVerified) {
    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  }

  // Affiliate attribution: kf_ref cookie lives 7 days from first click
  const ref = req.cookies.get("kf_ref")?.value;
  if (ref) {
    const affiliate = await prisma.affiliate.findUnique({ where: { code: ref.toUpperCase() } });
    if (affiliate && affiliate.approved && affiliate.userId !== user.id) {
      const existing = await prisma.referral.findUnique({ where: { referredUserId: user.id } });
      if (!existing) {
        await prisma.referral.create({
          data: {
            affiliateId: affiliate.id,
            referredUserId: user.id,
            attributionExpiresAt: new Date(Date.now() + 7 * 86_400_000),
          },
        });
        await prisma.affiliate.update({ where: { id: affiliate.id }, data: { clicks: { increment: 1 } } });
      }
    }
  }

  await create_trader_session(user);

  const affiliate = await prisma.affiliate.findUnique({ where: { userId: user.id } });
  const dest = affiliate ? "/affiliates/dashboard" : "/dashboard";
  const res = NextResponse.redirect(site_url(dest));
  return res;
}
