import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { IconArrowRight, IconHelp, IconTelegram } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Help Center",
  description: "Guides and answers for buying a challenge, passing evaluation rules, requesting payouts and managing your Kestrel Funding account.",
  alternates: { canonical: "/help" },
};

export const dynamic = "force-dynamic";

const CATEGORY_META: Record<string, { title: string; blurb: string }> = {
  general: { title: "Getting started", blurb: "What Kestrel Funding is, how simulated funding works and what you get." },
  buying: { title: "Buying & payments", blurb: "USDT TRC20 checkout, promo codes, quantity discounts and order timing." },
  platforms: { title: "Platforms & account types", blurb: "MT5, cTrader, Match-Trader, Commission Free and RAW Spreads." },
  rules: { title: "Rules & drawdown", blurb: "Profit targets, daily loss, Smart Drawdown, consistency and lot caps." },
  payouts: { title: "Payouts & scaling", blurb: "When you can request, minimums, cycles, profit splits and scaling." },
  account: { title: "Account management", blurb: "Credentials, dashboard, renewals and support." },
  affiliate: { title: "Affiliate program", blurb: "Links, commission tiers, refunds window and payout dates." },
};

export default async function HelpPage() {
  const faqs = await prisma.faqItem.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } });
  const categories = Object.keys(CATEGORY_META).filter((c) => faqs.some((f) => f.category === c));
  const top = faqs.slice(0, 6);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Help Center</span>
          </div>
          <h1>
            How can we <span className="lime">help?</span>
          </h1>
          <p>Short guides on buying, trading rules, payouts and your dashboard. Everything here matches the rules shown on each program page.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="help-grid">
            {categories.map((c) => {
              const meta = CATEGORY_META[c];
              const count = faqs.filter((f) => f.category === c).length;
              return (
                <a key={c} href={`/help/${c}`} className="help-card">
                  <span className="hc-count">
                    <IconHelp size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                    {count} article{count === 1 ? "" : "s"}
                  </span>
                  <h3>{meta.title}</h3>
                  <p>{meta.blurb}</p>
                  <span className="btn-link small" style={{ marginTop: 8 }}>
                    Open <IconArrowRight size={12} style={{ display: "inline", verticalAlign: "-1px" }} />
                  </span>
                </a>
              );
            })}
          </div>

          <div className="mt-32">
            <h2 className="h3" style={{ marginBottom: 14 }}>
              Most asked
            </h2>
            <div className="faq-list" style={{ maxWidth: "none" }}>
              {top.map((f) => (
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

          <div className="panel mt-32 flex wrap gap-24 justify-between items-center">
            <div>
              <h3 className="h3">Still need a human?</h3>
              <p className="small muted mt-8">Support runs 24/5, Monday to Friday (UTC), on Telegram and by email.</p>
            </div>
            <div className="flex gap-12 wrap">
              <a href="/contact" className="btn btn-lime">
                Contact support <IconArrowRight size={15} />
              </a>
              <a href="/trading-rules" className="btn btn-ghost">
                <IconTelegram size={15} /> Read the trading rules
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
