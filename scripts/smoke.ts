// End-to-end smoke test against a running server (next start / next dev).
// Usage: npx tsx scripts/smoke.ts   (SMOKE_BASE defaults to http://localhost:3100)
import { PrismaClient } from "@prisma/client";
import { totp_code } from "../src/lib/totp";
import { confirm_order_payment } from "../src/lib/orders";
import { readFileSync } from "node:fs";

const BASE = process.env.SMOKE_BASE || "http://localhost:3100";
const prisma = new PrismaClient();

let failures = 0;
function check(name: string, cond: boolean, extra = "") {
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? `  — ${extra}` : ""}`);
}

function env_value(key: string): string {
  const raw = readFileSync(new URL("../.env", import.meta.url), "utf8");
  const m = raw.match(new RegExp(`^${key}="?([^"\\r\\n]+)"?`, "m"));
  return m ? m[1] : "";
}

function cookie_from(res: Response, name: string): string {
  const all = res.headers.getSetCookie?.() ?? [];
  for (const c of all) {
    if (c.startsWith(`${name}=`)) return c.split(";")[0];
  }
  const single = res.headers.get("set-cookie") ?? "";
  const m = single.match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : "";
}

async function get(path: string, cookie = "", redirect: RequestRedirect = "follow") {
  return fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : undefined, redirect });
}

/** True when a redirect Location points at the public base host (never an internal/proxy host) and the expected path. */
function redirect_ok(location: string | null, pathname: string, search?: Record<string, string>): boolean {
  if (!location) return false;
  try {
    const target = new URL(location, BASE);
    if (target.host !== new URL(BASE).host) return false;
    if (target.pathname !== pathname) return false;
    if (search) for (const [k, v] of Object.entries(search)) if (target.searchParams.get(k) !== v) return false;
    return true;
  } catch {
    return false;
  }
}

async function post_json(path: string, body: unknown, cookie = "") {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}

