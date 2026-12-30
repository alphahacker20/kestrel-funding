import type { Metadata } from "next";
import { get_settings } from "@/lib/settings";
import { ContactForm } from "@/components/ContactForm";
import { IconClock, IconHelp, IconTelegram } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Contact Support",
  description: "Reach Kestrel Funding support on Telegram or by email — 24/5 support, plus answers for payments, accounts and payouts.",
  alternates: { canonical: "/contact" },
};

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const s = await get_settings();
  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="breadcrumb">
            <a href="/">Home</a> <span>/</span> <span>Contact</span>
          </div>
          <h1>
            Talk to <span className="lime">a human.</span>
          </h1>
          <p>Support is on Telegram and email {s.support_hours}. Include your order code (ORD-…) or trading login so we can find your account fast.</p>
        </div>
      </section>
      <section className="section">
        <div className="container">
          <div className="detail-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) 380px" }}>
            <div className="panel">
              <h2 className="h3" style={{ marginBottom: 6 }}>
                Send us a message
              </h2>
              <p className="small muted" style={{ marginBottom: 18 }}>
                We reply by email to the address you give us. For payment issues, attach the TRON transaction hash (64 characters).
              </p>
              <ContactForm />
            </div>
            <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
              <div className="card">
                <h3 className="h3 flex items-center gap-8">
                  <IconTelegram size={18} style={{ color: "var(--accent-blue)" }} /> Telegram
                </h3>
                <p className="small muted mt-8">Fastest route for account and payment questions.</p>
                <a href={s.telegram_link} target="_blank" rel="noopener noreferrer" className="btn btn-lime btn-block mt-16">
                  {s.telegram_username}
                </a>
              </div>
              <div className="card">
                <h3 className="h3 flex items-center gap-8">
                  <IconClock size={18} style={{ color: "var(--accent-lime)" }} /> Support hours
                </h3>
                <p className="small muted mt-8">{s.support_hours}</p>
                <dl className="kv mt-12" style={{ gridTemplateColumns: "90px 1fr" }}>
                  <dt>Email</dt>
                  <dd>
                    <a href={`mailto:${s.support_email}`} className="btn-link small">
                      {s.support_email}
                    </a>
                  </dd>
                  <dt>Company</dt>
                  <dd className="small">{s.legal_entity_name}</dd>
                  <dt>Registered</dt>
                  <dd className="small">
                    {s.registered_country} · No. {s.company_number}
                  </dd>
                </dl>
              </div>
              <div className="card">
                <h3 className="h3 flex items-center gap-8">
                  <IconHelp size={18} style={{ color: "var(--accent-lime)" }} /> Find it yourself
                </h3>
                <p className="small muted mt-8">Most answers are one click away.</p>
                <div className="flex wrap gap-8 mt-12">
                  <a href="/help" className="chip">
                    Help center
                  </a>
                  <a href="/faq" className="chip">
                    FAQ
                  </a>
                  <a href="/trading-rules" className="chip">
                    Trading rules
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
