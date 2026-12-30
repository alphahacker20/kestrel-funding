import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { get_current_user } from "@/lib/auth";
import { decrypt_secret } from "@/lib/crypto";

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await get_current_user();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first." }, { status: 401 });
  const account = await prisma.tradingAccount.findUnique({ where: { id } });
  if (!account || account.userId !== user.id) {
    return NextResponse.json({ ok: false, error: "Account not found." }, { status: 404 });
  }
  try {
    const password = decrypt_secret(account.passwordEncrypted);
    return NextResponse.json({
      ok: true,
      login: account.login,
      password,
      server: account.server,
      platform: account.platform,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not decrypt credentials. Contact support." }, { status: 500 });
  }
}
