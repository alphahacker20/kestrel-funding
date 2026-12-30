# Kestrel Funding

Production-ready prop-trading firm website: instant funded accounts and evaluations, a live
pricing widget, **USDT TRC20-only** checkout with manual on-chain confirmation, a trader
dashboard, an affiliate portal, and a full 2FA-protected admin console.

- **Stack:** Next.js 15 (App Router, TypeScript) · Prisma 6 + PostgreSQL · Zod 4 · handcrafted CSS (no Tailwind) · Recharts · `qrcode`
- **Brand:** Kestrel Funding (legal entity *Kestrel Funding Ltd*, company no. 14892031, England & Wales)
- **Product names** (Instant Funding PRO / Lite / Clarity, One-Phase, Two-Phase, IF Micro, Pass Now Pay Later, …) are kept as product aliases on the storefront.

---

## Quick start

Requires Node 20+ (built and tested on Node 26) and npm.

```bash
npm install              # also runs prisma generate
# create .env from .env.example and set DATABASE_URL to a PostgreSQL database
npm run db:push          # create tables
npm run db:seed          # settings, programs, sizes, promos, content, users
npm run dev              # http://localhost:3000
```

This repository targets **PostgreSQL** so the same code runs on Netlify (see "Deploy on Netlify" below) and on
any Node host. `npm run db:reset` wipes the configured database and re-seeds it — only point it at a throwaway DB.

Production build:

```bash
npm run build            # prisma generate && next build --turbopack
npm start                # serves the production build on :3000
```

### Seeded logins

| Role | Email | How to sign in |
| --- | --- | --- |
| Admin | `admin@kestrelfunding.com` | Password `KestrelAdmin!2026` **+ TOTP** on `/admin/login` |
| Demo trader | `demo@kestrelfunding.com` | Magic link on `/login` (has an active Instant Funding PRO $80k account, 8% profit) |
| Demo affiliate | `partner@kestrelfunding.com` | Magic link on `/login` (approved, code `JORDAN10`) |

**Admin TOTP:** the seeded secret is `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`.

```bash
npm run admin:totp       # prints the current 6-digit code + otpauth:// URL for an authenticator app
```

There is no SMTP provider configured, so emails (magic links, welcome credentials, payout updates)
are logged to the server console and kept in memory (`recent_mail()`). Magic-link URLs are also
returned in the `/api/auth/magic` response so the login screen can show the link directly in this build.
To go live, implement `deliver()` in `src/lib/mailer.ts`; call sites do not change.

---

## Environment (`.env`)

| Variable | Purpose | Default / seeded value |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (Netlify Database, Neon, Supabase, RDS, …) | set per environment |
| `AUTH_SECRET` | HMAC key for session cookies (`kf_session`, `kf_admin`) | seeded dev value — **change in production** |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL used in metadata, sitemap, emails and affiliate links | `https://kestrelfunding.com` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Credentials created by the seed | see above |
| `ADMIN_TOTP_SECRET` | Base32 TOTP secret for the seeded admin | see above |

No link in the app points at `localhost` or `127.0.0.1`; internal links are relative and external
links use `NEXT_PUBLIC_SITE_URL`.

---

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Next dev server (Turbopack) |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Vitest — 35 rules-engine tests (`src/lib/rules/*.test.ts`) |
| `npm run db:push` | Sync Prisma schema without reseeding |
| `npm run db:seed` | Seed only |
| `npm run db:reset` | `prisma db push --force-reset` + seed (wipes the database) |
| `npm run admin:totp` | Current admin TOTP code + otpauth URL |
| `npm run smoke` | End-to-end HTTP smoke test against a running server. Start the server on `:3100` (`npx next start -p 3100`) or set `SMOKE_BASE`. Run on a freshly seeded DB (it creates test orders/users). |

---

## What is in the build

### Public site (`src/app/(site)/`)

- **Home** in the spec'd order: disclaimer bar → promo bars (IF30, IF35, seasonal from settings) →
  sticky nav → hero → trust stats → "Pass now. Pay later." 3-step + rules panels / sizes / platforms /
  account types / ZAR → `#buy_challenge` widget → 17 programs → platforms → account types → size ladder →
  add-ons → "About Instant Funding Lite" → live users feed → FAQ accordion → affiliate CTA → footer
  (legal links, help links, demo disclaimer, risk warning, Telegram, copyright).
