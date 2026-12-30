import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { create_trader_session, require_admin_api, site_url } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const admin = await require_admin_api();
  if (!admin) return NextResponse.redirect(site_url("/admin/login"), 303);
  const form = await req.formData().catch(() => null);
  const userId = form ? String(form.get("userId") ?? "") : "";
  const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
  if (!user) return NextResponse.redirect(site_url("/admin/users?error=notfound"), 303);
  await create_trader_session(user);
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "admin.impersonate", entity: "User", entityId: user.id, metadata: JSON.stringify({ email: user.email }) },
  });
  return NextResponse.redirect(site_url("/dashboard"), 303);
}
