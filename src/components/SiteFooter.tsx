import { Logo } from "./Logo";
import { IconTelegram } from "./Icons";
import type { SiteSettings } from "@/lib/settings";

const LEGAL_LINKS = [
  { href: "/terms-and-conditions", label: "Terms & Conditions" },
  { href: "/trader-agreement", label: "Trader Agreement" },
  { href: "/refund-policy", label: "Refund Policy" },
  { href: "/risk-disclosure", label: "Risk Disclosure" },
  { href: "/privacy-policy", label: "Privacy Policy" },
];

const HELP_LINKS = [
  { href: "/faq", label: "FAQ" },
  { href: "/help", label: "Help Center" },
  { href: "/trading-rules", label: "Trading Rules" },
  { href: "/contact", label: "Contact" },
];

const PROGRAM_LINKS = [
  { href: "/programs/instant-funding-pro", label: "Instant Funding PRO" },
  { href: "/programs/instant-funding-lite", label: "Instant Funding Lite" },
  { href: "/programs/one-phase-pro", label: "One-Phase PRO" },
  { href: "/programs/two-phase", label: "Two-Phase" },
  { href: "/programs/if-evolve", label: "IF Evolve" },
  { href: "/programs/pass-now-pay-later", label: "Pass Now Pay Later" },
  { href: "/programs", label: "All programs →" },
];

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const brand = settings.brand_name;
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo brand={brand} />
            <p>
              Instant funded accounts and clear evaluations for traders in {settings.default_currency === "USD" ? "180+ countries" : "180+ countries"}.
              Up to 95% profit split, USDT TRC20 payouts, no hidden rules.
            </p>
            <a
              className="tg-link mt-16"
              href={settings.telegram_link}
              target="_blank"
              rel="noopener noreferrer"
            >
              <IconTelegram size={16} /> Telegram support · {settings.telegram_username}
            </a>
          </div>
          <div className="footer-col">
            <h4>Programs</h4>
            {PROGRAM_LINKS.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
          </div>
          <div className="footer-col">
            <h4>Legal</h4>
            {LEGAL_LINKS.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
          </div>
          <div className="footer-col">
            <h4>Help</h4>
            {HELP_LINKS.map((l) => (
              <a key={l.href} href={l.href}>
                {l.label}
              </a>
            ))}
            <a href="/affiliates">Affiliate Program</a>
            <a href={settings.telegram_link} target="_blank" rel="noopener noreferrer">
              Telegram Support
            </a>
          </div>
        </div>

        <div className="footer-disclaimer">
          <strong style={{ color: "var(--text-secondary)" }}>Simulated accounts:</strong> {settings.demo_banner_text}
          <br />
          <strong style={{ color: "var(--text-secondary)" }}>Risk warning:</strong> Trading FX, CFDs, commodities and crypto
          carries a high level of risk and can result in the loss of all your capital. Leverage magnifies both gains and losses.
          Past performance, including simulated performance, is not indicative of future results. Nothing on this site is
          investment advice. Accounts are simulated with fictitious funds; payouts are made from simulated profits under the
          published program rules. Payments are accepted in USDT TRC20 only.
        </div>

        <div className="footer-bottom">
          <span>
            © {year} {brand} — operated by {settings.legal_entity_name}, registered in {settings.registered_country}, company
            number {settings.company_number}.
          </span>
          <span>
            Support: <a href={`mailto:${settings.support_email}`} style={{ color: "var(--text-secondary)" }}>{settings.support_email}</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
