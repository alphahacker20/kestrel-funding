import { NextResponse } from "next/server";
import { clear_trader_session, site_url } from "@/lib/auth";

export async function POST(_req: Request) {
  await clear_trader_session();
  return NextResponse.redirect(site_url("/"), 303);
}
