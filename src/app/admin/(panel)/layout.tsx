import type { Metadata } from "next";
import { require_admin } from "@/lib/auth";
import { get_settings } from "@/lib/settings";
import { Logo } from "@/components/Logo";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const [admin, settings] = await Promise.all([require_admin(), get_settings()]);
  return (
    <div className="admin-shell">
      <aside className="app-side">
        <Logo brand={settings.brand_name} href="/admin" />
        <div className="tiny muted" style={{ padding: "0 12px 10px", letterSpacing: "0.14em", textTransform: "uppercase", fontWeight: 700 }}>
          Admin console
        </div>
        <AdminNav />
        <div className="side-foot">
          <div style={{ marginBottom: 8 }}>Signed in as</div>
          <div style={{ color: "var(--text-secondary)", wordBreak: "break-all" }}>{admin.email}</div>
          <div className="flex gap-8 mt-12" style={{ flexWrap: "wrap" }}>
            <a href="/" className="btn btn-ghost btn-sm" target="_blank" rel="noopener noreferrer">
              View site
            </a>
            <form method="post" action="/api/admin/logout">
              <button type="submit" className="btn btn-ghost btn-sm">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}
