import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

/**
 * One-time hosted-database bootstrap.
 * Seeds the database (settings, programs, sizes, add-ons, promos, content, live feed, demo users)
 * when the `SETUP_KEY` environment variable is configured and the caller sends it in `x-setup-key`.
 * Without SETUP_KEY the route is a 404. Remove SETUP_KEY after seeding.
 */
export async function POST(req: NextRequest) {
  const expected = process.env.SETUP_KEY ?? "";
  const given = req.headers.get("x-setup-key") ?? "";
  const ok_key =
    expected.length > 0 &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok_key) return NextResponse.json({ ok: false, error: "Not found." }, { status: 404 });

  // On Netlify the full-access database URL is injected as NETLIFY_DB_URL; the seed module and the
  // Prisma client read DATABASE_URL, so point it there before importing the seed.
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || "";
  if (!url) {
    const candidates = Object.keys(process.env).filter((k) => /DB|DATABASE|POSTGRES|NEON/i.test(k));
    return NextResponse.json({ ok: false, error: "No database URL in the runtime environment.", candidates }, { status: 500 });
  }
  process.env.DATABASE_URL = url;

  try {
    const seed = await import("../../../../../prisma/seed");
    await seed.main();
    return NextResponse.json({ ok: true, seeded: true, url_user: (() => { try { return new URL(url).username; } catch { return "?"; } })() });
  } catch (err) {
    const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    return NextResponse.json({ ok: false, error: message.slice(0, 1800) }, { status: 500 });
  }
}
