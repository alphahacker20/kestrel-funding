import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verify_password } from "@/lib/crypto";
import { verify_totp } from "@/lib/totp";
import { create_admin_session } from "@/lib/auth";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
  totp: z.string().trim().min(6).max(8),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Enter your email, password and 6-digit authenticator code." }, { status: 400 });
  }
  const { email, password, totp } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || user.role !== "admin" || !user.passwordHash || !user.totpSecret) {
    return NextResponse.json({ ok: false, error: "Invalid credentials." }, { status: 401 });
  }
  if (!verify_password(password, user.passwordHash)) {
    await prisma.auditLog.create({ data: { action: "admin.login_failed", entity: "User", entityId: user.id, metadata: JSON.stringify({ reason: "password", email }) } });
    return NextResponse.json({ ok: false, error: "Invalid credentials." }, { status: 401 });
  }
  if (!verify_totp(user.totpSecret, totp)) {
    await prisma.auditLog.create({ data: { action: "admin.login_failed", entity: "User", entityId: user.id, metadata: JSON.stringify({ reason: "totp", email }) } });
    return NextResponse.json({ ok: false, error: "That authenticator code is not valid. Codes rotate every 30 seconds." }, { status: 401 });
  }
  await create_admin_session(user);
  await prisma.auditLog.create({ data: { actorId: user.id, action: "admin.login", entity: "User", entityId: user.id } });
  return NextResponse.json({ ok: true });
}
