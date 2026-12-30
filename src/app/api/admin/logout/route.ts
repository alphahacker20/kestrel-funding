import { NextResponse } from "next/server";
import { clear_admin_session, site_url } from "@/lib/auth";

export async function POST(_req: Request) {
  await clear_admin_session();
  return NextResponse.redirect(site_url("/admin/login"), 303);
}
