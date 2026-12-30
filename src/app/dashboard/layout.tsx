import { prisma } from "@/lib/db";
import { require_user } from "@/lib/auth";
import { get_settings } from "@/lib/settings";
import { Logo } from "@/components/Logo";
import { DashboardNav } from "./DashboardNav";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await require_user();
  const [settings, my_affiliate] = await Promise.all([
    get_settings(),
    prisma.affiliate.findUnique({ where: { userId: user.id } }),
  ]);
  const initials = (user.name || user.email)
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className="app-shell">
      <aside className="app-side">
        <Logo brand={settings.brand_name} />
        <DashboardNav has_affiliate={Boolean(my_affiliate)} />
        <div className="side-foot">
          <div style={{ marginBottom: 8 }}>Signed in as</div>
          <div style={{ color: "var(--text-secondary)", wordBreak: "break-all" }}>{user.email}</div>
          <form method="post" action="/api/auth/logout" style={{ marginTop: 10 }}>
            <button type="submit" className="btn btn-ghost btn-sm btn-block">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="app-main">
        <div className="app-topbar">
          <div>
            <h1>Hi {user.name?.split(" ")[0] || "trader"}</h1>
            <p>Your simulated accounts, rules and payouts at a glance.</p>
          </div>
          <div className="app-user">
            <span className="avatar">{initials || "T"}</span>
            <div>
              <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>{user.name || "Trader"}</div>
              <div className="tiny muted">{my_affiliate ? "Trader · Affiliate" : "Trader"}</div>
            </div>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