- `/programs`, `/programs/[slug]` — 17 programs with rules, sizes, pricing and add-ons.
- `/pricing`, `/faq`, `/help`, `/help/[category]`, `/blog`, `/blog/[slug]`, `/contact`.
- `/affiliates` (landing + application) and `/affiliates/dashboard` (links, clicks, referrals,
  commissions, withdrawal requests, payout history).
- `/[slug]` renders `ContentPage` rows of type `legal` / `page` (terms, privacy, refund policy,
  risk disclosure, trader agreement, trading rules, …) with the legal sidebar.
- `/login` — magic-link sign-in for traders and affiliates. Guest checkout creates the user and
  emails a magic link.
- SEO: metadata per page, canonicals, `sitemap.ts`, `robots.ts` (admin, dashboard, checkout, API
  disallowed), `opengraph-image.tsx` (1200×630), `not-found.tsx`, `error.tsx`.

### Pricing widget (`src/components/BuyChallenge.tsx`)

- Account currency USD / ZAR (Two-Phase ZAR priced in ZAR, converted to USD at `zar_per_usd`, MT5 only).
- Program, size, platform (MT5 / Match-Trader / cTrader), account type (Commission Free / RAW Spreads),
  add-ons eligible for that program, quantity 1–10, promo code (validated server-side via `/api/promo`).
- **All money is integer cents.** Base price × quantity → quantity discount ladder
  `35,38,40,42,44,45,46,47,48,50 %` for qty 1–10 → promo applied to the post-quantity base (not add-ons) →
  add-ons × quantity → total. PlusPoints = 10 % of the order total (credit, not a cash discount).
- The client never sends totals; `/api/orders` re-prices the whole selection server-side.

### Checkout — USDT TRC20 only (`src/app/checkout/[code]/`)

No cards, no Stripe/PayPal, no other gateways. Flow:

1. `POST /api/orders` creates an unpaid order, locks the receiving wallet, amount due, and a 30-minute
   expiry (`order_expiry_minutes`), and logs a magic link for guests.
2. `/checkout/[code]` shows exact USDT amount, TRC20 wallet, QR code (`qrcode`), countdown timer,
   copy buttons and a 4-step guide.
3. Trader pastes the 64-hex transaction hash → `POST /api/orders/[code]/tx` → order becomes
   `payment_submitted` (hash uniqueness enforced). Expired orders can be renewed
   (`POST /api/orders/[code]/renew`) which issues a fresh order code and window.
4. Admin verifies on-chain (Tronscan link) and confirms in `/admin/orders/[id]`:
   `confirm_order_payment()` sets `paid`, provisions the `TradingAccount` (login `KF######`,
   random password encrypted with AES-256-GCM, server per platform, rule snapshot, active status),
   writes the account event, credits the PlusPoints ledger, creates the affiliate commission
   (first-purchase rate, then lifetime rate) and sends the welcome email.
5. Rejecting requires a note, emails the trader, and records an audit entry.

### Trader dashboard (`/dashboard`)

Session cookie `kf_session` (HMAC-signed, 30 days). Stat cards, account cards with live rule meters,
orders, payout history and activity feed. `/dashboard/accounts/[id]` shows rule meters, an equity
chart (Recharts), the full rules snapshot, event history, a credentials reveal
(`GET /api/accounts/[id]/credentials`, owner only, decrypts server-side) and the payout request form.

`POST /api/accounts/[id]/payout`: evaluation accounts that met target auto-advance (phase 1 → phase 2,
or → funded); funded accounts need `payoutEligible`, an amount ≥ `minimum_profit_for_payout` (by size /
rules) and ≤ profit × split tier, and a TRC20 wallet (`^T[1-9A-HJ-NP-Za-km-z]{33}$`). Requests appear in
the admin payout queue.

### Rules engine (`src/lib/rules/`)

Every program's rules JSON is parsed and evaluated by a single pure module (unit-tested, 35 tests):
profit target, max total / daily loss, drawdown type, consistency, minimum trading days, news, weekends,
lot limits, plus the required fields `risk_per_trade_idea_pct`, `max_lot_per_asset_class`,
`best_day_limit_pct`, `minimum_profit_for_payout`, `account_cap_usd`, `payout_mode`,
`activation_window_days` — and profit-split tiers (e.g. Instant Funding Lite 80 % → 90 % add-on).
Rule meters on the dashboard and the admin account view are driven by the same evaluator.

