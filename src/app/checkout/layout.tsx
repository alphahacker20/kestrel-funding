import Link from "next/link";
import { get_settings } from "@/lib/settings";
import { Logo } from "@/components/Logo";

export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const s = await get_settings();
  return (
    <>
      <div className="topbar-disclaimer" role="note">
        {s.demo_banner_text}
      </div>
      <header className="site-header">
        <div className="container nav-row">
          <Logo brand={s.brand_name} />
          <div className="flex items-center gap-12">
            <span className="badge badge-lime">Secure checkout · USDT TRC20</span>
            <Link href="/" className="btn btn-ghost btn-sm">
              Back to site
            </Link>
          </div>
        </div>
      </header>
      <main style={{ minHeight: "70vh" }}>{children}</main>
      <footer className="site-footer" style={{ marginTop: 40 }}>
        <div className="container">
          <div className="footer-bottom" style={{ marginTop: 0 }}>
            <span>
              © {new Date().getFullYear()} {s.brand_name}. Operated by {s.legal_entity_name}. Accounts are simulated with
              fictitious funds.
            </span>
            <Link href="/contact" style={{ color: "var(--text-secondary)" }}>
              Need help? Contact support
            </Link>
          </div>
        </div>
      </footer>
    </>
  );
}
