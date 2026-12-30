import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { get_settings } from "@/lib/settings";
import { get_catalog, get_live_feed_data, parse_rules } from "@/lib/catalog";
import { BuyChallenge } from "@/components/BuyChallenge";
import { LiveFeed } from "@/components/LiveFeed";
import { StarRating } from "@/components/RichText";
import {
  IconArrowRight,
  IconBolt,
  IconCheck,
  IconClock,
  IconShield,
  IconSparkle,
  IconTarget,
  IconTrend,
} from "@/components/Icons";
import { daily_label, dd_label, from_price, split_label, target_label, type_badge } from "@/lib/display";
import { format_money } from "@/lib/format";
import type { ProgramRules } from "@/lib/rules/types";

export const metadata: Metadata = {
  title: "Trade up to $4,000,000 with no evaluation",
  description:
    "Instant funded accounts and simple challenges. No profit targets on instant programs, no consistency rules, USDT TRC20 payouts. Keep up to 95% of your profits.",
  alternates: { canonical: "/" },
};

export const dynamic = "force-dynamic";

const SIZE_LADDER = [625, 1250, 2000, 2500, 5000, 10000, 20000, 25000, 40000, 50000, 80000, 100000, 120000, 200000, 300000];
const PNPL_SIZES = ["$5,000", "$10,000", "$25,000", "$50,000", "$100,000", "$200,000"];