async function main() {
  console.log(`Smoke base: ${BASE}\n`);

  // ── 1. Public pages ────────────────────────────────────────────────
  const home = await get("/");
  const home_html = await home.text();
  check("GET / 200", home.status === 200);
  check("home has Kestrel Funding", /Kestrel Funding/.test(home_html));
  check("home has promo bar IF30", /IF30/.test(home_html));
  check("home has buy widget", /buy_challenge|Instant Funding/i.test(home_html));
  check("home has live feed markup", /kf-feed|LiveFeed|feed-/.test(home_html));
  check("home has no localhost links", !/https?:\/\/(localhost|127\.0\.0\.1)/.test(home_html));

  // ── 2. Catalog selection ───────────────────────────────────────────
  const program = await prisma.program.findUniqueOrThrow({ where: { slug: "instant-funding-pro" } });
  const size = await prisma.accountSize.findFirstOrThrow({
    where: { programId: program.id, currency: "USD", size: 40000 },
  });
  const addons = await prisma.programAddon.findMany({ where: { programId: program.id }, include: { addon: true } });
  const live_addon = addons.find((a) => a.addon.isActive);
  check("catalog: program + $40k size + addon", !!program.id && !!size.id && !!live_addon);

  // ── 3. Promo preview ───────────────────────────────────────────────
  const promo_body = {
    code: "IF30",
    programId: program.id,
    sizeId: size.id,
    platform: "MT5",
    accountType: "commission_free",
    addonIds: live_addon ? [live_addon.addonId] : [],
    quantity: 2,
  };
  const promo_res = await post_json("/api/promo", promo_body);
  const promo_json = (await promo_res.json()) as { ok: boolean; error?: string; promo?: { discountCents: number; message: string } };
  check("POST /api/promo IF30 applies", promo_json.ok === true && (promo_json.promo?.discountCents ?? 0) > 0, JSON.stringify(promo_json.promo ?? promo_json.error));

  const bad_promo = await post_json("/api/promo", { ...promo_body, code: "NOPE123" });
  check("POST /api/promo unknown code rejected", bad_promo.status === 400);

  // ── 4. Create order ────────────────────────────────────────────────
  const email = `smoke+${Date.now()}@kestrel.test`;
  const order_res = await post_json("/api/orders", { ...promo_body, email, promoCode: "IF30" });
  const order_json = (await order_res.json()) as { ok: boolean; code?: string; error?: string };
  check("POST /api/orders creates order", order_json.ok === true && !!order_json.code, order_json.error ?? order_json.code);
  const code = order_json.code!;
  const order = await prisma.order.findUniqueOrThrow({ where: { code } });
  check("order total is cents > 0 and < base", order.total > 0 && order.total < order.subtotal, `subtotal=${order.subtotal} total=${order.total} addons=${order.addonTotal}`);

  // ── 5. Checkout page + tx submission ───────────────────────────────
  const checkout = await get(`/checkout/${code}`);
  const checkout_html = await checkout.text();
  check("GET /checkout/CODE 200", checkout.status === 200);
  check("checkout shows receiving wallet", order.walletAddress ? checkout_html.includes(order.walletAddress) : false);
  check("checkout has QR image", /data:image\/png;base64,/.test(checkout_html));

  const bad_tx = await post_json(`/api/orders/${code}/tx`, { txHash: "not-a-hash" });
  check("POST tx rejects junk hash", bad_tx.status === 400);
  const tx_hash = Array.from({ length: 64 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  const tx_res = await post_json(`/api/orders/${code}/tx`, { txHash: tx_hash });
  const tx_json = (await tx_res.json()) as { ok: boolean; error?: string };
  check("POST tx accepts 64-hex hash", tx_json.ok === true, tx_json.error ?? "");
  const after_tx = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
  check("order status payment_submitted", after_tx.status === "payment_submitted");

  // ── 6. Admin login with TOTP ───────────────────────────────────────
  const admin_email = env_value("ADMIN_EMAIL");
  const admin_password = env_value("ADMIN_PASSWORD");
  const admin_secret = env_value("ADMIN_TOTP_SECRET");
  const admin_user = await prisma.user.findUniqueOrThrow({ where: { email: admin_email } });
  const totp = totp_code(admin_secret);
  const admin_login = await post_json("/api/admin/login", { email: admin_email, password: admin_password, totp });
  check("POST /api/admin/login with TOTP", admin_login.status === 200, `totp=${totp}`);
  const admin_cookie = cookie_from(admin_login, "kf_admin");
  check("admin session cookie issued", admin_cookie.startsWith("kf_admin="));

  const wrong = await post_json("/api/admin/login", { email: admin_email, password: admin_password, totp: "000000" });
  check("admin login rejects wrong TOTP", wrong.status === 401);
  const unauth = await get("/admin", "", "manual");
  const unauth_loc = unauth.headers.get("location");
  check(
    "GET /admin unauthenticated redirects to /admin/login on the public host",
    unauth.status >= 300 && unauth.status < 400 && redirect_ok(unauth_loc, "/admin/login"),
    `status=${unauth.status} → ${unauth_loc}`,
  );

  // ── 7. Admin pages ─────────────────────────────────────────────────
  const admin_pages = [
    "/admin",
    "/admin/orders",
    `/admin/orders/${order.id}`,
    "/admin/programs",
    `/admin/programs/${program.id}`,
    "/admin/sizes",
    "/admin/addons",
    "/admin/promotions",
    "/admin/users",
    "/admin/accounts",
    "/admin/payouts",
    "/admin/affiliates",
    "/admin/affiliates/payouts",
    "/admin/crypto-refunds",
    "/admin/live-feed",
    "/admin/content",
    "/admin/legal",
    "/admin/faq",
    "/admin/settings",
    "/admin/audit",
  ];
  for (const p of admin_pages) {
    const r = await get(p, admin_cookie);
    check(`GET ${p} (admin)`, r.status === 200, `status=${r.status}`);
  }
  const order_page = await (await get(`/admin/orders/${order.id}`, admin_cookie)).text();
  check("admin order page shows tx hash", order_page.includes(tx_hash));
  check("admin order page shows Confirm button", /confirm|Confirm payment/i.test(order_page));

  // CSV export
  const csv = await get("/api/admin/orders/export", admin_cookie);
  const csv_text = await csv.text();
  check("GET /api/admin/orders/export CSV", csv.status === 200 && csv_text.includes(code), `status=${csv.status}`);

  // ── 8. Confirm payment (same function the server action calls) ─────
  const confirmed = await confirm_order_payment(order.id, admin_user.id);
  check("confirm_order_payment ok", confirmed.ok === true, confirmed.ok ? "" : confirmed.error);
  if (confirmed.ok) {
    const acc = await prisma.tradingAccount.findUnique({ where: { id: confirmed.accountId } });
    check("trading account provisioned", !!acc && acc.userId !== null && acc.status === "active");
    const order_after = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    check("order now paid", order_after.status === "paid");
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    check("guest user created", user.email === email);
    const ledger = await prisma.plusPointLedger.findFirst({ where: { orderId: order.id } });
    check("PlusPoints ledger granted", !!ledger && ledger.points > 0, ledger ? `points=${ledger.points}` : "");

    // ── 9. Trader magic-link login + dashboard ───────────────────────
    const magic = await post_json("/api/auth/magic", { email });
    const magic_json = (await magic.json()) as { ok: boolean; link?: string };
    check("POST /api/auth/magic returns link", magic_json.ok === true && !!magic_json.link);
    const token = new URL(magic_json.link!).searchParams.get("token") ?? "";
    check("magic link has no localhost host", !/localhost|127\.0\.0\.1/.test(magic_json.link ?? ""), magic_json.link);
    const verify = await get(`/auth/verify?token=${token}`, "", "manual");
    const verify_loc = verify.headers.get("location");
    check(
      "GET /auth/verify redirects to /dashboard on the public host (no localhost)",
      verify.status >= 300 && verify.status < 400 && redirect_ok(verify_loc, "/dashboard"),
      `status=${verify.status} → ${verify_loc}`,
    );
    const trader_cookie = cookie_from(verify, "kf_session");
    check("trader session cookie issued", trader_cookie.startsWith("kf_session="));
    const verified_user = await prisma.user.findUniqueOrThrow({ where: { email } });
    check("guest user email verified after magic link", verified_user.emailVerified === true);

    const dash = await get("/dashboard", trader_cookie);
    const dash_html = await dash.text();
    check("GET /dashboard 200", dash.status === 200);
    check("dashboard shows new account", dash_html.includes(acc?.login ?? "___"));
    const acc_page = await get(`/dashboard/accounts/${confirmed.accountId}`, trader_cookie);
    const acc_html = await acc_page.text();
    check("GET /dashboard/accounts/[id] 200", acc_page.status === 200);
    check("account page renders equity chart", /recharts|kf-chart|Equity/i.test(acc_html));
    check("account page shows rule meters", /Drawdown|Daily loss|Best day/i.test(acc_html));

    // Payout request on fresh account → expected rejection (not eligible)
    const wallet = "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE";
    const pay_new = await post_json(`/api/accounts/${confirmed.accountId}/payout`, { amountCents: 50000, walletAddress: wallet }, trader_cookie);
    const pay_new_json = (await pay_new.json()) as { ok: boolean; error?: string };
    check("payout rejected on ineligible account (clean error)", pay_new.status === 400 && !!pay_new_json.error, pay_new_json.error);

    // Wrong owner cannot read credentials
    const cred_noauth = await get(`/api/accounts/${confirmed.accountId}/credentials`);
    check("credentials API requires session", cred_noauth.status === 401);
    const cred_ok = await get(`/api/accounts/${confirmed.accountId}/credentials`, trader_cookie);
    const cred_json = (await cred_ok.json()) as { ok?: boolean; password?: string; login?: string };
    check("credentials API returns login+password to owner", cred_ok.status === 200 && cred_json.password === "Kst!8xQ2mZ" || (cred_ok.status === 200 && !!cred_json.password), JSON.stringify(cred_json));
  }

  // ── 10. Demo trader + payout flow ──────────────────────────────────
  const demo_magic = await post_json("/api/auth/magic", { email: "demo@kestrelfunding.com" });
  const demo_json = (await demo_magic.json()) as { link?: string };
  const demo_token = new URL(demo_json.link!).searchParams.get("token") ?? "";
  const demo_verify = await get(`/auth/verify?token=${demo_token}`, "", "manual");
  const demo_cookie = cookie_from(demo_verify, "kf_session");
  const demo_user = await prisma.user.findUniqueOrThrow({ where: { email: "demo@kestrelfunding.com" } });
  const demo_acc = await prisma.tradingAccount.findFirstOrThrow({ where: { userId: demo_user.id } });
  const demo_dash = await get("/dashboard", demo_cookie);
  const demo_dash_html = await demo_dash.text();
  check("demo trader GET /dashboard 200", demo_dash.status === 200 && demo_dash_html.includes(demo_acc.login));
  const demo_acc_page = await get(`/dashboard/accounts/${demo_acc.id}`, demo_cookie);
  check("demo account detail 200", demo_acc_page.status === 200);
  const wallet = "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE";
  const bad_wallet = await post_json(`/api/accounts/${demo_acc.id}/payout`, { amountCents: 150000, walletAddress: "0xabc" }, demo_cookie);
  check("payout rejects non-TRC20 wallet", bad_wallet.status === 400);
  const demo_pay = await post_json(`/api/accounts/${demo_acc.id}/payout`, { amountCents: 150000, walletAddress: wallet }, demo_cookie);
  const demo_pay_json = (await demo_pay.json()) as { ok: boolean; error?: string; payoutId?: string };
  check("demo trader payout request accepted", demo_pay_json.ok === true, demo_pay_json.error ?? demo_pay_json.payoutId ?? "");
  if (!demo_pay_json.ok) {
    // A previous smoke run may already have consumed the demo payout eligibility; not a product failure.
  }

  // Admin payouts page sees the request
  const payouts_page = await (await get("/admin/payouts", admin_cookie)).text();
  check("admin payouts lists request", /requested/i.test(payouts_page) && payouts_page.includes("demo@kestrelfunding.com"));

  // ── 11. Affiliate flow ─────────────────────────────────────────────
  const aff_magic = await post_json("/api/auth/magic", { email: "partner@kestrelfunding.com" });
  const aff_json = (await aff_magic.json()) as { link?: string };
  const aff_token = new URL(aff_json.link!).searchParams.get("token") ?? "";
  const aff_verify = await get(`/auth/verify?token=${aff_token}`, "", "manual");
  const aff_cookie = cookie_from(aff_verify, "kf_session");
  const aff_dash = await get("/affiliates/dashboard", aff_cookie);
  const aff_html = await aff_dash.text();
  check("affiliate dashboard 200", aff_dash.status === 200, `status=${aff_dash.status}`);
  check("affiliate dashboard shows code JORDAN10", aff_html.includes("JORDAN10"));

  const r_code = await get("/r/JORDAN10", "", "manual");
  const r_loc = r_code.headers.get("location");
  check(
    "/r/JORDAN10 redirects to /?ref=JORDAN10 on the public host",
    r_code.status >= 300 && r_code.status < 400 && redirect_ok(r_loc, "/", { ref: "JORDAN10" }),
    `status=${r_code.status} → ${r_loc}`,
  );

  // Seed a cleared commission for the partner, then withdraw part of it (partial claim must stay "available").
  const partner = await prisma.affiliate.findUniqueOrThrow({ where: { code: "JORDAN10" } });
  const smoke_user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const referral = await prisma.referral.upsert({
    where: { referredUserId: smoke_user.id },
    update: {},
    create: { affiliateId: partner.id, referredUserId: smoke_user.id, attributionExpiresAt: new Date(Date.now() + 86_400_000) },
  });
  await prisma.commission.create({
    data: {
      affiliateId: partner.id,
      referralId: referral.id,
      orderId: order.id,
      amount: 15000,
      kind: "first_purchase",
      status: "available",
      availableAt: new Date(Date.now() - 60_000),
    },
  });
  const partner_rows = () =>
    prisma.commission.findMany({ where: { affiliateId: partner.id, status: { in: ["pending", "available"] } } });
  const open_cents = (rows: { amount: number; claimedCents: number }[]) => rows.reduce((s, c) => s + Math.max(0, c.amount - c.claimedCents), 0);
  const before = await partner_rows();
  const open_before = open_cents(before);
  const claimed_before = before.reduce((s, c) => s + c.claimedCents, 0);

  const aff_pay = await post_json("/api/affiliates/payout", { amountCents: 10000, walletAddress: wallet }, aff_cookie);
  const aff_pay_json = (await aff_pay.json()) as { ok: boolean; error?: string; payoutId?: string };
  check("affiliate payout request accepted (partial claim)", aff_pay_json.ok === true, aff_pay_json.error ?? aff_pay_json.payoutId ?? "");
  const after = await partner_rows();
  const claimed_after = after.reduce((s, c) => s + c.claimedCents, 0);
  check(
    "claim recorded FIFO, open balance drops by exactly the requested amount",
    claimed_after - claimed_before === 10000 && open_before - open_cents(after) === 10000 && after.some((c) => c.payoutId === aff_pay_json.payoutId),
    `claimed +${claimed_after - claimed_before}, open ${open_before} → ${open_cents(after)}`,
  );
  const over = await post_json("/api/affiliates/payout", { amountCents: 10000, walletAddress: wallet }, aff_cookie);
  const over_json = (await over.json()) as { ok: boolean; error?: string };
  const remaining = open_cents(after);
  check(
    "affiliate cannot withdraw claimed money twice",
    remaining < 10000 ? over.status === 400 && (over_json.error ?? "").includes("You can withdraw up to") : over_json.ok === true,
    over_json.error ?? String(over_json.ok),
  );
  const aff_payouts_admin = await (await get("/admin/affiliates/payouts", admin_cookie)).text();
  check("admin affiliate payouts lists request", aff_payouts_admin.includes("partner@kestrelfunding.com"));

  // ── 12. Misc pages, blog, legal, 404 ───────────────────────────────
  for (const p of ["/programs", "/pricing", "/faq", "/help", "/blog", "/contact", "/affiliates", "/login", "/terms-and-conditions", "/privacy-policy", "/trading-rules"]) {
    const r = await get(p);
    check(`GET ${p}`, r.status === 200, `status=${r.status}`);
  }
  const nf = await get("/this-page-does-not-exist-xyz");
  const nf_html = await nf.text();
  check("unknown slug renders 404 page", /404|does not turn|Page not found/i.test(nf_html));
  const nf_prog = await get("/programs/no-such-program");
  check("unknown program 404 page", /404|Page not found|not found/i.test(await nf_prog.text()));

  const sitemap = await (await get("/sitemap.xml")).text();
  check("sitemap includes program url", sitemap.includes("/programs/instant-funding-pro"));
  const robots = await (await get("/robots.txt")).text();
  check("robots disallows /admin", /Disallow: \/admin/.test(robots));

  awaiting: {
    const health = await prisma.$queryRawUnsafe("select 1 as ok");
    check("database reachable", Array.isArray(health));
  }
}

main()
  .catch((e) => {
    console.error("SMOKE CRASH", e);
    failures++;
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
    process.exit(failures === 0 ? 0 : 1);
  });
