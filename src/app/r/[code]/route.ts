import { NextRequest, NextResponse } from "next/server";
import { site_url } from "@/lib/auth";

/** Referral short link: /r/CODE → /?ref=CODE (middleware stores the 7-day kf_ref cookie). */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const clean = code.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  // Anchored to NEXT_PUBLIC_SITE_URL so the redirect never points at a proxy's internal host.
  const url = `${site_url("/")}?ref=${encodeURIComponent(clean)}`;
  return NextResponse.redirect(url, 302);
}
