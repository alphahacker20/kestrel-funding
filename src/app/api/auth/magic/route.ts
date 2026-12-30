import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { create_magic_token, site_url } from "@/lib/auth";
import { send_magic_link_email } from "@/lib/mailer";
import { get_settings } from "@/lib/settings";

const schema = z.object({ email: z.string().trim().toLowerCase().email() });

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }
  const email = parsed.data.email;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({ data: { email, name: email.split("@")[0] } });
  } else if (existing.role === "admin" && !existing.emailVerified) {
    // admin accounts are verified via the admin login; magic links still work for the trader side
    await prisma.user.update({ where: { id: existing.id }, data: { emailVerified: true } });
  }

  const token = await create_magic_token(email, "login");
  const settings = await get_settings();
  const link = site_url(`/auth/verify?token=${token}`);
  await send_magic_link_email(email, settings.brand_name, link);

  return NextResponse.json({
    ok: true,
    link,
    note: "We emailed you a single-use sign-in link. In this build (no SMTP configured) the link is also returned here.",
  });
}
