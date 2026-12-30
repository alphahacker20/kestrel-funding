import type { Metadata } from "next";
import { get_catalog, get_live_feed_data, parse_rules } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { BuyChallenge } from "@/components/BuyChallenge";
import { LiveFeed } from "@/components/LiveFeed";
import { TrackView } from "@/components/TrackView";
import { quantityDiscountPct } from "@/lib/pricing";
import { format_money } from "@/lib/format";
import { daily_label, dd_label, split_label, target_label, type_badge } from "@/lib/display";
import type { ProgramRules } from "@/lib/rules/types";

export const metadata: Metadata = {
  title: "Pricing & Buy Challenge",
  description:
    "Build your account and see the price live: 17 programs, account sizes from $625 to $300,000, quantity discounts up to 50%, ZAR accounts and USDT TRC20 checkout.",
  alternates: { canonical: "/pricing" },
};

export const dynamic = "force-dynamic";

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string; size?: string }>;
}) {
  const sp = await searchParams;
  const [catalog, feed, programs] = await Promise.all([
    get_catalog(),
    get_live_feed_data(),
    prisma.program.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { sizes: { where: { isActive: true }, orderBy: { sortOrder: "asc" } } },
    }),
  ]);

  const rows = programs
    .map((p) => ({ p, r: parse_rules(p.rulesJson) as ProgramRules | null }))
    .filter((x): x is { p: (typeof programs)[number]; r: ProgramRules } => x.r !== null);

  const preselect_slug = sp.program && catalog.programs.some((p) => p.slug === sp.program) ? sp.program : undefined;

  return (
    <>
      <TrackView event="view_pricing" />
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Pricing</span>
          </div>
          <h1>
            One price. <span className="lime">No surprises.</span>
          </h1>
          <p>
            Every challenge fee is one-time and paid in USDT TRC20. Quantity discounts apply automatically, promo codes are
            verified server-side, and the total you see is the exact amount you send.
          </p>
        </div>
      </section>

      <section className="buy-section" id="buy_challenge" style={{ borderTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <span className="kicker">Buy challenge</span>
            <h2 className="h2">
              Build your account. <span className="lime">See the price live.</span>
            </h2>
          </div>
          <BuyChallenge catalog={catalog} preselect={preselect_slug ? { programSlug: preselect_slug } : undefined} />
          <div className="mt-24">
            <LiveFeed items={feed.seeds} setting={feed.setting} variant="inline" />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Quantity discounts</span>
            <h2 className="h2">Buy more accounts, pay less each.</h2>
            <p className="lead">
              The discount applies to the base price of every account in the same order, before any promo code. Add-ons are
              charged per account at list price.
            </p>
          </div>
          <div className="chip-row">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((q) => (
              <span className={`chip${q >= 5 ? " chip-lime" : ""}`} key={q}>
                {q}× account{q > 1 ? "s" : ""} → <strong>{quantityDiscountPct(q)}% off</strong>
              </span>
            ))}
          </div>
          <p className="tiny muted mt-12">PlusPoints: every paid order earns 10% of its total back as account credit.</p>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-head">
            <span className="kicker">Compare</span>
            <h2 className="h2">All 17 programs side by side.</h2>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Program</th>
                  <th>Type</th>
                  <th>Target</th>
                  <th>Daily DD</th>
                  <th>Max DD</th>
                  <th>Split</th>
                  <th>Payout</th>
                  <th className="num">From</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, r }) => {
                  const cheapest = [...p.sizes].sort((a, b) => a.price - b.price)[0];
                  return (
                    <tr key={p.id}>
                      <td>
                        <a href={`/programs/${p.slug}`} style={{ fontWeight: 600 }}>
                          {p.name}
                        </a>
                        {p.alias && <div className="tiny muted">{p.alias}</div>}
                      </td>
                      <td>
                        <span className="badge">{type_badge(r)}</span>
                      </td>
                      <td className="mono">{target_label(r)}</td>
                      <td className="mono">{r.dailyDrawdownPct == null ? "None" : `${r.dailyDrawdownPct}%`}</td>
                      <td className="mono">{dd_label(r)}</td>
                      <td className="mono">{split_label(r)}</td>
                      <td className="mono">
                        {r.payoutMode === "on_demand"
                          ? `On demand${r.firstPayoutDays ? ` · day ${r.firstPayoutDays}` : ""}`
                          : `Every ${r.payoutCycleDays ?? 14}d`}
                      </td>
                      <td className="num">{cheapest ? format_money(cheapest.price, cheapest.currency) : "—"}</td>
                      <td>
                        <a href={`/pricing?program=${p.slug}#buy_challenge`} className="btn btn-ghost btn-sm">
                          Buy
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tiny muted mt-12">
            Daily drawdown and max drawdown are shown as headline figures — read each program page for the exact drawdown
            mode (static, trailing, EOD trailing or Smart Drawdown) and payout conditions. All accounts are simulated.
          </p>
        </div>
      </section>
    </>
  );
}