### Affiliate portal

Attribution: `/r/[CODE]` → `/?ref=CODE` sets a 7-day `kf_ref` cookie; `?utm_*` are stored in `kf_utm`
for 30 days. When the visitor signs in / verifies a magic link, a `Referral` is created and clicks are
counted. Commissions: first-purchase rate (default 20 %) and lifetime rate (default 10 %) per paid order,
clearing after 7 days. Withdrawals start at `affiliate_min_withdrawal_cents` (default $100); claims are
FIFO with partial claims tracked on each `Commission` (`claimedCents`, `payoutId`) so an admin rejection
releases exactly what that request consumed.

### Admin console (`/admin`, 2FA)

`kf_admin` cookie (12 h) separate from the trader cookie, so "sign in as trader" (impersonation,
`POST /api/admin/impersonate`) only swaps `kf_session`. Login: email + scrypt password + TOTP
(in-house RFC 6238 in `src/lib/totp.ts`). Middleware adds a fast cookie-presence redirect; every
layout/page/action still verifies the signed session server-side.

Sections: Dashboard · Orders (confirm / reject, CSV export at `/api/admin/orders/export`) · Programs
(rules JSON, add-on eligibility) · Account sizes · Add-ons · Promotions (percent / fixed / free add-on,
exclusions, applies-to programs, usage caps) · Users (roles) · Trading accounts (equity events, status
overrides, password rotation, credentials view) · Payouts (trader + affiliate) · Affiliates · Crypto
refunds · Live feed (seeds, weights, rotation, settings, preview) · Content & blog · Legal pages ·
FAQ · Settings · Audit log. All mutations are server actions in
`src/app/admin/(panel)/actions.ts` (admin check + Zod/guard parsing + `revalidatePath` + audit entry).

### Live users feed

`LiveFeed` renders seeded social-proof entries weighted by `weight`, rotating within
`rotationMinSeconds–rotationMaxSeconds`. Variants: `float` (hero card, bottom-left), `inline` (ticker),
`sidebar`. Managed in `/admin/live-feed` (add / show / hide / delete, global enable switch, rotation
window, sidebar count).

---

## Project map

```
prisma/
  schema.prisma          User, Program, AccountSize, Addon, ProgramAddon, Promotion, Order,
                         TradingAccount, AccountEvent, Payout, PlusPointLedger, Affiliate, Referral,
                         Commission, AffiliatePayout, ContentPage, FaqItem, CryptoRefund,
                         LiveFeedSeed, LiveFeedSetting, AuditLog, SiteSetting, MagicToken
  seed.ts                Settings, 17 programs, ~85 sizes, 6 add-ons, 10 promos, 16 FAQ,
                         legal pages, 3 blog posts, 96 feed seeds, admin/demo trader/demo affiliate
src/
  middleware.ts          ref + UTM cookies, fast guard for /admin, /dashboard, /affiliates/dashboard
  app/
    (site)/              public pages + affiliate dashboard
    checkout/[code]/     USDT checkout
    dashboard/           trader dashboard + account detail
    admin/               login + (panel)/* console
    api/                 orders, promo, tx, renew, auth, accounts, affiliates, admin, track, contact
    auth/verify/         magic-link exchange
    r/[code]/            affiliate short link
    sitemap.ts, robots.ts, opengraph-image.tsx, not-found.tsx, error.tsx
  components/            SiteHeader, TopBars, SiteFooter, LiveFeed, BuyChallenge, CheckoutActions,
                         EquityChart, PayoutForm, AffiliatePayoutForm, MagicLinkForm, CredentialsReveal,
                         AdminLoginForm, CopyButton, RichText, Icons, Logo, TrackView, …
  lib/
    rules/               pure rules engine + types + vitest suites
    pricing.ts           cents math, quote, quantity ladder, ZAR conversion
    orders.ts            server-side re-pricing, order lifecycle, confirm/reject, provisioning
    promo.ts             promo lookup/validation
    trading.ts           account evaluation (drawdown, best day, payout eligibility)
    auth.ts crypto.ts totp.ts   HMAC sessions, scrypt, AES-256-GCM, TOTP, password/token helpers
    mailer.ts            console/in-memory email stub
    format.ts settings.ts catalog.ts catalog-types.ts display.ts analytics.ts db.ts
scripts/
  totp.ts                prints current admin code
  smoke.ts               end-to-end HTTP smoke test (npm run smoke)
```

