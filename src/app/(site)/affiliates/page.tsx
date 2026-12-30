import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { get_settings, setting_number } from "@/lib/settings";
import { get_current_user } from "@/lib/auth";
import { AffiliateApply, TierChecks } from "@/components/AffiliateApply";
import { IconArrowRight, IconCheck, IconClock, IconWallet } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Affiliate Program",
  description:
    "Earn up to 25% first-purchase commission and 10–15% lifetime commission promoting Kestrel Funding. 7-day referral cookie, USDT TRC20 payouts on the 7th and 22nd.",
  alternates: { canonical: "/affiliates" },
};

export const dynamic = "force-dynamic";

export default async function AffiliatesPage() {
  const [settings, user, affiliate_faqs] = await Promise.all([
    get_settings(),
    get_current_user(),
    prisma.faqItem.findMany({ where: { published: true, category: "affiliate" }, orderBy: { sortOrder: "asc" } }),
  ]);

  const first_pct = Math.round(setting_number(settings, "affiliate_first_rate_bps", 2000) / 100);
  const lifetime_pct = Math.round(setting_number(settings, "affiliate_lifetime_rate_bps", 1000) / 100);
  const bonus = setting_number(settings, "affiliate_pluspoints_bonus", 500);
  const min_withdrawal = setting_number(settings, "affiliate_min_withdrawal_cents", 10000);
  const my_affiliate = user ? await prisma.affiliate.findUnique({ where: { userId: user.id } }) : null;

  const tiers = [
    {
      name: "Tier 1 — Creator",
      first: `${first_pct}%`,
      lifetime: `${Math.max(10, lifetime_pct - 2)}%`,
      perks: [
        "Up to 20% first-purchase commission",
        "10% lifetime on every repeat order",
        "7-day referral cookie on every click",
        "USDT TRC20 payouts twice a month",
      ],
      featured: false,
    },
    {
      name: "Tier 2 — Partner",
      first: `${first_pct}%`,
      lifetime: `${lifetime_pct}%`,
      perks: [
        `Up to ${first_pct}% first-purchase commission`,
        `${lifetime_pct}% lifetime commission on later orders`,
        `${(bonus / 100).toFixed(0)} PlusPoints bonus for each referred first purchase`,
        "Dedicated Telegram channel with the team",
      ],
      featured: true,
    },
    {
      name: "Tier 3 — Elite",
      first: `${first_pct + 5}%+`,
      lifetime: `${lifetime_pct + 5}%+`,
      perks: [
        "Custom first-purchase rate up to 25%",
        "15%+ lifetime commission",
        "Launch bonuses for campaigns and giveaways",
        "Early access to new programs and promo codes",
      ],
      featured: false,
    },
  ];

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Affiliates</span>
          </div>
          <h1>
            Earn while your audience <span className="lime">trades.</span>
          </h1>
          <p>
            Up to {first_pct}% first-purchase commission, {lifetime_pct}% lifetime on every later order, and a tracking cookie
            that lives for 7 days. Commissions are paid in USDT TRC20 on the 7th and 22nd of every month, with a minimum
            withdrawal of ${(min_withdrawal / 100).toFixed(0)}.
          </p>
          <div className="flex wrap gap-12 mt-24">
            <a href="#apply" className="btn btn-lime btn-lg">
              Apply now <IconArrowRight size={16} />
            </a>
            <a href="/affiliates/dashboard" className="btn btn-ghost btn-lg">
              Partner login
            </a>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="trust-row" style={{ borderRadius: 18, border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <div className="trust-item">
              <div className="trust-num lime">{first_pct}–25%</div>
              <div className="trust-label">First-purchase commission</div>
            </div>
            <div className="trust-item">
              <div className="trust-num">{lifetime_pct}–15%</div>
              <div className="trust-label">Lifetime commission</div>
            </div>
            <div className="trust-item">
              <div className="trust-num">7 days</div>
              <div className="trust-label">Referral cookie window</div>
            </div>
            <div className="trust-item">
              <div className="trust-num">7th &amp; 22nd</div>
              <div className="trust-label">Payout dates each month</div>
            </div>
            <div className="trust-item">
              <div className="trust-num">${(min_withdrawal / 100).toFixed(0)}</div>
              <div className="trust-label">Minimum withdrawal</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Commission tiers</span>
            <h2 className="h2">Three tiers. Rates that grow with you.</h2>
            <p className="lead">
              Every approved affiliate starts at Tier 1 with Tier 2 landing rates. Higher tiers are unlocked by referring
              funded traders and keeping your audience active.
            </p>
          </div>
          <div className="tier-grid">
            {tiers.map((t) => (
              <div key={t.name} className={`tier-card${t.featured ? " featured" : ""}`}>
                <div className="flex justify-between items-center gap-8">
                  <span className="label" style={{ margin: 0 }}>
                    {t.name}
                  </span>
                  {t.featured && <span className="badge badge-lime">Most partners</span>}
                </div>
                <div className="tier-rate">{t.first}</div>
                <div className="small muted">first-purchase commission</div>
                <div className="divider" />
                <div className="mono" style={{ fontWeight: 700, fontSize: 18 }}>
                  {t.lifetime}{" "}
                  <span className="small muted" style={{ fontFamily: "var(--font-body)", fontWeight: 500 }}>
                    lifetime per later order
                  </span>
                </div>
                <TierChecks items={t.perks} />
              </div>
            ))}
          </div>
          <p className="tiny muted mt-12">
            Rates shown are the maximum for each tier ({first_pct}% first purchase / {lifetime_pct}% lifetime for approved
            partners in the default configuration). Your exact rates are shown in your affiliate dashboard and are confirmed
            on approval.
          </p>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="section-head">
            <span className="kicker">How it works</span>
            <h2 className="h2">From click to payout in four steps.</h2>
          </div>
          <div className="steps-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
            <div className="step-card">
              <div className="step-num">01</div>
              <h3>Share your link</h3>
              <p>Every partner gets a link like <span className="mono small">/r/YOURCODE</span>. A visitor who lands through it carries your code in a 7-day first-party cookie.</p>
            </div>
            <div className="step-card">
              <div className="step-num">02</div>
              <h3>They sign in</h3>
              <p>When the visitor signs in with their email (magic link) within the cookie window, they are attributed to you once and permanently.</p>
            </div>
            <div className="step-card">
              <div className="step-num">03</div>
              <h3>They trade, you earn</h3>
              <p>First paid order earns the first-purchase commission. Every later paid order earns lifetime commission. Refunds claw the commission back.</p>
            </div>
            <div className="step-card">
              <div className="step-num">04</div>
              <h3>Get paid in USDT</h3>
              <p>Commissions become available after the 7-day refund window. Request a TRC20 payout any time from ${(min_withdrawal / 100).toFixed(0)}; paid on the 7th and 22nd.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="split">
            <div>
              <span className="kicker">Payout schedule</span>
              <h2 className="h2">Two payout runs a month.</h2>
              <p className="lead">
                Requests submitted before the 7th are paid on the 7th; requests before the 22nd are paid on the 22nd. All
                payouts are sent in USDT TRC20 to the wallet on your affiliate profile. There are no payout fees.
              </p>
              <ul className="check-list mt-24">
                <li>
                  <IconCheck size={15} /> Minimum withdrawal: ${(min_withdrawal / 100).toFixed(0)}
                </li>
                <li>
                  <IconCheck size={15} /> {bonus / 100} PlusPoints bonus credited to you for every referred first purchase
                </li>
                <li>
                  <IconCheck size={15} /> Referred traders get a welcome promo code: <strong className="mono lime">{settings.affiliate_discount_code}</strong>
                </li>
                <li>
                  <IconCheck size={15} /> Full click, signup and commission reporting in your partner dashboard
                </li>
              </ul>
            </div>
            <div className="split-card">
              <div className="panel-title">
                <IconWallet size={18} style={{ color: "var(--accent-lime)" }} /> Payout calendar
              </div>
              <div className="rule-line">
                <span className="k">Payout run 1</span>
                <span className="v lime">7th of each month</span>
              </div>
              <div className="rule-line">
                <span className="k">Payout run 2</span>
                <span className="v lime">22nd of each month</span>
              </div>
              <div className="rule-line">
                <span className="k">Cut-off</span>
                <span className="v">2 days before each run</span>
              </div>
              <div className="rule-line">
                <span className="k">Currency</span>
                <span className="v">USDT · TRC20</span>
              </div>
              <div className="rule-line">
                <span className="k">Commission hold</span>
                <span className="v">7 days (refund window)</span>
              </div>
              <div className="rule-line">
                <span className="k">Payout fees</span>
                <span className="v">None</span>
              </div>
              <p className="tiny muted mt-16 flex items-start gap-8">
                <IconClock size={14} style={{ flex: "none", marginTop: 2 }} /> Dates are in UTC. A commission becomes
                withdrawable 7 days after the order is paid, once the refund window closes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {affiliate_faqs.length > 0 && (
        <section className="section-tight" id="affiliate-faq">
          <div className="container" style={{ maxWidth: 920 }}>
            <div className="section-head">
              <span className="kicker">Affiliate FAQ</span>
              <h2 className="h2">The details, in plain words.</h2>
            </div>
            <div className="faq-list" style={{ maxWidth: "none" }}>
              {affiliate_faqs.map((f) => (
                <details className="faq-item" key={f.id}>
                  <summary>
                    {f.question}
                    <span className="faq-plus">+</span>
                  </summary>
                  <div className="faq-answer">{f.answer}</div>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" id="apply">
        <div className="container narrow-wide">
          <div className="panel" style={{ padding: 32 }}>
            <span className="kicker">Apply</span>
            <h2 className="h2" style={{ fontSize: 30, marginBottom: 8 }}>
              Become a partner.
            </h2>
            <p className="small muted" style={{ marginBottom: 20 }}>
              Applications are reviewed by a human — usually within one business day. Once approved, your dashboard unlocks
              commission withdrawals and marketing assets.
            </p>
            <AffiliateApply loggedIn={Boolean(user)} alreadyAffiliate={Boolean(my_affiliate)} />
          </div>
        </div>
      </section>
    </>
  );
}
