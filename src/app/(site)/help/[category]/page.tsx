import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";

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

type Params = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { category } = await params;
  const meta = CATEGORY_META[category];
  if (!meta) return { title: "Help Center" };
  return {
    title: `${meta.title} — Help Center`,
    description: meta.blurb,
    alternates: { canonical: `/help/${category}` },
  };
}

export default async function HelpCategoryPage({ params }: Params) {
  const { category } = await params;
  const meta = CATEGORY_META[category];
  if (!meta) notFound();

  const faqs = await prisma.faqItem.findMany({
    where: { published: true, category },
    orderBy: { sortOrder: "asc" },
  });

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
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <a href="/help">Help Center</a> <span>/</span> <span>{meta.title}</span>
          </div>
          <h1>{meta.title}</h1>
          <p>{meta.blurb}</p>
        </div>
      </section>
      <section className="section">
        <div className="container" style={{ maxWidth: 920 }}>
          <div className="faq-list" style={{ maxWidth: "none" }}>
            {faqs.map((f) => (
              <details className="faq-item" key={f.id} open>
                <summary>
                  {f.question}
                  <span className="faq-plus">+</span>
                </summary>
                <div className="faq-answer">{f.answer}</div>
              </details>
            ))}
          </div>
          <div className="flex wrap gap-12 mt-32">
            <a href="/help" className="btn btn-ghost">
              ← All help topics
            </a>
            <a href="/contact" className="btn btn-lime">
              Contact support
            </a>
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq_jsonld) }} />
    </>
  );
}