---

## Rules for future edits

- **Money is integer cents** everywhere in the database and in payloads; format only at render time
  (`format.ts`). Dates are UTC. Mutations validate with Zod.
- Server components by default; client components only where interactivity is needed
  (`"use client"`).
- Never trust client-side totals; `price_selection()` re-derives everything from IDs and quantities.
- Design tokens live in `src/app/globals.css` (`--bg-base #050A12`, `--bg-elevated #0A1220`,
  `--bg-card #0D1728`, lime `#D4FF00`, blue `#4DA3FF`, text `#FFFFFF / #B4BCC9 / #7A8595`,
  borders `rgba(255,255,255,0.08)` and lime `rgba(212,255,0,0.35)`, danger `#FF4D5E`,
  success `#7CFF7C`, warning `#FFB020`). Do not introduce purple.

---

## Going live — checklist

1. `AUTH_SECRET`: set a long random secret; sign out of all sessions by rotating it.
2. Admin: change `ADMIN_PASSWORD` before the first seed, or rotate it and re-enroll `totpSecret`
   with a real authenticator app (`otpauth_url()` in `src/lib/totp.ts` builds the URL).
3. `NEXT_PUBLIC_SITE_URL`: set to the live domain (used in sitemap, canonical tags, emails,
   affiliate links).
4. Admin → Settings: set the receiving **USDT TRC20 wallet**, refund wallet, promo bar text,
   affiliate rates, ZAR rate and order expiry. Existing unpaid orders keep the wallet they were
   created with.
5. Email: implement `deliver()` in `src/lib/mailer.ts` (or point `send_mail` at your provider).
6. Database: PostgreSQL (Netlify Database, Neon, Supabase, RDS, …). Set `DATABASE_URL` per environment
   and run `npx prisma db push` once against every new database.
7. Put the app behind HTTPS and back up `prisma/dev.db` (or your Postgres instance) regularly —
   orders, accounts and the audit log live there.
8. Run `npm test`, `npm run build`, then `npm run smoke` against a staging deployment seeded with
   throwaway data.

## Deploy on Netlify

1. Push this repository to GitHub (`.env` is gitignored).
2. Netlify → **Add new site → Import an existing project** → pick the repo. `netlify.toml` sets the
   build command (`npm run build`), publish directory (`.next`) and Node 22; Netlify's Next.js runtime
   is added automatically.
3. Database: **Data & Storage → Database → Create database** (Netlify Database, managed Postgres) and copy
   the connection string — or use any Postgres you already have.
4. Environment variables (Site configuration → Environment variables):
   `DATABASE_URL`, `AUTH_SECRET` (long random string), `NEXT_PUBLIC_SITE_URL=https://<your-site>.netlify.app`
   (or your custom domain), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_TOTP_SECRET`.
5. Create the schema and seed once against the hosted database (from your machine):
   `DATABASE_URL="postgresql://…" ADMIN_PASSWORD="…" npx prisma db push && npx tsx prisma/seed.ts`
6. Deploy — pushes to the linked branch build automatically, or use **Trigger deploy**. The Prisma client is
   generated with the `rhel-openssl-3.0.x` engine for the Netlify Functions runtime.

## Smoke test notes

`npm run smoke` expects a server already running (default `http://localhost:3100`). It covers:
public pages, promo validation, order creation and server-side re-pricing, checkout rendering
(QR + wallet), tx-hash validation, admin login (TOTP accepted, wrong code rejected, unauthenticated
`/admin` redirected), every admin page, CSV export, payment confirmation → account provisioning +
PlusPoints + welcome mail, magic-link sign-in, dashboard and account detail, credentials API
(auth-gated), payout rejection on an ineligible account, demo trader payout request, admin payout
visibility, affiliate dashboard, `/r/CODE`, partial affiliate commission claims and double-withdraw
protection, 404 handling, sitemap and robots. Because it creates real records, run `npm run db:reset`
afterwards if you want the pristine seed back.
