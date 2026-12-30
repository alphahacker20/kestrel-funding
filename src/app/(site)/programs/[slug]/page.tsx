import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { get_catalog, get_live_feed_data, get_program_by_slug, parse_rules } from "@/lib/catalog";
import { describeRules, ASSET_CLASS_LABEL } from "@/lib/rules/describe";
import { BuyChallenge } from "@/components/BuyChallenge";
import { LiveFeed } from "@/components/LiveFeed";
import { format_money } from "@/lib/format";
import { split_label, type_badge } from "@/lib/display";
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconShield,
  IconTarget,
  IconTrend,
  IconX,
} from "@/components/Icons";
import type { ProgramRules } from "@/lib/rules/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const program = await get_program_by_slug(slug);
  if (!program) return { title: "Program not found" };
  const desc = `${program.name}: ${program.description} Full rules, prices, lot limits, leverage and payout schedule.`;
  return {
    title: program.name,
    description: desc,
    alternates: { canonical: `/programs/${program.slug}` },
    openGraph: { title: `${program.name} — rules & pricing`, description: desc, url: `/programs/${program.slug}` },
  };
}

function lot_value(v: number | null): string {
  if (v == null) return "No cap";
  return `${v} lots`;
}

export default async function ProgramPage({ params }: Params) {
  const { slug } = await params;
  const program = await get_program_by_slug(slug);
  if (!program || !program.isActive) notFound();
  const rules = parse_rules(program.rulesJson) as ProgramRules | null;
  if (!rules) notFound();

  const [catalog, feed, faqs] = await Promise.all([
    get_catalog(),
    get_live_feed_data(),
    prisma.faqItem.findMany({
      where: { published: true, category: { in: ["rules", "payouts", "buying", "platforms"] } },
      orderBy: { sortOrder: "asc" },
      take: 6,
    }),
  ]);

  const rows = describeRules(rules);
  const usd_sizes = program.sizes.filter((s) => s.currency === "USD");
  const zar_sizes = program.sizes.filter((s) => s.currency === "ZAR");
  const addons = program.addons.filter((a) => a.addon.isActive);

  const product_jsonld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: program.name,
    description: program.description,
    brand: { "@type": "Brand", name: "Kestrel Funding" },
    offers: program.sizes.map((s) => ({
      "@type": "Offer",
      name: `${program.name} ${s.label}`,
      priceCurrency: s.currency,
      price: (s.price / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      url: `https://kestrelfunding.com/programs/${program.slug}`,
    })),
  };
  const faq_jsonld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  const highlights: { icon: React.ReactNode; k: string; v: string }[] = [
    {
      icon: <IconTarget size={16} />,
      k: "Profit target",
      v:
        rules.family === "two_phase"
          ? `${rules.profitTargetPct}% → ${rules.profitTargetPhase2Pct}%`
          : rules.profitTargetPct && rules.profitTargetPct > 0
            ? `${rules.profitTargetPct}%`
            : "None",
    },
    {
      icon: <IconShield size={16} />,
      k: "Max drawdown",
      v:
        rules.maxDrawdownPct == null
          ? "None"
          : rules.drawdownMode === "smart"
            ? `Smart ${rules.maxDrawdownPct}% → ${rules.smartDrawdownReducedPct ?? 5}%`
            : `${rules.maxDrawdownPct}% ${rules.drawdownMode === "static" ? "static" : rules.drawdownMode === "eod_trailing" ? "EOD trailing" : "trailing"}`,
    },
    { icon: <IconTrend size={16} />, k: "Profit split", v: split_label(rules) },
    { icon: <IconClock size={16} />, k: "Payouts", v: rules.payoutMode === "on_demand" ? "On demand" : `Every ${rules.payoutCycleDays ?? 14} days` },
  ];

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <a href="/programs">Programs</a> <span>/</span> <span>{program.name}</span>
          </div>
          <div className="flex wrap gap-12 items-center" style={{ marginTop: 16 }}>
            <span className="badge badge-lime">{type_badge(rules)}</span>
            {program.alias && <span className="badge">{program.alias}</span>}
            {rules.platforms.map((p) => (
              <span className="badge badge-blue" key={p}>
                {p}
              </span>
            ))}
          </div>
          <h1>{program.name}</h1>
          <p>{program.description}</p>
          <div className="flex wrap gap-12 mt-24">
            <a href="#buy-program" className="btn btn-lime btn-lg">
              Buy {program.name} <IconArrowRight size={16} />
            </a>
            <a href="#full-rules" className="btn btn-ghost btn-lg">
              Read full rules
            </a>
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="detail-grid">
            <div>
              {/* Highlights */}
              <div className="detail-stats" style={{ marginTop: 0 }}>
                {highlights.map((h) => (
                  <div className="stat-tile" key={h.k}>
                    <div className="k flex items-center gap-8">
                      <span className="lime" style={{ display: "inline-flex" }}>
                        {h.icon}
                      </span>
                      {h.k}
                    </div>
                    <div className="v">{h.v}</div>
                  </div>
                ))}
              </div>

              {/* Pricing */}
              <div className="detail-section" id="pricing">
                <h2>Account sizes & pricing</h2>
                {usd_sizes.length > 0 && (
                  <div className="detail-price-grid">
                    {usd_sizes.map((s) => (
                      <div className="price-tile" key={s.id}>
                        <div className="s">{s.label}</div>
                        <div className="p">{format_money(s.price, "USD")}</div>
                        {s.activationPrice != null && (
                          <div className="a">+ {format_money(s.activationPrice, "USD")} activation after passing</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {zar_sizes.length > 0 && (
                  <>
                    <h3>ZAR accounts (MT5 only)</h3>
                    <div className="detail-price-grid">
                      {zar_sizes.map((s) => (
                        <div className="price-tile" key={s.id}>
                          <div className="s">{s.label}</div>
                          <div className="p">{format_money(s.price, "ZAR")}</div>
                          <div className="a">Charged in USD at R{catalog.zarPerUsd} = $1</div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <p className="tiny muted mt-12">
                  Prices are one-time challenge fees, charged in USDT TRC20 (1 USDT = $1.00). Quantity discounts of 35–50% apply
                  automatically when you buy 1–10 accounts; promo codes are applied server-side.
                </p>
              </div>

              {/* Full rules */}
              <div className="detail-section" id="full-rules">
                <h2>Full rules</h2>
                <div className="table-wrap">
                  <table className="table rules-table">
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.label}>
                          <td>{r.label}</td>
                          <td>{r.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Max lot table */}
              <div className="detail-section" id="lots">
                <h2>Maximum lot size per position</h2>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Asset class</th>
                        <th className="num">Max lots per position</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(["fx", "commoditiesMetals", "indices", "crypto"] as const).map((k) => (
                        <tr key={k}>
                          <td>{ASSET_CLASS_LABEL[k]}</td>
                          <td className="num">{lot_value(rules.maxLot ? rules.maxLot[k] : null)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(rules.riskPerTradeIdeaPct != null || rules.leverageNotes) && (
                  <p className="small muted mt-12">
                    {rules.riskPerTradeIdeaPct != null && (
                      <>Risk per trade idea: up to {rules.riskPerTradeIdeaPct}% of starting balance. </>
                    )}
                    {rules.leverageNotes}
                  </p>
                )}
              </div>

              {/* Leverage */}
              <div className="detail-section" id="leverage">
                <h2>Leverage</h2>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Asset class</th>
                        <th>Leverage</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Forex</td>
                        <td className="mono">{rules.leverage.fx}</td>
                      </tr>
                      <tr>
                        <td>Metals</td>
                        <td className="mono">{rules.leverage.metals}</td>
                      </tr>
                      <tr>
                        <td>Commodities</td>
                        <td className="mono">{rules.leverage.commodities}</td>
                      </tr>
                      <tr>
                        <td>Indices</td>
                        <td className="mono">{rules.leverage.indices}</td>
                      </tr>
                      <tr>
                        <td>Crypto</td>
                        <td className="mono">{rules.leverage.crypto}</td>
                      </tr>
                      {rules.leverage.swing && (
                        <tr>
                          <td>Swing / weekend holding</td>
                          <td className="mono">{rules.leverage.swing}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payout & scaling */}
              <div className="detail-section" id="payouts">
                <h2>Payouts & scaling</h2>
                <div className="panel">
                  <p className="small" style={{ color: "var(--text-secondary)" }}>
                    {rules.payoutSummary}
                  </p>
                  {(rules.scalingSummary || rules.scaling) && (
                    <>
                      <div className="divider" />
                      <div className="label" style={{ marginBottom: 8 }}>
                        Scaling plan
                      </div>
                      <p className="small" style={{ color: "var(--text-secondary)" }}>
                        {rules.scalingSummary ??
                          (rules.scaling
                            ? `Every ${rules.scaling.everyPctProfit}% profit → grow balance up to $${(rules.scaling.maxBalanceUsd / 1_000_000).toFixed(2).replace(/\.00$/, "")}M. ${rules.scaling.note ?? ""}`
                            : "")}
                      </p>
                    </>
                  )}
                  {rules.profitSplitTiers && rules.profitSplitTiers.length > 0 && (
                    <>
                      <div className="divider" />
                      <div className="label" style={{ marginBottom: 8 }}>
                        Profit split tiers
                      </div>
                      <div className="chip-row" style={{ marginTop: 0 }}>
                        {rules.profitSplitTiers.map((t) => (
                          <span className="chip chip-lime" key={t.fromDay}>
                            <strong>{t.splitPct}%</strong> from day {t.fromDay}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                  {rules.activationFees && Object.keys(rules.activationFees).length > 0 && (
                    <>
                      <div className="divider" />
                      <div className="label" style={{ marginBottom: 8 }}>
                        Activation fees after passing (due within {rules.activationWindowDays ?? 29} days)
                      </div>
                      <div className="chip-row" style={{ marginTop: 0 }}>
                        {Object.entries(rules.activationFees).map(([size, fee]) => (
                          <span className="chip" key={size}>
                            <strong>{size}</strong> → {format_money(fee, "USD")}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Features + prohibited */}
              <div className="detail-section">
                <div className="rules-pair" style={{ marginTop: 0 }}>
                  <div className="panel">
                    <div className="panel-title">
                      <IconCheck size={17} style={{ color: "var(--accent-lime)" }} /> Included
                    </div>
                    <ul className="check-list">
                      {rules.features.map((f) => (
                        <li key={f}>
                          <IconCheck size={14} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="panel">
                    <div className="panel-title">
                      <IconX size={17} style={{ color: "var(--danger)" }} /> Not allowed
                    </div>
                    <ul className="check-list danger">
                      {rules.prohibited.map((f) => (
                        <li key={f}>
                          <IconX size={14} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Addons */}
              {addons.length > 0 && (
                <div className="detail-section">
                  <h2>Optional add-ons</h2>
                  <div className="addon-grid">
                    {addons.map((pa) => (
                      <div className="addon-card" key={pa.addon.id}>
                        <h3>{pa.addon.name}</h3>
                        <p>{pa.addon.description}</p>
                        <span className="addon-price">+ {format_money(pa.addon.price, "USD")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* FAQ */}
              <div className="detail-section" id="faq">
                <h2>Questions about this program</h2>
                <div className="faq-list" style={{ maxWidth: "none" }}>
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
              </div>
            </div>

            {/* Sidebar */}
            <aside className="detail-aside" style={{ display: "grid", gap: 16, position: "sticky", top: 90 }}>
              <div className="summary-card">
                <div className="summary-head">
                  <div>
                    <div className="summary-program">{program.name}</div>
                    <div className="summary-sub">From {format_money(Math.min(...program.sizes.map((s) => s.price)), "USD")}</div>
                  </div>
                  <span className="badge badge-lime">{split_label(rules)}</span>
                </div>
                <ul className="summary-perks">
                  {rules.bestFor.slice(0, 4).map((b) => (
                    <li key={b}>
                      <IconCheck size={13} /> {b}
                    </li>
                  ))}
                </ul>
                <a href="#buy-program" className="btn btn-lime btn-block mt-16">
                  Configure & buy <IconArrowRight size={15} />
                </a>
                <p className="summary-note">USDT TRC20 only · simulated account with fictitious funds</p>
              </div>
              <div className="panel">
                <LiveFeed items={feed.seeds} setting={feed.setting} variant="sidebar" />
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Buy widget */}
      <section className="buy-section" id="buy-program">
        <div className="container">
          <div className="section-head">
            <span className="kicker">Buy {program.name}</span>
            <h2 className="h2">
              Pick your size. <span className="lime">Start today.</span>
            </h2>
          </div>
          <BuyChallenge catalog={catalog} preselect={{ programSlug: program.slug }} />
        </div>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(product_jsonld) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq_jsonld) }} />
    </>
  );
}