export default async function HomePage() {
  const [settings, catalog, feed, faqs, programs, addons] = await Promise.all([
    get_settings(),
    get_catalog(),
    get_live_feed_data(),
    prisma.faqItem.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, take: 8 }),
    prisma.program.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { sizes: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
    }),
    prisma.addon.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);

  const brand = settings.brand_name;
  const lite = programs.find((p) => p.slug === "instant-funding-lite");
  const lite_rules = lite ? parse_rules(lite.rulesJson) : null;

  const faq_jsonld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <>
      {/* ── 4. HERO ─────────────────────────────────────────────────── */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="pill">
              <IconSparkle size={13} /> THE NO-EVALUATION PROP FIRM
            </span>
            <h1>
              Trade up to <span className="lime">$4,000,000</span> with no evaluation.
            </h1>
            <p className="hero-sub">
              {brand} gives you instant funded accounts and simple challenges. No profit targets on instant programs, no
              consistency rules, and a payout schedule you can read in one line. Keep up to 95% of your profits — simulated,
              transparent, and paid in crypto.
            </p>
            <div className="hero-ctas">
              <a href="/#buy_challenge" className="btn btn-lime btn-lg">
                Buy Challenge <IconArrowRight size={17} />
              </a>
              <a href="/#how-it-works" className="btn btn-ghost btn-lg">
                How It Works
              </a>
            </div>
            <div className="hero-note">
              <span>
                <IconBolt size={15} /> Instant funding from $44
              </span>
              <span>
                <IconShield size={15} /> Up to 90–95% split
              </span>
              <span>
                <IconCheck size={15} /> USDT TRC20 payouts
              </span>
            </div>
          </div>

          <div className="hero-card" aria-hidden="true">
            <div className="hero-card-head">
              <div>
                <div className="hero-card-title">Instant Funding PRO</div>
                <div className="tiny muted">Simulated account · $80,000 · MT5</div>
              </div>
              <span className="badge badge-lime">Funded</span>
            </div>
            <div className="hero-metric">
              <span className="k">Account size</span>
              <span className="v">$80,000.00</span>
            </div>
            <div className="hero-metric">
              <span className="k">Profit split</span>
              <span className="v lime">80% → 90%</span>
            </div>
            <div className="hero-metric">
              <span className="k">Smart Drawdown</span>
              <span className="v">10% → 5%</span>
            </div>
            <div className="hero-metric">
              <span className="k">First payout</span>
              <span className="v">14 days</span>
            </div>
            <div className="hero-metric">
              <span className="k">Payout cycle</span>
              <span className="v">Every 7 days</span>
            </div>
            <div className="hero-spark">
              {[34, 42, 39, 48, 55, 51, 62, 68, 64, 74, 81, 88, 84, 93].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} />
              ))}
            </div>
            <div className="hero-card-foot">
              <span>Equity curve · simulated</span>
              <span className="lime mono">+8.0%</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. TRUST STATS ──────────────────────────────────────────── */}
      <section aria-label="Trust statistics">
        <div className="trust-row">
          <div className="trust-item">
            <div className="trust-num">
              4.5 <StarRating value={4.5} size={16} />
            </div>
            <div className="trust-label">User Score</div>
          </div>
          <div className="trust-item">
            <div className="trust-num">Est. 2021</div>
            <div className="trust-label">in the UK</div>
          </div>
          <div className="trust-item">
            <div className="trust-num">85,000+</div>
            <div className="trust-label">traders</div>
          </div>
          <div className="trust-item">
            <div className="trust-num">180+</div>
            <div className="trust-label">countries supported</div>
          </div>
          <div className="trust-item">
            <div className="trust-num">8</div>
            <div className="trust-label">industry awards</div>
          </div>
        </div>
      </section>

      {/* ── 6. PASS NOW. PAY LATER. ─────────────────────────────────── */}
      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-head">
            <span className="kicker">How it works</span>
            <h2 className="h2">
              Pass now. <span className="lime">Pay later.</span>
            </h2>
            <p className="lead">
              Start a simulated challenge for a $4 entry fee, prove your skills on a 2% target, then unlock a funded account
              by paying the rest of the activation fee only after you pass.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-num">01</div>
              <h3>Start your challenge</h3>
              <p>Choose your account size, pay the $4 entry fee, and your simulated challenge account is live on your dashboard.</p>
              <div className="step-hint">$4 entry · no time limit</div>
            </div>
            <div className="step-card">
              <div className="step-num">02</div>
              <h3>Prove your skills</h3>
              <p>Reach the 2% profit target while keeping your maximum loss under the 6% static limit. No daily loss limit, no minimum days.</p>
              <div className="step-hint">Target 2% · max loss 6%</div>
            </div>
            <div className="step-card">
              <div className="step-num">03</div>
              <h3>Unlock your funded account</h3>
              <p>Pay the remaining activation fee within 29 days of passing and start trading a funded account with 80% split and weekly payouts.</p>
              <div className="step-hint">80% split · paid every 7 days</div>
            </div>
          </div>

          <div className="rules-pair">
            <div className="panel">
              <div className="rules-mini-head">
                <h3>Challenge rules</h3>
                <span className="badge badge-lime">Stage 01–02</span>
              </div>
              <div className="rule-line">
                <span className="k">Profit Target</span>
                <span className="v lime">2%</span>
              </div>
              <div className="rule-line">
                <span className="k">Maximum Loss (Static)</span>
                <span className="v">6%</span>
              </div>
              <div className="rule-line">
                <span className="k">Leverage</span>
                <span className="v">1:30</span>
              </div>
              <div className="rule-line">
                <span className="k">Weekend Holding</span>
                <span className="v lime">Allowed</span>
              </div>
              <div className="rule-line">
                <span className="k">Time Limit</span>
                <span className="v">Unlimited</span>
              </div>
              <div className="rule-line">
                <span className="k">Maximum Trading Days</span>
                <span className="v">None</span>
              </div>
              <div className="rule-line">
                <span className="k">Consistency Rule</span>
                <span className="v">None</span>
              </div>
              <div className="rule-line">
                <span className="k">Activation Fee</span>
                <span className="v">Shown at checkout</span>
              </div>
            </div>

            <div className="panel">
              <div className="rules-mini-head">
                <h3>Funded rules</h3>
                <span className="badge">Stage 03</span>
              </div>
              <div className="rule-line">
                <span className="k">Profit Target</span>
                <span className="v lime">None</span>
              </div>
              <div className="rule-line">
                <span className="k">Maximum Daily Loss (Balance Based)</span>
                <span className="v">3%</span>
              </div>
              <div className="rule-line">
                <span className="k">Maximum Loss (Trailing Equity)</span>
                <span className="v">6%</span>
              </div>
              <div className="rule-line">
                <span className="k">Reward Split</span>
                <span className="v lime">80%</span>
              </div>
              <div className="rule-line">
                <span className="k">Consistency Rule</span>
                <span className="v">20%</span>
              </div>
              <div className="rule-line">
                <span className="k">Payout Frequency</span>
                <span className="v lime">Every 7 days</span>
              </div>
              <div className="rule-line">
                <span className="k">News Trading</span>
                <span className="v">Not allowed (requires add-on)</span>
              </div>
            </div>
          </div>

          <div className="panel mt-24">
            <div className="flex wrap gap-24 justify-between items-center">
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Account sizes</div>
                <div className="chip-row" style={{ marginTop: 0 }}>
                  {PNPL_SIZES.map((s) => (
                    <span className="chip" key={s}>
                      <strong>{s}</strong>
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Platforms</div>
                <div className="chip-row" style={{ marginTop: 0 }}>
                  <span className="chip">MT5</span>
                  <span className="chip">Match-Trader</span>
                  <span className="chip">cTrader</span>
                </div>
              </div>
              <div>
                <div className="label" style={{ marginBottom: 8 }}>Account types</div>
                <div className="chip-row" style={{ marginTop: 0 }}>
                  <span className="chip">Commission-free</span>
                  <span className="chip">RAW Spreads</span>
                </div>
              </div>
              <div>
                <div className="label" style={{ marginBottom: 8 }}>ZAR accounts</div>
                <div className="chip-row" style={{ marginTop: 0 }}>
                  <span className="chip chip-lime">MT5 only · R80,000 – R3,200,000</span>
                </div>
              </div>
            </div>
            <div className="mt-24 flex wrap gap-12 items-center">
              <a href="/#buy_challenge" className="btn btn-lime">
                Start for $4 <IconArrowRight size={15} />
              </a>
              <a href="/programs/pass-now-pay-later" className="btn btn-ghost">
                Pass Now Pay Later — full rules
              </a>
              <span className="small muted">Activation fee is shown at checkout for your chosen account size.</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── 7. BUY CHALLENGE WIDGET ─────────────────────────────────── */}
      <section id="buy_challenge" className="buy-section">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Buy challenge</span>
            <h2 className="h2">
              Build your account. <span className="lime">See the price live.</span>
            </h2>
            <p className="lead">
              Pick a program, size, platform and add-ons. Prices update instantly, promo codes are checked server-side, and
              checkout is USDT TRC20 only.
            </p>
          </div>
          <BuyChallenge catalog={catalog} />
        </div>
      </section>

      {/* ── 8. PROGRAMS ─────────────────────────────────────────────── */}
      <section className="section" id="programs">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Programs</span>
            <h2 className="h2">Seventeen ways to get funded.</h2>
            <p className="lead">
              Instant funded accounts, micro accounts, single and two-phase evaluations, crypto, ZAR and pay-later. Every
              program lists its exact rules before you buy.
            </p>
          </div>
          <div className="program-grid">
            {programs.map((p) => {
              const r = parse_rules(p.rulesJson) as ProgramRules | null;
              if (!r) return null;
              return (
                <a key={p.id} href={`/programs/${p.slug}`} className="program-card">
                  <div className="program-card-top">
                    <div>
                      <h3>{p.name}</h3>
                      {p.alias && <div className="program-alias">{p.alias}</div>}
                    </div>
                    <span className="badge badge-lime">{type_badge(r)}</span>
                  </div>
                  <p>{p.description}</p>
                  <div className="program-meta">
                    <div>
                      <span>Profit target</span>
                      <strong>{target_label(r)}</strong>
                    </div>
                    <div>
                      <span>Max drawdown</span>
                      <strong>{dd_label(r)}</strong>
                    </div>
                    <div>
                      <span>Profit split</span>
                      <strong>{split_label(r)}</strong>
                    </div>
                    <div>
                      <span>Daily rule</span>
                      <strong>{r.dailyDrawdownPct == null ? "None" : `${r.dailyDrawdownPct}%`}</strong>
                    </div>
                  </div>
                  <div className="program-foot">
                    <span className="program-from">
                      From <strong>{from_price(p.sizes)}</strong>
                    </span>
                    <span className="btn-link small">View program →</span>
                  </div>
                </a>
              );
            })}
          </div>
          <div className="center mt-32">
            <a href="/pricing" className="btn btn-ghost">
              Compare pricing & buy <IconArrowRight size={15} />
            </a>
          </div>
        </div>
      </section>

      {/* ── 9. PLATFORMS ────────────────────────────────────────────── */}
      <section className="section-tight" id="platforms">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Platforms</span>
            <h2 className="h2">Trade on the terminal you already know.</h2>
          </div>
          <div className="platform-grid">
            <div className="platform-card">
              <div className="platform-icon">MT5</div>
              <div>
                <h3>MetaTrader 5</h3>
                <p>The industry standard for FX and CFDs — and the only platform available for ZAR accounts.</p>
              </div>
            </div>
            <div className="platform-card">
              <div className="platform-icon">cTr</div>
              <div>
                <h3>cTrader</h3>
                <p>Level II pricing, fast execution and full depth of market in a clean interface.</p>
              </div>
            </div>
            <div className="platform-card">
              <div className="platform-icon">M-T</div>
              <div>
                <h3>Match-Trader</h3>
                <p>A modern web and mobile terminal with one-click trading and instant account access.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 10. ACCOUNT TYPE ────────────────────────────────────────── */}
      <section className="section-tight" id="account-types">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Account type</span>
            <h2 className="h2">Commission-free or RAW Spreads.</h2>
          </div>
          <div className="type-grid">
            <div className="type-card">
              <h3>
                Commission Free <span className="type-tag">SPREAD ONLY</span>
              </h3>
              <p>
                One cost per trade: the spread. No per-lot commission is deducted, which makes position sizing and payout
                maths simpler — ideal if you trade one or two instruments.
              </p>
            </div>
            <div className="type-card">
              <h3>
                RAW Spreads <span className="type-tag">RAW + COMMISSION</span>
              </h3>
              <p>
                Raw interbank spreads with a separate per-lot commission. Typically cheaper for high-volume and scalping
                approaches where spreads matter more than a flat fee.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 11. ACCOUNT SIZE LADDER ─────────────────────────────────── */}
      <section className="section-tight" id="account-sizes">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Account sizes</span>
            <h2 className="h2">From $625 to $300,000.</h2>
            <p className="lead">
              Not every size is available on every program. ZAR accounts range from R80,000 to R3,200,000 on MT5 only.
            </p>
          </div>
          <div className="ladder-wrap">
            {SIZE_LADDER.map((s) => (
              <a key={s} href="/#buy_challenge" className="ladder-item">
                ${s.toLocaleString("en-US")}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* ── 12. ADD-ONS ─────────────────────────────────────────────── */}
      <section className="section-tight" id="add-ons">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Add-ons</span>
            <h2 className="h2">Tune the account to your trading.</h2>
            <p className="lead">Add-ons are charged once per account and only appear when they are available for the program you pick.</p>
          </div>
          <div className="addon-grid">
            {addons.map((a) => (
              <div className="addon-card" key={a.id}>
                <h3>{a.name}</h3>
                <p>{a.description}</p>
                <span className="addon-price">+ {format_money(a.price, a.currency)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 13. ABOUT INSTANT FUNDING LITE ──────────────────────────── */}
      <section className="section" id="about-lite">
        <div className="container">
          <div className="split">
            <div>
              <span className="kicker">About Instant Funding Lite</span>
              <h2 className="h2">
                Lighter price. <span className="lime">Same instant funding.</span>
              </h2>
              <p className="lead">
                Instant Funding Lite (formerly Instant Funding GO) is the entry point to funded trading: no profit target, no
                evaluation, a 4% daily drawdown and fixed-cycle payouts you can plan around.
              </p>
              <ul className="check-list mt-24">
                <li>
                  <IconCheck size={15} /> No profit target — the account starts funded
                </li>
                <li>
                  <IconCheck size={15} /> Daily drawdown 4% · Smart Drawdown 10% → 5% after 5% profit
                </li>
                <li>
                  <IconCheck size={15} /> 80% profit split, 90% with the add-on
                </li>
                <li>
                  <IconCheck size={15} /> First payout 14 days after the first trade, then every 7 days
                </li>
                <li>
                  <IconCheck size={15} /> Scaling to $1.28M · risk per trade idea 2%
                </li>
                <li>
                  <IconCheck size={15} /> Payout cycle is fixed — not on-demand
                </li>
              </ul>
              <div className="flex wrap gap-12 mt-24">
                <a href="/programs/instant-funding-lite" className="btn btn-lime">
                  Buy Instant Funding Lite <IconArrowRight size={15} />
                </a>
                <a href="/#buy_challenge" className="btn btn-ghost">
                  Open configurator
                </a>
              </div>
            </div>

            <div className="split-card">
              <div className="flex justify-between items-center gap-12">
                <span className="label" style={{ margin: 0 }}>Instant Funding Lite</span>
                <span className="badge badge-lime">No consistency rule</span>
              </div>
              <div className="price-big">
                <span className="now">$191</span>
                <span className="was">$367</span>
                <span className="save">SAVE 35% · IF35</span>
              </div>
              <p className="small muted" style={{ marginTop: 0 }}>
                From $191 on the $5,000 account. The $10,000 account lists at $367 — apply code{" "}
                <strong style={{ color: "var(--accent-lime)" }}>IF35</strong> at checkout for 35% off.
              </p>
              <div className="divider" />
              <div className="rule-line">
                <span className="k">Profit target</span>
                <span className="v lime">None</span>
              </div>
              <div className="rule-line">
                <span className="k">Daily drawdown</span>
                <span className="v">4%</span>
              </div>
              <div className="rule-line">
                <span className="k">Smart Drawdown</span>
                <span className="v">10% → 5% after 5% profit</span>
              </div>
              <div className="rule-line">
                <span className="k">Profit split</span>
                <span className="v">80% · 90% add-on</span>
              </div>
              <div className="rule-line">
                <span className="k">First payout</span>
                <span className="v">14 days after first trade</span>
              </div>
              <div className="rule-line">
                <span className="k">After that</span>
                <span className="v lime">Every 7 days, fixed cycle</span>
              </div>
              <div className="rule-line">
                <span className="k">Scaling</span>
                <span className="v">To $1.28M</span>
              </div>
              <div className="rule-line">
                <span className="k">Risk per trade idea</span>
                <span className="v">2%</span>
              </div>
              <div className="rule-line">
                <span className="k">Best day at payout</span>
                <span className="v">15% of total profit</span>
              </div>
              {lite && lite_rules && (
                <p className="tiny muted" style={{ marginTop: 14 }}>
                  Price today: {format_money(Math.min(...lite.sizes.map((s) => s.price)), "USD")} on the smallest size.{" "}
                  {daily_label(lite_rules)}.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 14. LIVE USERS TICKER ───────────────────────────────────── */}
      <section className="section-tight" aria-label="Live activity">
        <div className="container">
          <div className="section-head" style={{ marginBottom: 20 }}>
            <span className="kicker">Live activity</span>
            <h2 className="h2" style={{ fontSize: "clamp(24px, 3vw, 34px)" }}>
              Traders are moving right now.
            </h2>
          </div>
          <LiveFeed items={feed.seeds} setting={feed.setting} variant="inline" />
          <p className="tiny muted mt-12">
            Activity shown is illustrative sample data from our live-feed pool. All accounts are simulated.
          </p>
        </div>
      </section>

      {/* ── 15. FAQ ─────────────────────────────────────────────────── */}
      <section className="section" id="faq">
        <div className="container">
          <div className="section-head center">
            <span className="kicker" style={{ display: "inline-flex" }}>FAQ</span>
            <h2 className="h2">Questions, answered plainly.</h2>
          </div>
          <div className="faq-list">
            {faqs.map((f) => (
              <details className="faq-item" key={f.id}>
                <summary>
                  {f.question}
                  <span className="faq-plus">+</span>
                </summary>
                <div className="faq-answer">{f.answer}</div>
              </details>
            ))}
          </div>
          <div className="center mt-24">
            <a href="/faq" className="btn-link">
              Read all FAQs →
            </a>
          </div>
        </div>
      </section>

      {/* ── 16. AFFILIATE CTA ───────────────────────────────────────── */}
      <section className="section-tight">
        <div className="container">
          <div className="cta-band">
            <div>
              <span className="kicker">Affiliate program</span>
              <h2>Earn while your audience trades.</h2>
              <p>
                Up to 25% first-purchase commission, 10–15% lifetime on every later order, a 7-day referral cookie and
                USDT TRC20 payouts on the 7th and 22nd of each month.
              </p>
            </div>
            <div className="flex gap-12 wrap">
              <a href="/affiliates" className="btn btn-lime btn-lg">
                Become an affiliate <IconArrowRight size={16} />
              </a>
              <a href="/affiliates#apply" className="btn btn-ghost btn-lg">
                Apply now
              </a>
            </div>
          </div>
        </div>
      </section>

      <LiveFeed items={feed.seeds} setting={feed.setting} variant="float" />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq_jsonld) }} />
    </>
  );
}
