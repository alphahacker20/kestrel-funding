// HTTP-only smoke test for the hosted Netlify deployment (no direct DB access).
// Usage: npx tsx scripts/_smoke-netlify.ts   (BASE defaults to https://kestrel-funding.netlify.app)
import { totp_code } from "../src/lib/totp";

const BASE = (process.env.SMOKE_BASE || "https://kestrel-funding.netlify.app").replace(/\/$/, "");
const WALLET = "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE";
let failures = 0;

function check(name: string, cond: boolean, extra = "") {
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? `  — ${extra}` : ""}`);
}

function cookie_from(res: Response, name: string): string {
  const all = res.headers.getSetCookie?.() ?? [];
  for (const c of all) if (c.startsWith(`${name}=`)) return c.split(";")[0];
  const single = res.headers.get("set-cookie") ?? "";
  const m = single.match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : "";
}

async function get(path: string, cookie = "", redirect: RequestRedirect = "follow") {
  return fetch(`${BASE}${path}`, { headers: cookie ? { cookie } : undefined, redirect });
}
async function post_json(path: string, body: unknown, cookie = "") {
  return fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}
function redirect_ok(location: string | null, pathname: string, search?: Record<string, string>): boolean {
  if (!location) return false;
  try {
    const t = new URL(location, BASE);
    if (t.host !== new URL(BASE).host || t.pathname !== pathname) return false;
    if (search) for (const [k, v] of Object.entries(search)) if (t.searchParams.get(k) !== v) return false;
    return true;
  } catch {
    return false;
  }
}
async function magic_login(email: string): Promise<{ cookie: string; link: string; location: string | null; status: number }> {
  const r = await post_json("/api/auth/magic", { email });
  const j = (await r.json()) as { ok: boolean; link?: string; error?: string };
  if (!j.link) return { cookie: "", link: "", location: null, status: 0 };
  const token = new URL(j.link).searchParams.get("token") ?? "";
  const v = await get(`/auth/verify?token=${token}`, "", "manual");
  return { cookie: cookie_from(v, "kf_session"), link: j.link, location: v.headers.get("location"), status: v.status };
}

async function main() {
  console.log(`Netlify smoke base: ${BASE}\n`);

  // 1. public pages
  const home = await get("/");
  const home_html = await home.text();
  check("GET / 200", home.status === 200, `status=${home.status} len=${home_html.length}`);
  check("home has Kestrel Funding + IF30 + buy widget", /Kestrel Funding/.test(home_html) && /IF30/.test(home_html) && /buy_challenge/.test(home_html));
  check("home has no localhost links", !/https?:\/\/(localhost|127\.0\.0\.1)/.test(home_html));
  check("home seeded content (live feed/programs)", /Instant Funding PRO/.test(home_html) && /IF Micro/.test(home_html));
  for (const p of ["/programs", "/programs/instant-funding-pro", "/pricing", "/faq", "/help", "/blog", "/contact", "/affiliates", "/login", "/admin/login", "/terms-and-conditions"]) {
    const r = await get(p);
    check(`GET ${p}`, r.status === 200, `status=${r.status}`);
  }

  // 2. catalog for order test
  const progs_html = await (await get("/programs")).text();
  check("programs list has Instant Funding PRO link", progs_html.includes("/programs/instant-funding-pro"));
  const prog_html = await (await get("/programs/instant-funding-pro")).text();
  // The RSC flight payload embeds the widget catalog with escaped quotes — unescape before matching.
  const unescaped = prog_html.replace(/\\"/g, '"');
  const programId =
    unescaped.match(/"programs":\[\{"id":"([a-z0-9]+)","slug":"instant-funding-pro"/)?.[1] ??
    unescaped.match(/"programId":"([a-z0-9]+)"/)?.[1];
  // RSC doubles the dollar sign ("$$40k"); sizes carry a numeric `size` in dollars.
  const sizeId = unescaped.match(/\{"id":"(c[a-z0-9]+)","label":"\$\$40k","size":40000/)?.[1];
  check("catalog ids found in program page", !!programId && !!sizeId, `program=${programId} size=${sizeId}`);
  if (!programId || !sizeId) return;

  const sel = { programId, sizeId, platform: "MT5", accountType: "commission_free", addonIds: [] as string[], quantity: 1 };

  // 3. promo
  const promo = await post_json("/api/promo", { ...sel, code: "IF30" });
  const pj = (await promo.json()) as { ok: boolean; promo?: { discountCents: number }; error?: string };
  check("POST /api/promo IF30 applies", promo.status === 200 && pj.ok && (pj.promo?.discountCents ?? 0) > 0, pj.error ?? `discount=${pj.promo?.discountCents}`);
  const badpromo = await post_json("/api/promo", { ...sel, code: "NOPE123" });
  check("POST /api/promo unknown code → 400", badpromo.status === 400);

  // 4. order + checkout + tx
  const email = `nf-smoke-${Date.now()}@kestrel.test`;
  const ores = await post_json("/api/orders", { ...sel, email, promoCode: "IF30" });
  const oj = (await ores.json()) as { ok: boolean; code?: string; error?: string };
  check("POST /api/orders creates order", ores.status === 200 && oj.ok && !!oj.code, oj.error ?? oj.code);
  const code = oj.code!;
  const checkout = await get(`/checkout/${code}`);
  const chtml = await checkout.text();
  check("GET /checkout/CODE 200 with QR + TRC20 wallet", checkout.status === 200 && /data:image\/png;base64,/.test(chtml) && /TK9rF3v/.test(chtml) && /TRC20/.test(chtml), `status=${checkout.status}`);
  const badtx = await post_json(`/api/orders/${code}/tx`, { txHash: "xyz" });
  check("POST tx rejects junk hash", badtx.status === 400);
  const txhash = Array.from({ length: 64 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
  const txr = await post_json(`/api/orders/${code}/tx`, { txHash: txhash });
  check("POST tx accepts 64-hex", txr.status === 200, `status=${txr.status}`);
  const chtml2 = await (await get(`/checkout/${code}`)).text();
  check("checkout now shows payment under review", /review|submitted|verif/i.test(chtml2));

  // 5. admin login (TOTP) + admin pages
  const totp = totp_code("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP");
  const al = await post_json("/api/admin/login", { email: "admin@kestrelfunding.com", password: "KestrelAdmin!2026", totp });
  check("POST /api/admin/login with TOTP", al.status === 200, `status=${al.status} totp=${totp}`);
  const admin_cookie = cookie_from(al, "kf_admin");
  const wrong = await post_json("/api/admin/login", { email: "admin@kestrelfunding.com", password: "KestrelAdmin!2026", totp: "000000" });
  check("admin login rejects wrong TOTP", wrong.status === 401);
  const unauth = await get("/admin", "", "manual");
  check("GET /admin unauth → 307 /admin/login on public host", unauth.status === 307 && redirect_ok(unauth.headers.get("location"), "/admin/login"), `${unauth.status} → ${unauth.headers.get("location")}`);
  for (const p of ["/admin", "/admin/orders", "/admin/programs", "/admin/sizes", "/admin/addons", "/admin/promotions", "/admin/users", "/admin/accounts", "/admin/payouts", "/admin/affiliates", "/admin/affiliates/payouts", "/admin/crypto-refunds", "/admin/live-feed", "/admin/content", "/admin/legal", "/admin/faq", "/admin/settings", "/admin/audit"]) {
    const r = await get(p, admin_cookie);
    check(`GET ${p} (admin)`, r.status === 200, `status=${r.status}`);
  }

  // find our order's admin detail page
  const orders_html = await (await get("/admin/orders", admin_cookie)).text();
  const order_ids = [...new Set([...orders_html.matchAll(/href="\/admin\/orders\/([a-z0-9]+)"/g)].map((m) => m[1]))].slice(0, 8);
  let order_id = "";
  for (const id of order_ids) {
    const h = await (await get(`/admin/orders/${id}`, admin_cookie)).text();
    if (h.includes(code)) {
      order_id = id;
      break;
    }
  }
  check("admin order detail found for new order", !!order_id, order_id);
  if (order_id) {
    const od = await (await get(`/admin/orders/${order_id}`, admin_cookie)).text();
    check("admin order page shows tx hash + Confirm form", od.includes(txhash) && od.includes("Confirm payment</h2>"));
    const idx = od.indexOf("Confirm payment</h2>");
    const block = od.slice(idx, od.indexOf("</form>", idx));
    const action = block.match(/name="(\$ACTION_ID_[0-9a-f]+)"/)?.[1] ?? null;
    if (action) {
      const fd = new FormData();
      fd.set(action, "");
      fd.set("orderId", order_id);
      const cpost = await fetch(`${BASE}/admin/orders/${order_id}`, { method: "POST", headers: { cookie: admin_cookie }, body: fd, redirect: "manual" });
      check("POST confirm server action (no-JS form) → 200", cpost.status === 200, `status=${cpost.status}`);
      const od2 = await (await get(`/admin/orders/${order_id}`, admin_cookie)).text();
      check("order now paid (admin page)", /badge-success[^>]*>\s*paid|>\s*paid\s*</i.test(od2) && !od2.includes("Confirm payment</h2>"), "");
    } else check("confirm action id present", false);
  }
  const csv = await get("/api/admin/orders/export", admin_cookie);
  check("CSV export 200 + contains order", csv.status === 200 && (await csv.text()).includes(code));

  // 6. trader magic link (guest from checkout)
  const magic = await magic_login(email);
  check("magic link uses public host", magic.link.startsWith(`${BASE}/auth/verify?token=`), magic.link.slice(0, 70));
  check("GET /auth/verify → 307 /dashboard on public host", magic.status === 307 && redirect_ok(magic.location, "/dashboard"), `${magic.status} → ${magic.location}`);
  check("trader session cookie issued", magic.cookie.startsWith("kf_session="));
  if (magic.cookie) {
    const dash = await get("/dashboard", magic.cookie);
    const dhtml = await dash.text();
    check("GET /dashboard 200 with provisioned account", dash.status === 200 && /Instant Funding PRO/.test(dhtml), `status=${dash.status}`);
    const acc = dhtml.match(/href="\/dashboard\/accounts\/([a-z0-9]+)"/);
    check("dashboard links to account detail", !!acc);
    if (acc) {
      const ad = await get(`/dashboard/accounts/${acc[1]}`, magic.cookie);
      const ahtml = await ad.text();
      check("GET /dashboard/accounts/[id] 200 with rule meters + credentials", ad.status === 200 && /Drawdown|Daily loss/i.test(ahtml) && /credential/i.test(ahtml), `status=${ad.status}`);
      const cred = await get(`/api/accounts/${acc[1]}/credentials`, magic.cookie);
      const cj = (await cred.json()) as { ok?: boolean; login?: string; password?: string };
      check("credentials API returns login + password", cred.status === 200 && !!cj.login && !!cj.password, `${cj.login}`);
      const cred_no = await get(`/api/accounts/${acc[1]}/credentials`);
      check("credentials API requires session", cred_no.status === 401);
      const pay_new = await post_json(`/api/accounts/${acc[1]}/payout`, { amountCents: 50000, walletAddress: WALLET }, magic.cookie);
      const pnew = (await pay_new.json()) as { ok: boolean; error?: string };
      check("payout on ineligible account → clean 400", pay_new.status === 400 && !!pnew.error, pnew.error);
    }
  }

  // 7. demo trader payout request
  const demo = await magic_login("demo@kestrelfunding.com");
  check("demo trader magic link login", demo.cookie.startsWith("kf_session="));
  if (demo.cookie) {
    const dd = await (await get("/dashboard", demo.cookie)).text();
    const demo_acc = dd.match(/href="\/dashboard\/accounts\/([a-z0-9]+)"/);
    check("demo dashboard shows $80k account", !!demo_acc && dd.includes("KF804217"));
    if (demo_acc) {
      const badw = await post_json(`/api/accounts/${demo_acc[1]}/payout`, { amountCents: 150000, walletAddress: "0xabc" }, demo.cookie);
      check("payout rejects non-TRC20 wallet", badw.status === 400);
      const dp = await post_json(`/api/accounts/${demo_acc[1]}/payout`, { amountCents: 150000, walletAddress: WALLET }, demo.cookie);
      const dpj = (await dp.json()) as { ok: boolean; error?: string; payoutId?: string };
      check("demo trader payout request accepted", dpj.ok === true, dpj.error ?? dpj.payoutId ?? "");
      const payouts_html = await (await get("/admin/payouts", admin_cookie)).text();
      check("admin payouts lists demo request", payouts_html.includes("demo@kestrelfunding.com"));
    }
  }

  // 8. affiliate
  const aff = await magic_login("partner@kestrelfunding.com");
  check("affiliate magic link login redirects to affiliate dashboard", aff.status === 307 && redirect_ok(aff.location, "/affiliates/dashboard"), `${aff.status} → ${aff.location}`);
  const adh = await get("/affiliates/dashboard", aff.cookie);
  const adh_html = await adh.text();
  check("affiliate dashboard 200 with JORDAN10", adh.status === 200 && adh_html.includes("JORDAN10"), `status=${adh.status}`);
  const rcode = await get("/r/JORDAN10", "", "manual");
  check("/r/JORDAN10 → 302 public host /?ref=JORDAN10", rcode.status === 302 && redirect_ok(rcode.headers.get("location"), "/", { ref: "JORDAN10" }), `${rcode.status} → ${rcode.headers.get("location")}`);
  const aff_pay = await post_json("/api/affiliates/payout", { amountCents: 10000, walletAddress: WALLET }, aff.cookie);
  const apj = (await aff_pay.json()) as { ok: boolean; error?: string };
  check("affiliate payout with $0 available → clean 400", aff_pay.status === 400 && /withdraw up to \$0\.00/i.test(apj.error ?? ""), apj.error);

  // 9. misc
  const nf = await get("/this-page-does-not-exist-xyz");
  check("unknown slug renders 404", /404|does not turn|Page not found/i.test(await nf.text()));
  const sm = await (await get("/sitemap.xml")).text();
  check("sitemap references netlify host", sm.includes(`${BASE}/programs/instant-funding-pro`));
  const rb = await (await get("/robots.txt")).text();
  check("robots disallows /admin", /Disallow: \/admin/.test(rb));
}

main()
  .catch((e) => {
    console.error("NETLIFY SMOKE CRASH", e);
    failures++;
  })
  .finally(() => {
    console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
    process.exit(failures === 0 ? 0 : 1);
  });
