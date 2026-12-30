import type { Metadata } from "next";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers on Instant Funding accounts, rules, payouts, USDT TRC20 payments, platforms, account types and the affiliate program.",
  alternates: { canonical: "/faq" },
};

export const dynamic = "force-dynamic";

const LABELS: Record<string, string> = {
  general: "General",
  buying: "Buying & payment",
  platforms: "Platforms",
  rules: "Rules",
  payouts: "Payouts",
  account: "Account management",
  affiliate: "Affiliates",
};

export default async function FaqPage() {
  const faqs = await prisma.faqItem.findMany({ where: { published: true }, orderBy: [{ sortOrder: "asc" }] });
  const categories = [...new Set(faqs.map((f) => f.category))];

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
            <a href="/">Home</a> <span>/</span> <span>FAQ</span>
          </div>
          <h1>
            Frequently asked <span className="lime">questions.</span>
          </h1>
          <p>Plain answers on accounts, rules, payouts and payments. Still stuck? The help center and Telegram support are one click away.</p>
          <div className="chip-row" style={{ marginTop: 22 }}>
            {categories.map((c) => (
              <a key={c} href={`#cat-${c}`} className="chip">
                {LABELS[c] ?? c}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container" style={{ maxWidth: 920 }}>
          {categories.map((c) => (
            <div key={c} id={`cat-${c}`} style={{ marginBottom: 40 }}>
              <h2 className="h3" style={{ marginBottom: 14 }}>
                {LABELS[c] ?? c}
              </h2>
              <div className="faq-list" style={{ maxWidth: "none" }}>
                {faqs
                  .filter((f) => f.category === c)
                  .map((f) => (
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
          ))}
          <div className="panel flex wrap gap-24 justify-between items-center">
            <div>
              <h3 className="h3">Didn&apos;t find it?</h3>
              <p className="small muted mt-8">Browse the help center or message us on Telegram — 24/5 support.</p>
            </div>
            <div className="flex gap-12 wrap">
              <a href="/help" className="btn btn-ghost">
                Help center
              </a>
              <a href="/contact" className="btn btn-lime">
                Contact support
              </a>
            </div>
          </div>
        </div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq_jsonld) }} />
    </>
  );
}
